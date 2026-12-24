/* Lost in Nature — main UI */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KM_PER_MI = 1.609344;
  const RADII = { mi: [0.5, 1, 2, 3, 5, 10, 15, 25], km: [1, 2, 3, 5, 10, 15, 25, 40] };
  const PAGE = 40;
  const LARGE_RADIUS_WARNING = "Search areas over 10 km (about 6.2 mi) may take longer to scan.";
  const FIND_OPTIONS = [
    { key: "edible", label: "Edible plants" },
    { key: "fungi", label: "Edible fungi" },
    { key: "insects", label: "Edible insects" },
    { key: "medicinal", label: "Medicinal plants & fungi" },
    { key: "water", label: "Water sources" },
  ];
  const FIND_KEYS = FIND_OPTIONS.map((x) => x.key);
  const INSECT_RULES = `<div class="callout warn"><b>Insect rules.</b> <b>Cook everything</b> (roast, fry or boil): raw insects can carry parasites.
    Remove legs and wings from grasshoppers and crickets. <b>Avoid</b> brightly coloured, hairy or foul-smelling insects, and anything that stings or bites hard;
    also avoid ticks, flies, mosquitoes, carrion beetles and blister beetles. Don't collect where pesticides may have been sprayed.
    <b>Shellfish allergy?</b> Insects can trigger the same reaction.</div>`;
  const SPECIES_BY_SCI = new Map(window.SPECIES.map((s) => [s.sci, s]));
  const WATER_PLANTS = new Set(["Typha", "Salix", "Nasturtium officinale", "Ipomoea aquatica"]);
  const RISK_LABEL = { low: "Lower risk", medium: "Caution", high: "Deadly lookalikes" };
  const RISK_PEN = { low: 0, medium: 4, high: 10 };
  const LAND = {
    public:     { label: "Public land",  short: "Public",     color: "#2e7d32" },
    restricted: { label: "Restricted",   short: "Restricted", color: "#e08e0b" },
    private:    { label: "Private land", short: "Private",    color: "#c62828" },
    unmapped:   { label: "Not mapped: assume private", short: "Unmapped", color: "#8a8a8a" },
  };

  const prefs = JSON.parse(localStorage.getItem("lin-prefs") || "{}");
  const savedFind = Array.isArray(prefs.find) ? FIND_OPTIONS.filter((x) => prefs.find.includes(x.key)).map((x) => x.key) : [];
  const defaultUnits = prefs.units || "km";
  const state = {
    units: defaultUnits,
    radiusKm: prefs.radiusKm || 5,
    center: prefs.center || null,
    placeName: prefs.placeName || "",
    find: savedFind,
    area: null,
    you: null,
    tab: "edible",
    filter: "",
    sort: "best",
    safeOnly: false,
    focus: null,       // { kind: "species"|"water", key }
    shown: {},          // tab -> how many cards are visible
    layers: { edible: true, fungi: true, insects: true, medicinal: true, water: true, land: true },
    publicOnly: false,  // only count sightings / water on public land
    landCache: new Map(),
    openCards: new Set(), // cards stay open while results stream in
    verifying: new Set(), // spots being checked live right now
  };
  const savePrefs = () => localStorage.setItem("lin-prefs", JSON.stringify({
    units: state.units, radiusKm: state.radiusKm, center: state.center, placeName: state.placeName,
    find: state.find, lastArea: state.area?.saved ? state.area.id : prefs.lastArea,
  }));
  // What the open area was searched for (areas saved before the picker existed had everything).
  // Display only: new scans use state.find.
  const areaFind = () => (state.area ? (Array.isArray(state.area.find) ? state.area.find : FIND_KEYS) : state.find);
  function updateFindButton() {
    const activeFind = areaFind();
    const labels = FIND_OPTIONS.filter((x) => activeFind.includes(x.key)).map((x) => x.label);
    const button = $("#findBtn");
    button.textContent = labels.length ? `Finds: ${labels.length}` : "Choose finds";
    button.title = labels.length ? `Selected: ${labels.join(", ")}. Click to change.` : "Choose what to find before scanning.";
    button.disabled = !!state.area && !navigator.onLine;
    syncLegend();
  }
  // The key's find boxes follow what was searched: only searched groups are ticked,
  // so the key never claims to show something that isn't there. Ticking an unsearched
  // group asks whether to search for it (see the legend's change handler). This only
  // runs when the searched set changes, so boxes you untick by hand to declutter the
  // map stay unticked while you look at the same results.
  let legendFindKey = null;
  function syncLegend() {
    const active = areaFind();
    const key = active.join(",");
    if (key === legendFindKey) return;
    legendFindKey = key;
    for (const k of FIND_KEYS) {
      const cb = document.querySelector(`#legend input[data-layer="${k}"]`);
      if (!cb) continue;
      const on = active.includes(k);
      cb.checked = on;
      state.layers[k] = on;
      const label = cb.closest("label");
      label.classList.toggle("not-searched", !on);
      label.title = on ? "" : "Not included in this search. Tick to search for it.";
    }
    drawFindings();
  }

  // ───────────── Formatting ─────────────
  function fmtDist(km) {
    if (km == null || !isFinite(km)) return "";
    if (state.units === "mi") {
      const mi = km / KM_PER_MI;
      if (mi < 0.1) return `${Math.round((mi * 5280) / 10) * 10} ft`;
      return `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`;
    }
    if (km < 1) return `${Math.round((km * 1000) / 10) * 10} m`;
    return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
  }
  const fmtRadius = (km) => {
    const v = state.units === "mi" ? km / KM_PER_MI : km;
    return `${+v.toFixed(1)} ${state.units}`;
  };
  const fmtBytes = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(0)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
  function toast(msg, ms = 3500) {
    const t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => (t.hidden = true), ms);
  }
  function showError(msg) {
    clearTimeout(toast._t);
    $("#toast").hidden = true;
    $("#errorText").textContent = msg;
    $("#errorCopyStatus").textContent = "";
    const reportText = msg.length > 2000 ? `${msg.slice(0, 2000)}\n[Truncated; use Copy error text for the full message.]` : msg;
    const reportUrl = new URL("https://github.com/briangooding/lost-in-nature/issues/new");
    reportUrl.searchParams.set("title", "Lost in Nature error report");
    reportUrl.searchParams.set("body", `An error occurred in Lost in Nature:\n\n${reportText.split("\n").map((line) => `> ${line}`).join("\n")}`);
    $("#sendError").href = reportUrl.toString();
    const dialog = $("#errorDialog");
    if (!dialog.open) dialog.showModal();
  }
  $("#copyError").addEventListener("click", async () => {
    const status = $("#errorCopyStatus");
    if (!navigator.clipboard?.writeText) {
      status.textContent = "Clipboard access is unavailable. Select the error text above to copy it manually.";
      return;
    }
    try {
      await navigator.clipboard.writeText($("#errorText").textContent);
      status.textContent = "Error text copied.";
    } catch (err) {
      status.textContent = `Couldn't copy automatically: ${err.message}. Select the error text above to copy it manually.`;
    }
  });
  $("#closeError").addEventListener("click", () => $("#errorDialog").close());
  $("#sendError").addEventListener("click", () => $("#errorDialog").close());

  // Reference point for distances: your GPS position if you're in/near the area, else the area centre
  function refPoint() {
    const c = state.area?.center || state.center;
    if (state.you && c && Geo.distKm(state.you, c) < Math.max(50, (state.area?.radiusKm || 0) * 3)) return { pt: state.you, label: "from you" };
    return c ? { pt: c, label: "from centre" } : null;
  }

  // ───────────── Coordinates: show, copy, share ─────────────
  // Decimal degrees (5 places is about 1 m) are what map apps and this app's own
  // search box accept; degrees-minutes-seconds is what rescue services often read out.
  const fmtDec = (c) => `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`;
  function fmtDms(c) {
    const part = (v, pos, neg) => {
      // Work in whole tenths of a second so floating-point error can never show 60.0″ (e.g. 122.3 → 122°18′00.0″).
      const t = Math.round(Math.abs(v) * 36000);
      const d = Math.floor(t / 36000), m = Math.floor((t % 36000) / 600), sec = ((t % 600) / 10).toFixed(1);
      return `${d}°${String(m).padStart(2, "0")}′${sec.padStart(4, "0")}″${v >= 0 ? pos : neg}`;
    };
    return `${part(c.lat, "N", "S")} ${part(c.lng, "E", "W")}`;
  }
  // A link that opens this app centred on the spot (see readSharedLink), so the
  // person you send it to can scan the same area.
  function appLink(c, name) {
    const u = new URL(location.href.split(/[?#]/)[0]);
    u.searchParams.set("ll", `${c.lat.toFixed(5)},${c.lng.toFixed(5)}`);
    if (name) u.searchParams.set("name", name.slice(0, 60));
    return u.toString();
  }
  // Added to anything shared, so the safety note travels with the location.
  const SHARE_SAFETY = "Safety: sightings are not proof. Verify before eating anything, treat all wild water, and check local rules (public land can still ban foraging).";
  function coordText(c, label) {
    const lines = [`${label}: ${fmtDec(c)}`, fmtDms(c)];
    if (c.acc) lines.push(`GPS accuracy ±${Math.round(c.acc)} m`);
    lines.push(`Map: https://www.openstreetmap.org/?mlat=${c.lat.toFixed(5)}&mlon=${c.lng.toFixed(5)}#map=16/${c.lat.toFixed(5)}/${c.lng.toFixed(5)}`);
    lines.push("", SHARE_SAFETY);
    return lines.join("\n");
  }
  async function copyText(text, done = "Copied") {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
      toast(`${done}: ${text.split("\n")[0]}`);
    } catch {
      window.prompt("Copy this:", text); // older browsers or a blocked clipboard: let the person copy by hand
    }
  }
  async function shareCoords(c, label, name) {
    const text = coordText(c, label), url = appLink(c, name);
    if (navigator.share) {
      try { await navigator.share({ title: `${label}: ${fmtDec(c)}`, text, url }); return; }
      catch (err) { if (err.name === "AbortError") return; } // the person cancelled the share sheet
    }
    copyText(`${text}\nOpen in Lost in Nature: ${url}`, "Share text copied");
  }
  const coordTarget = (which) => which === "you"
    ? state.you && { c: state.you, label: "My location", name: "" }
    : state.center && { c: state.center, label: state.placeName ? `Search centre (${state.placeName})` : "Search centre", name: state.placeName };
  function renderCoords() {
    for (const [id, which] of [["#coordCenter", "center"], ["#coordYou", "you"]]) {
      const row = $(id), t = coordTarget(which);
      row.hidden = !t;
      if (!t) continue;
      $("[data-dec]", row).textContent = fmtDec(t.c);
      $("[data-dms]", row).textContent = fmtDms(t.c);
      const acc = $("[data-acc]", row);
      if (acc) acc.textContent = t.c.acc ? `±${Math.round(t.c.acc)} m` : "";
    }
  }
  $("#coords").addEventListener("click", (e) => {
    const b = e.target.closest("[data-copy], [data-share]");
    if (!b) return;
    const t = coordTarget(b.dataset.copy || b.dataset.share);
    if (!t) return;
    if (b.dataset.copy) copyText(fmtDec(t.c), "Coordinates copied");
    else shareCoords(t.c, t.label, t.name);
  });

  // ───────────── Map ─────────────
  const map = L.map("map", { zoomControl: true, preferCanvas: true, worldCopyJump: true }).setView(
    state.center ? [state.center.lat, state.center.lng] : [20, 0], state.center ? 12 : 2);
  L.tileLayer(Sources.TILE_URL, {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  // Fingers are less precise than a mouse: on touch screens a dot answers taps further from its centre
  const COARSE = matchMedia("(pointer: coarse)").matches;
  const renderer = L.canvas({ padding: 0.3, tolerance: COARSE ? 10 : 5 });
  const layers = { edible: L.featureGroup(), fungi: L.featureGroup(), insects: L.featureGroup(), medicinal: L.featureGroup(), water: L.featureGroup() }; // feature groups pass clicks up from their dots
  Object.values(layers).forEach((l) => l.addTo(map));
  // land polygons sit in their own pane, under the sightings and water
  map.createPane("land").style.zIndex = 350;
  const landRenderer = L.canvas({ pane: "land", padding: 0.3 });
  const landLayer = L.layerGroup().addTo(map);

  const ptKey = (lat, lng) => lat.toFixed(5) + "," + lng.toFixed(5);
  /**
   * Land class at a point. Each source (OpenStreetMap, and PAD-US in the US) gives
   * its own answer from the smallest area it maps there. If they agree, that's
   * shown as "2 sources"; if they disagree, the more restrictive answer wins.
   * A live "Verify land" check at that exact spot overrides both.
   */
  function landAt(lat, lng) {
    const a = state.area;
    const key = ptKey(lat, lng);
    const v = a?.verified?.[key];
    if (v) return { cls: v.cls, poly: v.cls === "unmapped" ? null : v.poly, agree: v.agree, conflict: v.conflict, verified: v };
    const polys = a?.land?.polys;
    if (!polys?.length) return { cls: "unmapped", poly: null };
    let r = state.landCache.get(key);
    if (!r) {
      const by = Sources.landAtBySource(polys, lat, lng);
      const answers = Object.entries(by).map(([src, p]) => (p ? { src, cls: p.cls, label: p.label, name: p.name, owner: p.owner } : { src, cls: null }));
      const c = Sources.combineLand(answers);
      r = { cls: c.cls, poly: c.cls === "unmapped" ? null : c.poly, agree: c.agree, conflict: c.conflict };
      state.landCache.set(key, r);
    }
    return r;
  }
  const landBadge = (l) => `<span class="badge land-${l.cls}" title="${esc(landTitle(l))}">${LAND[l.cls].short} land${
    l.verified ? " ✓" : l.conflict ? " · sources disagree" : l.agree ? " · 2 sources" : ""}</span>`;
  const landTitle = (l) => (l.poly ? [l.poly.label, l.poly.name, l.poly.owner].filter(Boolean).join(" · ") : "No public land mapped here: treat as private and ask permission")
    + (l.verified ? " (checked live)" : l.conflict ? " (sources disagree, so the more restrictive answer is shown)" : l.agree ? " (OpenStreetMap and PAD-US agree)" : "")
    + ". Public land does not mean foraging is allowed: check local rules. Source: OpenStreetMap / PAD-US at scan time.";

  function drawLand() {
    landLayer.clearLayers();
    const polys = state.area?.land?.polys;
    if (!polys || !state.layers.land) return;
    // draw big areas first so small ones (inholdings, parks) stay clickable on top
    for (const p of [...polys].sort((a, b) => b.area - a.area)) {
      const col = LAND[p.cls].color;
      // not clickable itself: a tap anywhere shows the land there (see the map click handler)
      L.polygon(p.rings, { renderer: landRenderer, pane: "land", color: col, weight: 1, opacity: 0.7, interactive: false,
        fillColor: col, fillOpacity: p.cls === "private" ? 0.1 : 0.18 })
        .addTo(landLayer);
    }
  }
  let centerMarker = null, radiusCircle = null, youMarker = null;
  const COLORS = () => {
    const cs = getComputedStyle(document.documentElement);
    return { edible: cs.getPropertyValue("--edible").trim(), fungi: cs.getPropertyValue("--fungi").trim(), insects: cs.getPropertyValue("--insects").trim(),
      medicinal: cs.getPropertyValue("--medicinal").trim(), water: cs.getPropertyValue("--water").trim() };
  };

  function drawCenter() {
    if (!state.center) return;
    const ll = [state.center.lat, state.center.lng];
    if (!centerMarker) {
      centerMarker = L.marker(ll, { draggable: true, title: "Search centre" }).addTo(map);
      centerMarker.on("dragend", () => { const p = centerMarker.getLatLng(); setCenter({ lat: p.lat, lng: p.lng }, ""); });
    } else centerMarker.setLatLng(ll);
    if (!radiusCircle) radiusCircle = L.circle(ll, { radius: state.radiusKm * 1000, color: "#4caf50", weight: 2, fillOpacity: 0.04, dashArray: "6 6", interactive: false }).addTo(map);
    else { radiusCircle.setLatLng(ll); radiusCircle.setRadius(state.radiusKm * 1000); }
  }

  function layerFor(entry) {
    if (entry.kind === "fungus") return entry.uses.includes("edible") ? "fungi" : "medicinal"; // e.g. turkey tail, chaga: medicine, not food
    if (entry.kind === "insect") return "insects";
    return entry.uses.includes("edible") ? "edible" : "medicinal";
  }

  function drawFindings() {
    Object.values(layers).forEach((l) => l.clearLayers());
    const a = state.area;
    if (!a) return;
    const col = COLORS();
    const taxonToSci = new Map(a.inat.taxa.map((t) => [t.id, t]));
    const f = state.focus;
    const bounds = [];
    for (const o of a.inat.obs) {
      const t = taxonToSci.get(o.t);
      if (!t) continue;
      if (f && (f.kind !== "species" || f.key !== t.sci)) continue;
      const entry = SPECIES_BY_SCI.get(t.sci);
      const layer = layerFor(entry);
      if (!f && !state.layers[layer]) continue;
      if (!entry) continue;
      if (state.publicOnly && landAt(o.lat, o.lng).cls !== "public") continue;
      const m = t.nb
        ? L.circleMarker([o.lat, o.lng], { renderer, radius: 5, color: col[layer], weight: 1.5, fillColor: col[layer], fillOpacity: 0.25 }) // borrowed from a nearby area
        : L.circleMarker([o.lat, o.lng], { renderer, radius: 6, color: "#fff", weight: 1.5, fillColor: col[layer], fillOpacity: 0.9 });
      m.bindPopup(() => `<strong>${esc(t.common || entry.name)}</strong><br><i>${esc(t.name)}</i><br>${a.land ? landBadge(landAt(o.lat, o.lng)) + "<br>" : ""}${o.d ? (o.src === "gbif" && o.kind === "specimen" ? "Collected " : "Seen ") + esc(o.d) : ""}${o.o ? "<br><span style='color:#a65'>Location blurred by observer (±few km)</span>" : ""}`
        + (o.src === "gbif"
          ? `<br><span style="color:#777">GBIF ${esc(o.kind)}${o.ds ? " · " + esc(o.ds) : ""}</span><br><a href="https://www.gbif.org/occurrence/${o.gbifKey}" target="_blank" rel="noopener">View record ↗</a>`
          : `<br><span style="color:#777">iNaturalist observation</span><br><a href="https://www.inaturalist.org/observations/${o.id}" target="_blank" rel="noopener">View record ↗</a>`));
      m.addTo(layers[layer]);
      if (f) bounds.push([o.lat, o.lng]);
    }
    if (!f || f.kind === "water") {
      for (const w of a.water) {
        if (f && f.key !== w.id) continue;
        if (!f && !state.layers.water) continue;
        if (!f && state.publicOnly && w.pt && landAt(w.pt[0], w.pt[1]).cls !== "public") continue;
        const popup = () => `<strong>${w.icon} ${esc(w.name || w.label)}</strong><br>${esc(w.label)} · likelihood ${w.score}/100<br><a href="https://www.openstreetmap.org/${w.id}" target="_blank" rel="noopener">OSM record ↗</a>`;
        if (w.lines) {
          const pl = L.polyline(w.lines, { renderer, color: col.water, weight: w.type === "river" ? 4 : 2.5, opacity: 0.85 }).bindPopup(popup).addTo(layers.water);
          if (f) { const bb = pl.getBounds(); bounds.push(bb.getSouthWest(), bb.getNorthEast()); }
        } else {
          L.circleMarker(w.pt, { renderer, radius: w.score >= 70 ? 8 : 6, color: "#fff", weight: 2, fillColor: col.water, fillOpacity: 0.95 }).bindPopup(popup).addTo(layers.water);
          if (f) bounds.push(w.pt);
        }
      }
    }
    $("#clearFocus").hidden = !f;
    if (f && bounds.length) map.fitBounds(L.latLngBounds(bounds).pad(0.3), { maxZoom: 16 });
  }

  function drawYou() {
    if (!state.you) return;
    const ll = [state.you.lat, state.you.lng];
    if (!youMarker) youMarker = L.marker(ll, { icon: L.divIcon({ className: "", html: '<div class="you-dot"></div>', iconSize: [16, 16] }), zIndexOffset: 1000, title: "You" }).addTo(map);
    else youMarker.setLatLng(ll);
    renderCoords();
  }

  /*
   * Tapping the map never moves the search by itself: a near-miss on a small dot
   * used to start a whole new scan somewhere else. Instead a tap
   *   1. opens the nearest found item within finger reach, or
   *   2. shows what land is there, with a "Search here" button.
   * Long-press (right-click with a mouse) or dragging the pin moves the search directly.
   */
  const SNAP_PX = COARSE ? 28 : 18;
  let layerClickAt = 0;
  Object.values(layers).forEach((g) => g.on("click", () => { layerClickAt = Date.now(); }));

  function nearestFinding(latlng) {
    const p = map.latLngToLayerPoint(latlng);
    let best = null, bestD = SNAP_PX;
    for (const g of Object.values(layers)) {
      if (!map.hasLayer(g)) continue;
      g.eachLayer((m) => {
        let d, at;
        if (m.getLatLng) { at = m.getLatLng(); d = map.latLngToLayerPoint(at).distanceTo(p); }
        else if (m.closestLayerPoint) { const c = m.closestLayerPoint(p); if (!c) return; d = c.distance; at = map.layerPointToLatLng(c); }
        if (d != null && d < bestD) { bestD = d; best = { m, at }; }
      });
    }
    return best;
  }

  function searchHerePopup(latlng) {
    const el = document.createElement("div");
    el.className = "here-pop";
    const a = state.area;
    let land = "";
    if (a?.land) {
      const l = landAt(latlng.lat, latlng.lng);
      land = `<div>${landBadge(l)}</div>${l.poly ? `<div class="muted">${esc([l.poly.name, l.poly.label, l.poly.owner && "managed by " + l.poly.owner].filter(Boolean).join(" · "))}</div>` : ""}`;
    }
    const online = navigator.onLine;
    const spot = { lat: latlng.lat, lng: latlng.lng };
    el.innerHTML = `${land}<div><b>${fmtDec(spot)}</b><br><span class="muted">${fmtDms(spot)}</span></div>`
      + `<div class="here-actions"><button type="button" class="btn small" data-act="copy">Copy</button><button type="button" class="btn small" data-act="share">Share</button></div>`
      + (online ? `<button type="button" class="btn small primary" data-act="here">📍 Search here</button>` : `<div class="muted">Searching a new spot needs a connection.</div>`);
    el.querySelector('[data-act="copy"]').addEventListener("click", () => copyText(fmtDec(spot), "Coordinates copied"));
    el.querySelector('[data-act="share"]').addEventListener("click", () => shareCoords(spot, "Location", ""));
    if (online) el.querySelector('[data-act="here"]').addEventListener("click", () => { map.closePopup(); setCenter(spot, ""); });
    L.popup({ className: "here-popup", autoPan: false }).setLatLng(latlng).setContent(el).openOn(map);
  }

  map.on("click", (e) => {
    if (Date.now() - layerClickAt < 300) return; // the tap landed on a dot, which opened its own details
    const hit = nearestFinding(e.latlng);
    if (hit) { hit.m.openPopup(hit.at); return; }
    searchHerePopup(e.latlng);
  });
  map.on("contextmenu", (e) => {
    if (!navigator.onLine) return searchHerePopup(e.latlng);
    map.closePopup();
    setCenter({ lat: e.latlng.lat, lng: e.latlng.lng }, "");
  });

  // ───────────── Location & radius ─────────────
  function setCenter(c, name) {
    clearResults();
    state.center = { lat: +c.lat.toFixed(5), lng: +c.lng.toFixed(5) };
    state.placeName = name || `${state.center.lat.toFixed(4)}, ${state.center.lng.toFixed(4)}`;
    drawCenter();
    updateCenterLabel();
    savePrefs();
    scheduleScan();
  }
  // A new centre makes the previous area's findings misleading (wrong place, wrong
  // distances), so drop them from the list and map straight away rather than leaving
  // them up until the auto-scan starts. Saved areas stay in the Offline tab.
  function clearResults() {
    if (!state.area) return;
    state.area = null;
    state.focus = null;
    state.shown = {};
    state.openCards = new Set();
    prefs.lastArea = null; // otherwise a reload would jump back to the old saved area
    drawLand(); drawFindings();
  }
  function updateCenterLabel() {
    const lbl = $("#centerLabel");
    if (!state.center) { lbl.textContent = "Search, use your location, or tap the map and choose Search here"; }
    else lbl.textContent = `Centre: ${state.placeName} · ${fmtRadius(state.radiusKm)} radius`;
    $("#scanBtn").disabled = !state.center || !navigator.onLine || !areaFind().length;
    $("#scanBtn").textContent = state.area ? "Rescan" : "Scan area";
    updateFindButton();
    renderCoords();
  }
  const findDialog = $("#findDialog");
  let findSelectionConfirmed = false;
  function selectedFindData(area, find, fresh = null) {
    const datasets = find.map((key) => area.findCache?.[key]).filter(Boolean);
    if (fresh) datasets.push(fresh);
    const taxaById = new Map(), obsById = new Map();
    let water = [], nearby = null;
    for (const data of datasets) {
      for (const t of data.taxa || []) {
        const old = taxaById.get(t.id);
        if (!old) taxaById.set(t.id, { ...t });
        else {
          old.count = Math.max(old.count || 0, t.count || 0);
          old.gbif = Math.max(old.gbif || 0, t.gbif || 0);
          old.basis = { ...(old.basis || {}) };
          for (const [kind, count] of Object.entries(t.basis || {})) old.basis[kind] = Math.max(old.basis[kind] || 0, count);
          if (!old.photo) old.photo = t.photo;
        }
      }
      for (const o of data.obs || []) if (!obsById.has(o.id)) obsById.set(o.id, o);
      if (data.water) water = data.water;
      if (data.nearby) nearby = data.nearby;
    }
    return { inat: { taxa: [...taxaById.values()], obs: [...obsById.values()] }, water, nearby };
  }
  function cacheFindData(area, find, data) {
    for (const key of find) {
      const taxa = (data.taxa || []).filter((t) => {
        const entry = SPECIES_BY_SCI.get(t.sci);
        if (!entry) return false;
        if (key === "edible") return entry.kind === "plant" && entry.uses.includes("edible");
        if (key === "fungi") return entry.kind === "fungus" && entry.uses.includes("edible");
        if (key === "insects") return entry.kind === "insect";
        if (key === "medicinal") return entry.uses.includes("medicinal");
        return false;
      });
      const ids = new Set(taxa.map((t) => t.id));
      area.findCache[key] = {
        taxa,
        obs: (data.obs || []).filter((o) => ids.has(o.t)),
        ...(key === "water" ? { water: data.water || [] } : {}),
        nearby: taxa.some((t) => t.nb) ? data.nearby : null,
      };
    }
  }
  function updateFindSave() {
    const selected = $$("[data-find]", findDialog).some((input) => input.checked);
    $("#findSave").disabled = !selected || (!!state.area && !navigator.onLine);
  }
  function openFindDialog() {
    if (!termsAccepted()) { openTerms(); return; }
    $$("[data-find]", findDialog).forEach((input) => {
      input.checked = areaFind().includes(input.dataset.find);
      input.disabled = !!state.area && !navigator.onLine;
    });
    const activeFind = areaFind();
    $("#findCancel").hidden = !activeFind.length;
    $("#findSave").textContent = state.center ? "Search selected finds" : "Save selection";
    const unavailable = !!state.area && !navigator.onLine;
    $("#findStatus").hidden = !unavailable && !state.area;
    $("#findStatus").textContent = unavailable
      ? "Reconnect before changing finds for a saved area."
      : state.area ? "Previously searched results stay available; newly selected finds are searched, and unselected results are hidden." : "";
    updateFindSave();
    if (!findDialog.open) findDialog.showModal();
  }
  $("#findBtn").addEventListener("click", openFindDialog);
  $$("[data-find]", findDialog).forEach((input) => input.addEventListener("change", updateFindSave));
  $("#findCancel").addEventListener("click", () => findDialog.close());
  $("#findSave").addEventListener("click", () => {
    const next = FIND_OPTIONS.filter((x) => $(`[data-find="${x.key}"]`, findDialog).checked).map((x) => x.key);
    if (!next.length || (state.area && !navigator.onLine)) return;
    findDialog.close();
    applyFind(next);
  });
  // Make `next` the searched find groups and search whatever that adds.
  function applyFind(next) {
    const activeFind = areaFind();
    const changed = next.join(",") !== activeFind.join(",");
    findSelectionConfirmed = true;
    state.find = next;
    if (state.area) {
      state.area.find = next;
      if (changed && state.area.saved) {
        state.area.saved = false;
        prefs.lastArea = null;
      }
    }
    savePrefs();
    updateCenterLabel();
    if (changed && state.center) {
      if (state.area && navigator.onLine) scan(next, true);
      else if (!state.area) scheduleScan();
    } else if (state.center && !state.area) scheduleScan();
    else if (changed) render();
  }
  findDialog.addEventListener("cancel", (e) => { if (!areaFind().length) e.preventDefault(); });
  findDialog.addEventListener("close", () => {
    if (!areaFind().length && termsAccepted()) setTimeout(openFindDialog, 0);
  });
  function fillRadius() {
    const sel = $("#radiusSelect");
    const cur = +(state.units === "mi" ? state.radiusKm / KM_PER_MI : state.radiusKm).toFixed(1);
    // keep an area's exact radius selectable (e.g. 5 mi shown in km is 8 km, not a preset)
    const opts = RADII[state.units].includes(cur) ? RADII[state.units] : [...RADII[state.units], cur].sort((a, b) => a - b);
    const best = cur;
    sel.innerHTML = opts.map((o) => `<option value="${o}" ${o === best ? "selected" : ""}>${o} ${state.units}</option>`).join("");
  }
  $("#radiusSelect").addEventListener("change", (e) => {
    const v = +e.target.value;
    state.radiusKm = state.units === "mi" ? v * KM_PER_MI : v;
    drawCenter(); updateCenterLabel(); savePrefs();
    if (state.radiusKm > 10) toast(LARGE_RADIUS_WARNING, 6000);
    else if ($("#toast").textContent === LARGE_RADIUS_WARNING) {
      clearTimeout(toast._t);
      $("#toast").hidden = true;
    }
    if (state.center) { map.fitBounds(radiusCircle.getBounds(), { padding: [20, 20] }); scheduleScan(); }
  });

  function setUnits(u) {
    state.units = u;
    $$(".unit-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.unit === u)));
    // the radius itself doesn't change; it is just shown in the new unit
    fillRadius();
    const v = +$("#radiusSelect").value;
    state.radiusKm = u === "mi" ? v * KM_PER_MI : v;
    drawCenter(); updateCenterLabel(); savePrefs(); render();
  }
  $$(".unit-btn").forEach((b) => b.addEventListener("click", () => setUnits(b.dataset.unit)));

  // Light is the default; dark is a choice remembered on this device.
  function setTheme(dark) {
    const root = document.documentElement;
    if (dark) root.setAttribute("data-theme", "dark"); else root.removeAttribute("data-theme");
    const label = dark ? "Switch to light mode" : "Switch to dark mode";
    $("#themeBtn").setAttribute("aria-label", label);
    $("#themeBtn").title = label;
    document.querySelector('meta[name="theme-color"]').content = dark ? "#1c241d" : "#e8f5e9";
    try { localStorage.setItem("lin-theme", dark ? "dark" : "light"); } catch (e) {}
  }
  setTheme(document.documentElement.dataset.theme === "dark");
  $("#themeBtn").addEventListener("click", () => setTheme(document.documentElement.dataset.theme !== "dark"));

  // Search: place names (online) or raw coordinates (works offline)
  $("#searchForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = $("#searchInput").value.trim();
    if (!q) return;
    const m = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (m) { const c = { lat: +m[1], lng: +m[2] }; setCenter(c, ""); map.setView([c.lat, c.lng], 12); return; }
    if (!navigator.onLine) return toast("Place search needs a connection. Enter coordinates instead (e.g. 47.6, -122.3).");
    const box = $("#searchResults");
    try {
      const res = await Sources.geocode(q);
      if (!res.length) { toast("No places found"); return; }
      box.innerHTML = res.map((r, i) => `<button type="button" data-i="${i}">${esc(r.name)}</button>`).join("");
      box.hidden = false;
      $$("button", box).forEach((b) => b.addEventListener("click", () => {
        const r = res[+b.dataset.i];
        box.hidden = true;
        setCenter(r, r.name.split(",").slice(0, 2).join(","));
        map.fitBounds(radiusCircle.getBounds(), { padding: [20, 20] });
      }));
    } catch (err) { showError("Search failed: " + err.message); }
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".search, .search-results")) $("#searchResults").hidden = true; });

  // GPS
  let watchId = null;
  function startWatch() {
    if (!("geolocation" in navigator) || watchId != null) return;
    let last = 0;
    watchId = navigator.geolocation.watchPosition((p) => {
      state.you = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
      drawYou();
      if (Date.now() - last > 10000) { last = Date.now(); render(); } // refresh distances every 10 s
    }, () => {}, { enableHighAccuracy: true, maximumAge: 15000 });
  }
  $("#gpsBtn").addEventListener("click", () => {
    if (!("geolocation" in navigator)) return showError("Location isn't available on this device");
    toast("Finding your location…");
    navigator.geolocation.getCurrentPosition((p) => {
      state.you = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
      drawYou();
      if (!(state.area?.saved && !navigator.onLine)) {
        setCenter(state.you, "My location");
        map.fitBounds(radiusCircle.getBounds(), { padding: [20, 20] });
      } else map.setView([state.you.lat, state.you.lng], 15);
      startWatch();
      render();
    }, (err) => showError("Couldn't get location: " + err.message), { enableHighAccuracy: true, timeout: 20000 });
  });

  // ───────────── Scanning ─────────────
  function progress(pct, text) {
    const p = $("#progress");
    if (pct == null && !text) {
      p.hidden = true;
      p.classList.remove("indeterminate");
      return;
    }
    p.hidden = false;
    p.classList.toggle("indeterminate", pct == null);
    $("#progressBar").style.width = pct == null ? "" : `${Math.round(pct)}%`;
    $("#progressText").textContent = text || "";
  }

  // Relative share of the progress bar, and typical seconds, per scan segment:
  // the OpenStreetMap land and water queries usually take longest.
  const SEG_WEIGHT = { species: 1, locations: 2, gbif: 1.2, water: 2, land: 3.5, nearby: 2.5 };
  const SEG_SECS = { species: 4, locations: 8, gbif: 5, water: 12, land: 20, nearby: 12 };

  // Scans start automatically when a location is entered. The short delay means
  // tapping around the map to fine-tune the spot triggers one scan, not one per tap.
  let scanTimer = null, scanSeq = 0;
  function scheduleScan() {
    clearTimeout(scanTimer); scanTimer = null;
    scanSeq++;
    Sources.cancelScan();
    if (!state.center) progress(null);
    else if (!termsAccepted()) { progress(null); openTerms(); }
    else if (!state.area && !findSelectionConfirmed) { progress(null); openFindDialog(); }
    else if (!areaFind().length) { progress(null); openFindDialog(); }
    else if (!navigator.onLine) {
      progress(null);
      toast("You're offline, so this spot can't be scanned. Open a saved area from the Offline tab.");
    } else { progress(null, "Preparing scan…"); scanTimer = setTimeout(scan, 800); }
    render(); // results panel: spinner while the scan is about to start (old results already cleared)
  }

  /*
   * The scan runs in segments side by side, and the page updates as each one
   * arrives instead of waiting for the slowest:
   *   species list (iNaturalist) → sighting locations (iNaturalist)
   *   museum & survey records (GBIF)
   *   water (OpenStreetMap, server 1)   land access (OpenStreetMap server 2 + PAD-US)
   * Species appear first (names, photos, counts), then their map positions and
   * distances fill in, then water and land badges.
   */
  async function scan(findOverride, reuseArea = false) {
    clearTimeout(scanTimer); scanTimer = null;
    if (!state.center) return;
    if (!termsAccepted()) return openTerms();
    if (!state.area && !findSelectionConfirmed) return openFindDialog();
    if (!areaFind().length) return openFindDialog();
    const seq = ++scanSeq; // a newer scan makes this one stale; its results are then dropped
    const current = () => seq === scanSeq;
    // passed to the data sources: stops a superseded scan before its next request
    const guard = () => { if (!current()) throw new Error("superseded"); };
    const c = { ...state.center }, r = state.radiusKm;
    const find = Array.isArray(findOverride) && findOverride.length ? [...findOverride] : [...areaFind()];
    const sameArea = reuseArea && state.area
      && state.area.center.lat === c.lat && state.area.center.lng === c.lng && state.area.radiusKm === r;
    const area = sameArea ? state.area : {
      id: "a" + Date.now().toString(36), name: state.placeName, createdAt: Date.now(),
      center: c, radiusKm: r, inat: { taxa: [], obs: [] }, water: [], land: null, nearby: null, saved: false, verified: {},
      findCache: {},
    };
    area.findCache ||= {};
    const cachedFind = Object.keys(area.findCache);
    const queryFind = find.filter((key) => !cachedFind.includes(key));
    const hasSpecies = queryFind.some((x) => x !== "water");
    const wantsWater = queryFind.includes("water");
    area.find = find;
    const cached = selectedFindData(area, find);
    area.inat = cached.inat;
    area.water = cached.water;
    area.nearby = cached.nearby;
    area.loading = {
      species: hasSpecies, locations: hasSpecies, gbif: hasSpecies,
      water: wantsWater, land: !sameArea || !area.land, nearby: false,
    };
    if (sameArea && !queryFind.length && area.land) {
      scanSeq++;
      Sources.cancelScan();
      progress(null);
      area.loading = null;
      render();
      return;
    }
    Sources.newScan(); // aborts any earlier scan's requests still in flight
    const errors = [], warnings = []; // errors: something failed outright; warnings: it worked with a gap
    const fail = (what) => (e) => { if (e.name !== "AbortError" && e.message !== "superseded") errors.push(`${what}: ${e.message}`); };

    const SEGS = {
      species: "iNaturalist species", locations: "sighting locations", gbif: "GBIF records",
      water: "water sources", land: "land access", nearby: "nearby species",
    };
    if (!sameArea) loadArea(area); // show the empty area straight away; results fill in below
    else render();

    /*
     * Progress bar. Each segment gets a share of the bar sized to how long it
     * usually takes (land and water queries are the slow ones), filled by the
     * pages it has actually finished. Between pages, and for segments that are a
     * single request, a slow time-based creep keeps the bar moving, but it can only
     * cover part of the remaining gap, so the bar never runs far ahead of real
     * work. The bar never moves backwards.
     */
    const segs = {};
    const track = (k, started = true) => { segs[k] = { t0: started ? Date.now() : 0, f: 0, done: false, note: "" }; };
    // only the sections this search includes (see "Choose finds"); sighting locations start once species are in
    Object.keys(SEGS).filter((k) => area.loading[k]).forEach((k) => track(k, k !== "locations"));
    const t0 = Date.now();
    let shown = 0;
    const tick = () => {
      if (!current()) return clearInterval(ticker);
      let sum = 0, total = 0;
      for (const [k, sg] of Object.entries(segs)) {
        total += SEG_WEIGHT[k];
        if (sg.done) { sum += SEG_WEIGHT[k]; continue; }
        if (!sg.t0) continue;
        const creep = 1 - Math.exp(-(Date.now() - sg.t0) / 1000 / SEG_SECS[k]);
        sum += SEG_WEIGHT[k] * Math.min(0.95, sg.f + (1 - sg.f) * 0.7 * creep);
      }
      shown = Math.max(shown, 3 + 95 * (sum / total));
      const keys = Object.keys(segs), left = keys.filter((k) => !segs[k].done);
      const note = left.map((k) => segs[k].note).find(Boolean);
      const secs = Math.round((Date.now() - t0) / 1000);
      progress(shown, left.length
        ? `${keys.length - left.length} of ${keys.length} done · Searching: ${left.map((k) => SEGS[k]).join(", ")}…${secs >= 5 ? ` ${secs} s` : ""}${note ? ` · ${note}` : ""}`
        : "Finishing…");
    };
    const ticker = setInterval(tick, 250);
    // Sources report (message, fraction done, isNote). Notes, such as "map server busy,
    // retrying", are shown next to the bar until that segment makes progress again.
    const step = (k) => (msg, f, isNote) => {
      guard();
      const sg = segs[k];
      if (!sg) return;
      if (f != null) { sg.f = Math.max(sg.f, Math.min(1, f)); sg.note = ""; }
      if (isNote) sg.note = (msg || "").replace(/…$/, "").toLowerCase(); // "" clears it
    };
    const done = (k) => {
      if (area.loading && k in area.loading) area.loading[k] = false;
      if (segs[k]) segs[k].done = true;
      if (k === "species" && segs.locations) segs.locations.t0 = Date.now();
      tick();
    };
    tick();

    // Batch screen updates: data arrives in many small pieces
    let refreshT = null, landDirty = false;
    const refresh = (land) => {
      if (land) landDirty = true;
      if (refreshT) return;
      refreshT = setTimeout(() => {
        refreshT = null;
        if (!current()) return;
        if (landDirty) { landDirty = false; state.landCache = new Map(); drawLand(); }
        drawFindings(); render();
      }, 150);
    };

    let inatTaxa = [], inatObs = [], gb = { taxa: [], obs: [] }, nb = { taxa: [], obs: [] };
    const merge = () => {
      if (!current()) return;
      const m = Sources.mergeSpecies(inatTaxa, inatObs, gb);
      const combined = selectedFindData(area, find, { taxa: m.taxa.concat(nb.taxa), obs: m.obs.concat(nb.obs) });
      area.inat = combined.inat;
      if (combined.nearby) area.nearby = combined.nearby;
      refresh();
    };

    let speciesOk = true, gbifOk = true, waterOk = true;
    const speciesP = hasSpecies ? (async () => {
      try { inatTaxa = await Sources.inatSpecies(c, r, step("species"), (t) => { inatTaxa = t; merge(); }, queryFind); }
      catch (e) { speciesOk = false; fail("iNaturalist species")(e); }
      done("species"); merge();
      try {
        if (inatTaxa.length && current()) inatObs = await Sources.inatObservations(c, r, inatTaxa.map((t) => t.id), step("locations"), 2000, (o) => { inatObs = o; merge(); });
      } catch (e) { speciesOk = false; fail("sighting locations")(e); }
      done("locations"); merge();
    })() : Promise.resolve();
    const gbifP = hasSpecies ? Sources.gbif(c, r, step("gbif"), queryFind)
      .then((g) => { gb = g; merge(); })
      .catch((e) => { gbifOk = false; fail("GBIF")(e); })
      .finally(() => { done("gbif"); refresh(); }) : Promise.resolve();
    // nothing mapped inside the area? show the nearest sources just outside it
    const waterP = wantsWater ? Sources.water(c, r, step("water"))
      .then((ws) => (ws.length || !current() ? ws : Sources.nearbyWater(c, r, step("water"))))
      .then((ws) => { if (current()) area.water = ws; })
      .catch((e) => { waterOk = false; fail("water")(e); })
      .finally(() => { done("water"); refresh(); }) : Promise.resolve();
    const landP = area.loading.land ? Sources.land(c, r, step("land"))
      .then((l) => {
        if (!current()) return;
        area.land = l;
        for (const w of l.warnings || []) warnings.push("Land: " + w);
      })
      .catch((e) => { fail("land access")(e); if (current()) area.land = { polys: [] }; })
      .finally(() => { done("land"); refresh(true); }) : Promise.resolve();

    try {
      await Promise.all([speciesP, gbifP]);
      // Few or no guide species recorded here: borrow from the nearest records at a similar elevation
      const local = area.inat.taxa;
      if (hasSpecies && local.length < 5 && current()) {
        area.loading.nearby = true;
        track("nearby"); // adds its share to the bar, which pauses until the work catches up
        try {
          const n = await Sources.nearbySpecies(c, r, new Set(local.map((t) => t.id)), step("nearby"), 5, queryFind);
          if (n.taxa.length) { nb = n; area.nearby = { radiusKm: n.radiusKm, centerElev: n.centerElev }; merge(); }
        } catch (e) { fail("nearby records")(e); }
        finally { done("nearby"); }
      }
      await Promise.all([waterP, landP]);
    } finally {
      clearInterval(ticker);
      if (current()) progress(null);
    }
    if (!current()) return;
    if (hasSpecies && speciesOk && gbifOk) cacheFindData(area, queryFind, { ...area.inat, water: area.water, nearby: area.nearby });
    if (wantsWater && waterOk) cacheFindData(area, ["water"], { ...area.inat, water: area.water, nearby: area.nearby });
    const composed = selectedFindData(area, find);
    area.inat = composed.inat;
    area.water = composed.water;
    area.nearby = composed.nearby;
    area.loading = null;
    clearTimeout(refreshT); refreshT = null;
    state.landCache = new Map(); drawLand(); drawFindings(); render();
    const taxa = area.inat.taxa, water = area.water;
    if (errors.length) showError("Some data couldn't load (" + errors.concat(warnings).join("; ") + ")");
    else {
      const here = taxa.filter((t) => !t.nb).length, near = taxa.length - here;
      const summary = [];
      if (hasSpecies) summary.push(`Found ${here} useful species here${near ? ` (+${near} from nearby areas)` : ""}`);
      if (wantsWater) summary.push(`${summary.length ? "" : "Found "}${water.filter((w) => !w.outside).length} water features${water.some((w) => w.outside) ? " (nearest outside the area shown)" : ""}`);
      toast(summary.join(" and ") + (warnings.length ? ". Note: " + warnings.join("; ") : ""), warnings.length ? 9000 : 5000);
    }
  }
  $("#scanBtn").addEventListener("click", scan);

  function loadArea(area) {
    state.area = area;
    if (!area.findCache) {
      area.findCache = {};
      cacheFindData(area, Array.isArray(area.find) ? area.find : FIND_KEYS, {
        taxa: area.inat?.taxa || [], obs: area.inat?.obs || [],
        water: area.water || [], nearby: area.nearby || null,
      });
    }
    state.focus = null;
    state.shown = {};
    state.landCache = new Map();
    state.openCards = new Set();
    area.verified ||= {};
    state.center = area.center;
    state.radiusKm = area.radiusKm;
    state.placeName = area.name;
    fillRadius(); drawCenter(); updateCenterLabel();
    map.fitBounds(radiusCircle.getBounds(), { padding: [20, 20] });
    if (state.tab === "offline") selectTab("edible");
    savePrefs();
    drawLand();
    drawFindings();
    render();
  }

  // ───────────── Derived data ─────────────
  function speciesGroups() {
    const a = state.area;
    if (!a) return [];
    const groups = new Map();
    for (const t of a.inat.taxa) {
      const entry = SPECIES_BY_SCI.get(t.sci);
      if (!entry) continue;
      if (!groups.has(t.sci)) groups.set(t.sci, { entry, taxa: [], count: 0, inat: 0, gbif: 0, basis: {}, nearest: null, nearestKm: Infinity, pubNearest: null, pubKm: Infinity, pubCount: 0 });
      const g = groups.get(t.sci);
      g.taxa.push(t); g.count += t.count + (t.gbif || 0); g.inat += t.count; g.gbif += t.gbif || 0;
      for (const [k, n] of Object.entries(t.basis || {})) g.basis[k] = (g.basis[k] || 0) + n;
    }
    const byTaxon = new Map(a.inat.taxa.map((t) => [t.id, t.sci]));
    const ref = refPoint();
    for (const o of a.inat.obs) {
      const g = groups.get(byTaxon.get(o.t));
      if (!g || !ref) continue;
      const d = Geo.distKm(ref.pt, o);
      if (d < g.nearestKm) { g.nearestKm = d; g.nearest = o; }
      if (a.land && landAt(o.lat, o.lng).cls === "public") {
        g.pubCount++;
        if (d < g.pubKm) { g.pubKm = d; g.pubNearest = o; }
      }
    }
    for (const g of groups.values()) {
      g.taxa.sort((x, y) => (y.count + (y.gbif || 0)) - (x.count + (x.gbif || 0)));
      g.photo = g.taxa.find((t) => t.photo)?.photo || null;
      // a group is "nearby only" when none of its species are recorded inside the area
      g.nb = g.taxa.every((t) => t.nb) ? g.taxa.map((t) => t.nb).sort((x, y) => x.km - y.km)[0] : null;
      g.land = g.nearest ? landAt(g.nearest.lat, g.nearest.lng) : null;
      if (state.publicOnly) { g.nearest = g.pubNearest; g.nearestKm = g.pubKm; g.land = g.pubNearest ? { cls: "public", poly: landAt(g.pubNearest.lat, g.pubNearest.lng).poly } : null; }
    }
    const all = [...groups.values()];
    return state.publicOnly ? all.filter((g) => g.pubCount > 0) : all;
  }

  function waterItems() {
    const a = state.area;
    if (!a) return [];
    const ref = refPoint();
    return a.water.map((w) => {
      let km = Infinity, pt = null;
      if (ref) {
        if (w.lines) { const n = Geo.nearestOnLines(w.lines, ref.pt); if (n) { km = n.km; pt = n.pt; } }
        else { pt = { lat: w.pt[0], lng: w.pt[1] }; km = Geo.distKm(ref.pt, pt); }
      }
      const at = pt || (w.pt ? { lat: w.pt[0], lng: w.pt[1] } : w.lines ? { lat: w.lines[0][0][0], lng: w.lines[0][0][1] } : null);
      return { ...w, km, near: pt, at, land: at ? landAt(at.lat, at.lng) : { cls: "unmapped", poly: null } };
    }).filter((w) => !state.publicOnly || w.land.cls === "public");
  }

  function sortItems(items, kind) {
    const s = state.sort;
    const best = kind === "water"
      ? (w) => w.score - 12 * Math.log2(1 + w.km)
      : (g) => 10 * Math.log10(1 + g.count) - 2 * Math.min(g.nearestKm, 20) - RISK_PEN[g.entry.risk] - (g.nb ? (g.nb.habitat === "similar" ? 20 : 30) : 0);
    const name = kind === "water" ? (w) => w.name || w.label : (g) => g.entry.name;
    const fns = {
      best: (a, b) => best(b) - best(a),
      near: (a, b) => (kind === "water" ? a.km - b.km : (!!a.nb - !!b.nb) || a.nearestKm - b.nearestKm),
      count: kind === "water" ? (a, b) => b.score - a.score : (a, b) => b.count - a.count,
      name: (a, b) => name(a).localeCompare(name(b)),
    };
    return items.sort(fns[s] || fns.best);
  }

  // ───────────── Live land check ─────────────
  // A second, independent look at one spot: the full-detail OpenStreetMap areas
  // that contain it, and (in the US) the PAD-US record there.
  async function verifyAt(lat, lng) {
    const a = state.area, key = ptKey(lat, lng);
    if (!a || state.verifying.has(key)) return;
    if (!navigator.onLine) return toast("Checking land needs a connection");
    state.verifying.add(key); render();
    try {
      const v = await Sources.verifyLand(lat, lng);
      a.verified[key] = v;
      if (a.saved) await DB.put(a);
      const failed = v.answers.filter((x) => x.error).length;
      if (failed === v.answers.length) showError("Couldn't reach the land data services, try again in a minute");
      else toast(`Checked live: ${LAND[v.cls].label}${v.conflict ? " (sources disagree, so the stricter answer is used)" : v.agree ? " (sources agree)" : ""}`, 5000);
    } catch (e) { showError("Couldn't check land: " + e.message); }
    finally {
      state.verifying.delete(key);
      if (state.area === a) { drawFindings(); render(); }
    }
  }
  function answerText(x) {
    if (x.error) return `couldn't check (${esc(x.error)})`;
    if (!x.cls) return "no public or protected land recorded here";
    return `${esc(LAND[x.cls].label)}${x.name ? " · " + esc(x.name) : ""}${x.label && x.label !== LAND[x.cls].label ? ` (${esc(x.label)})` : ""}${x.owner ? ", managed by " + esc(x.owner) : ""}`;
  }
  function verifyHtml(pt) {
    if (!pt || !state.area?.land) return { btn: "", out: "" };
    const key = ptKey(pt.lat, pt.lng), v = state.area.verified?.[key], busy = state.verifying.has(key);
    const btn = `<button class="btn small" type="button" data-verify="${pt.lat},${pt.lng}" ${busy || !navigator.onLine ? "disabled" : ""}
      title="Check this exact spot live against full-detail land data">${busy ? "Checking land…" : v ? "🔎 Re-check land" : "🔎 Verify land"}</button>`;
    const out = v ? `<div class="callout ${v.cls === "public" ? "info" : "warn"} verify-out"><b>Land check at the nearest record</b> (live, ${new Date(v.at).toLocaleDateString()}):
      <b>${LAND[v.cls].label}</b>${v.conflict ? ". The sources disagree, so the more restrictive answer is used." : v.agree ? ". Both sources agree." : "."}
      <ul>${v.answers.map((x) => `<li>${esc(x.src)}: ${answerText(x)}</li>`).join("")}</ul>
      ${v.answers.length < 2 ? `<span class="muted">Outside the US only OpenStreetMap covers land access, so this re-checks its full-detail data rather than a second, independent source.</span>` : ""}</div>` : "";
    return { btn, out };
  }

  // ───────────── Rendering ─────────────
  const TABS = ["edible", "fungi", "insects", "water", "medicinal", "offline"];
  function selectTab(tab) {
    state.tab = tab;
    $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    render();
  }
  $$(".tabs button").forEach((b) => b.addEventListener("click", () => selectTab(b.dataset.tab)));
  $("#filterInput").addEventListener("input", (e) => { state.filter = e.target.value.toLowerCase(); render(); });
  $("#sortSelect").addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  $("#safeOnly").addEventListener("change", (e) => { state.safeOnly = e.target.checked; render(); });
  $("#publicOnly").addEventListener("change", (e) => { state.publicOnly = e.target.checked; drawFindings(); render(); });
  // Key: open on larger screens, collapsed on phones so it doesn't cover the small map
  const legend = $("#legend");
  const setLegend = (open) => { legend.classList.toggle("collapsed", !open); $("#legendToggle").setAttribute("aria-expanded", String(open)); };
  setLegend(localStorage.getItem("lin-key") ? localStorage.getItem("lin-key") === "open" : window.innerWidth >= 600);
  $("#legendToggle").addEventListener("click", () => {
    const open = legend.classList.contains("collapsed");
    setLegend(open);
    localStorage.setItem("lin-key", open ? "open" : "closed");
  });
  // Ticking a find group the search didn't include: offer to search for it, or cancel.
  const addFindDialog = $("#addFindDialog");
  let addFindKey = null;
  function promptAddFind(key) {
    const opt = FIND_OPTIONS.find((x) => x.key === key);
    const online = navigator.onLine;
    addFindKey = key;
    $("#addFindTitle").textContent = `Search for ${opt.label.toLowerCase()}?`;
    $("#addFindText").textContent = !state.center
      ? `${opt.label} will be added to what you search for.`
      : online
        ? `${opt.label} weren't included in this search. Search this area for them too? Results you already have are kept.`
        : `${opt.label} weren't included in this search, and searching needs a connection. Try again when you're online.`;
    $("#addFindOk").hidden = !!state.center && !online;
    $("#addFindOk").textContent = state.center ? "Search" : "Add";
    $("#addFindCancel").textContent = !!state.center && !online ? "Close" : "Cancel";
    addFindDialog.showModal();
  }
  $("#addFindOk").addEventListener("click", () => {
    const key = addFindKey;
    addFindKey = null;
    addFindDialog.close();
    if (!key) return;
    findSelectionConfirmed = true;
    applyFind(FIND_KEYS.filter((k) => k === key || areaFind().includes(k)));
  });
  $("#addFindCancel").addEventListener("click", () => addFindDialog.close());
  addFindDialog.addEventListener("close", () => { addFindKey = null; });

  $$("#legend input").forEach((cb) => cb.addEventListener("change", () => {
    if (cb.checked && FIND_KEYS.includes(cb.dataset.layer) && !areaFind().includes(cb.dataset.layer)) {
      cb.checked = false; // stays unticked unless the search actually runs for it
      promptAddFind(cb.dataset.layer);
      return;
    }
    state.layers[cb.dataset.layer] = cb.checked;
    if (cb.dataset.layer === "land") drawLand(); else drawFindings();
  }));
  $("#clearFocus").addEventListener("click", () => { state.focus = null; drawFindings(); map.fitBounds(radiusCircle.getBounds(), { padding: [20, 20] }); });

  function inTab(g, tab) {
    const e = g.entry;
    if (tab === "edible") return e.kind === "plant" && e.uses.includes("edible");
    if (tab === "fungi") return e.kind === "fungus" && e.uses.includes("edible");
    if (tab === "insects") return e.kind === "insect";
    if (tab === "medicinal") return e.uses.includes("medicinal");
    return false;
  }

  function renderNotSelected(el, key) {
    const label = FIND_OPTIONS.find((x) => x.key === key)?.label || key;
    el.innerHTML = `<div class="empty"><div class="big">🔎</div><p>${esc(label)} weren't included in this search.</p>
      <button type="button" class="btn" data-choose-find>Choose what to find</button></div>`;
    $("[data-choose-find]", el).addEventListener("click", openFindDialog);
  }

  function render() {
    const a = state.area;
    const groups = speciesGroups();
    const water = waterItems();
    const L8 = a?.loading;
    const speciesBusy = !!(L8 && (L8.species || L8.gbif));
    for (const t of ["edible", "fungi", "insects", "medicinal"]) {
      $(`[data-count="${t}"]`).textContent = !a ? "" : !areaFind().includes(t) ? "—" : groups.filter((g) => inTab(g, t)).length + (speciesBusy ? "…" : "");
    }
    $('[data-count="water"]').textContent = !a ? "" : !areaFind().includes("water") ? "—" : L8?.water ? "…" : water.length;

    $("#areaBar").hidden = !a || state.tab === "offline";
    if (a) {
      $("#areaName").textContent = a.name;
      const ref = refPoint();
      $("#areaMeta").textContent = `${fmtRadius(a.radiusKm)} radius · ${L8 ? "searching…" : a.saved ? "saved for offline ✓" : "not saved"} · distances ${ref?.label || ""}`;
      const here = $("#landHere");
      if (state.you && ref?.label === "from you" && a.land) {
        const l = landAt(state.you.lat, state.you.lng);
        here.hidden = false;
        here.className = `land-here land-${l.cls}`;
        const busy = state.verifying.has(ptKey(state.you.lat, state.you.lng));
        here.innerHTML = `You're on: <b>${LAND[l.cls].label}</b>${l.poly ? " · " + esc([l.poly.name, l.poly.owner].filter(Boolean).join(", ") || l.poly.label) : ""}`
          + (l.verified ? " · checked live ✓" : l.conflict ? " · sources disagree" : l.agree ? " · 2 sources agree" : "")
          + ` <button type="button" class="linkish" id="verifyHere" ${busy || !navigator.onLine ? "disabled" : ""}>${busy ? "checking…" : "🔎 Verify"}</button>`;
        $("#verifyHere").addEventListener("click", () => verifyAt(state.you.lat, state.you.lng));
      } else here.hidden = true;
      $("#saveBtn").textContent = a.saved ? "↻ Refresh offline copy" : "⬇ Save for offline";
      $("#saveBtn").disabled = !navigator.onLine || !!L8; // save once everything has arrived
    }
    // The safety note stays on top of a saved (offline) area, where nobody sees the banner or terms again.
    $("#areaSafety").hidden = !(a && (a.saved || !navigator.onLine)) || state.tab === "offline";
    $("#toolbar").hidden = !a || state.tab === "offline";
    $("#safeOnly").closest("label").hidden = state.tab === "water";

    const el = $("#tabContent");
    if (state.tab === "offline") return renderOffline(el);
    if (!a && scanTimer) {
      el.innerHTML = `<div class="empty" role="status"><div class="spinner" aria-hidden="true"></div><p>Scanning ${esc(state.placeName)}…</p></div>`;
      return;
    }
    if (!a) {
      el.innerHTML = `<div class="empty"><div class="big">🧭</div><p>Choose a centre point: search, use <b>My location</b>, or tap the map and choose <b>📍 Search here</b>. The area is scanned automatically.</p>
        <p class="muted">Going somewhere without signal? Scan the area first, then <b>Save for offline</b>.</p></div>`;
      return;
    }
    if (state.tab === "water") return areaFind().includes("water") ? renderWater(el, water, groups) : renderNotSelected(el, "water");
    if (!areaFind().includes(state.tab)) return renderNotSelected(el, state.tab);

    let items = groups.filter((g) => inTab(g, state.tab));
    const busyNote = L8 && Object.values(L8).some(Boolean) ? `<div class="callout loading">⏳ Still searching: ${[
      L8.species && "species", L8.gbif && "museum & survey records (GBIF)", L8.locations && "sighting locations", L8.land && "land access",
      L8.water && "water", L8.nearby && "nearby species"].filter(Boolean).join(", ")}. Results appear as they arrive.</div>` : "";
    if (state.safeOnly) items = items.filter((g) => g.entry.risk === "low");
    if (state.filter) items = items.filter((g) => (g.entry.name + " " + g.entry.sci + " " + g.taxa.map((t) => t.name + " " + t.common).join(" ")).toLowerCase().includes(state.filter));
    sortItems(items, "species");
    if (!items.length && speciesBusy) {
      el.innerHTML = busyNote + `<div class="empty" role="status"><div class="spinner" aria-hidden="true"></div><p>Searching for species…</p></div>`;
      return;
    }
    if (!items.length) {
      const what = { fungi: "edible fungi", insects: "edible insects", edible: "edible plants", medicinal: "medicinal plants or fungi" }[state.tab];
      el.innerHTML = `<div class="empty"><div class="big">🔎</div><p>None of the guide's ${what} have been recorded within this radius${a.nearby ? `, or at a similar elevation within ${fmtDist(a.nearby.radiusKm)}` : ""}.</p><p class="muted">Try a larger radius. Records come from iNaturalist and GBIF (museums, herbaria and surveys); absence here doesn't mean absence in the field.</p></div>`;
      return;
    }
    const n = state.shown[state.tab] || PAGE;
    // explain borrowed records once, above the list
    const nbCount = items.filter((g) => g.nb).length;
    const nbNote = nbCount ? `<div class="callout info">🧭 <b>${nbCount === items.length ? "No" : "Few"} guide species are on record within ${fmtRadius(a.radiusKm)}.</b>
      Also showing ${nbCount} recorded up to ${fmtDist(a.nearby.radiusKm)} away${a.nearby.centerElev != null ? ` at a similar elevation to your area (${Math.round(a.nearby.centerElev)} m / ${Math.round(a.nearby.centerElev * 3.281)} ft)` : ""}, so the habitat probably overlaps.
      They <b>may</b> grow here but haven't been recorded here. They're marked <span class="badge nearby">Nearby area</span> and listed after local records.</div>` : "";
    el.innerHTML = busyNote + nbNote + (state.tab === "fungi" ? `<div class="callout danger"><b>These fungi are edible once correctly identified, but fungi kill foragers every year.</b> Several have deadly lookalikes, listed on each card. Eat a wild mushroom only when you are certain of every feature, ideally confirmed in person by an experienced local forager, and cook it thoroughly. Try a small amount first.</div>` : "")
      + (state.tab === "insects" ? INSECT_RULES : "")
      + items.slice(0, n).map(speciesCard).join("")
      + (items.length > n ? `<button class="btn more" data-more>Show ${Math.min(PAGE, items.length - n)} more of ${items.length - n}</button>` : "");
    wireCards(el);
  }

  function speciesCard(g) {
    const e = g.entry;
    const ref = refPoint();
    const near = isFinite(g.nearestKm) ? `nearest${state.publicOnly ? " on public land" : ""} ${fmtDist(g.nearestKm)} ${Geo.compass(Geo.bearing(ref.pt, g.nearest))} ${ref.label}`
      : state.area.loading?.locations ? "locating…" : "location not shared";
    // if the nearest sighting isn't on public land, also point to the nearest one that is
    const habitat = g.nb ? ({ similar: `similar elevation${g.nb.dElev != null ? ` (${g.nb.dElev >= 0 ? "+" : "−"}${Math.abs(g.nb.dElev)} m)` : ""}`,
      different: `elevation differs by ${Math.abs(g.nb.dElev)} m, so less likely here`, unknown: "habitat not checked" }[g.nb.habitat]) : "";
    const pubNote = !g.nb && !state.publicOnly && g.land && g.land.cls !== "public" && g.pubNearest
      ? ` · on public land: ${fmtDist(g.pubKm)} ${Geo.compass(Geo.bearing(ref.pt, g.pubNearest))}` : "";
    const img = g.photo ? `<img class="thumb" loading="lazy" src="${esc(g.photo.url)}" alt="">` : `<div class="thumb placeholder">${{ fungus: "🍄", insect: "🦗" }[e.kind] || "🌿"}</div>`;
    const badges = e.uses.map((u) => `<span class="badge ${u}">${u}</span>`).join("") + `<span class="badge risk-${e.risk}">${RISK_LABEL[e.risk]}</span>`
      + (g.nb ? `<span class="badge nearby">Nearby area</span>` : g.land && state.area.land ? landBadge(g.land) : "");
    const species = g.taxa.slice(0, 8).map((t) => `<li><i>${esc(t.name)}</i>${t.common ? " — " + esc(t.common) : ""} <span class="muted">(${t.nb ? `nearest ${fmtDist(t.nb.km)} from centre, outside your area` : t.count + (t.gbif || 0)})</span></li>`).join("");
    // where the records come from
    const basis = Object.entries(g.basis).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${n} ${k}${n === 1 ? "" : "s"}`).join(", ");
    const srcLine = g.nb ? "" : [g.inat && `iNaturalist ${g.inat}`, g.gbif && `GBIF ${g.gbif}${basis ? ` (${basis})` : ""}`].filter(Boolean).join(" · ");
    const inatTaxon = g.taxa.find((t) => typeof t.id === "number");
    const gbTaxon = g.taxa.find((t) => t.gbifKey);
    const moreLink = inatTaxon ? `https://www.inaturalist.org/taxa/${inatTaxon.id}` : gbTaxon ? `https://www.gbif.org/species/${gbTaxon.gbifKey}` : "";
    const ver = !g.nb && g.nearest ? verifyHtml(g.nearest) : { btn: "", out: "" };
    const open = state.openCards.has(e.sci);
    return `<article class="card${open ? " open" : ""}" data-key="${esc(e.sci)}">
      <button class="card-head" type="button" aria-expanded="${open}">
        ${img}
        <div class="card-title">
          <h3>${esc(e.name)}</h3>
          <div class="sci">${esc(e.sci)}${e.match === "genus" ? " spp." : ""}</div>
          <div class="badges">${badges}</div>
          <div class="meta">${g.nb ? `Not recorded in your area · nearest record ${fmtDist(g.nearestKm)} ${g.nearest ? Geo.compass(Geo.bearing(refPoint().pt, g.nearest)) : ""} ${refPoint().label} · ${habitat}`
            : `${state.publicOnly ? `${g.pubCount} on public land` : `${g.count} sighting${g.count === 1 ? "" : "s"}`} · ${near}${pubNote}`}</div>
        </div>
        <span class="chev">▶</span>
      </button>
      <div class="card-body">
        ${g.photo ? `<img class="hero" loading="lazy" src="${esc(g.photo.url)}" alt="${esc(e.name)}"><div class="attr">Photo: ${esc(g.photo.attr)}</div>` : ""}
        ${e.lookalikes ? `<div class="callout ${e.risk === "high" ? "danger" : e.risk === "medium" ? "warn" : "info"}"><b>Lookalikes:</b> ${esc(e.lookalikes)}</div>` : ""}
        <dl class="facts">
          ${e.parts ? `<dt>Use</dt><dd>${esc(e.parts)}</dd>` : ""}
          ${e.season ? `<dt>Season</dt><dd>${esc(e.season)}</dd>` : ""}
          ${e.prep ? `<dt>Prep</dt><dd>${esc(e.prep)}</dd>` : ""}
          ${e.medicinal ? `<dt>Medicine</dt><dd>${esc(e.medicinal)}</dd>` : ""}
          ${e.notes ? `<dt>Notes</dt><dd>${esc(e.notes)}</dd>` : ""}
        </dl>
        <div class="muted" style="font-size:12px">${g.nb ? "Recorded nearby:" : "Recorded here:"}</div>
        <ul class="found-list">${species}</ul>
        ${srcLine ? `<div class="muted src-line">Records: ${srcLine}</div>` : ""}
        ${ver.out}
        <div class="card-actions">
          <button class="btn small" type="button" data-focus="species">📍 Show on map</button>
          ${ver.btn}
          ${moreLink ? `<a class="btn small" href="${moreLink}" target="_blank" rel="noopener">More photos ↗</a>` : ""}
        </div>
      </div>
    </article>`;
  }

  function renderWater(el, items, groups) {
    let list = items;
    if (state.filter) list = list.filter((w) => (w.name + " " + w.label).toLowerCase().includes(state.filter));
    sortItems(list, "water");
    const ref = refPoint();
    const indicators = groups.filter((g) => WATER_PLANTS.has(g.entry.sci));
    const best = [...items].sort((a, b) => (b.score - 12 * Math.log2(1 + b.km)) - (a.score - 12 * Math.log2(1 + a.km)))[0];
    const n = state.shown.water || PAGE;
    el.innerHTML = `
      <div class="callout warn"><b>Treat all wild water.</b> Even clear springs can carry Giardia, bacteria or chemicals.
        Best: filter (cloth, then a 0.1–0.2 µm filter), then <b>boil 1 minute</b> (3 min above 2,000 m / 6,500 ft), or use chlorine dioxide tablets.
        Avoid water near mines, farms, roads, or with algae scum.</div>
      ${best ? `<div class="callout info">🧭 <b>Best bet:</b> ${best.name ? `${esc(best.name)} (${esc(best.label.toLowerCase())})` : esc(best.label)}, ${fmtDist(best.km)} ${best.near ? Geo.compass(Geo.bearing(ref.pt, best.near)) : ""} ${ref.label}${state.area.land ? `, on ${LAND[best.land.cls].label.toLowerCase()}` : ""}.</div>` : ""}
      ${items.some((w) => w.outside) ? `<div class="callout info">🧭 <b>No water is mapped within ${fmtRadius(state.area.radiusKm)}.</b> Showing the nearest mapped sources just outside your area, marked <span class="badge nearby">Outside area</span>.</div>` : ""}
      ${indicators.length ? `<div class="callout info">🌾 <b>Water-loving plants recorded here:</b> ${indicators.map((g) => esc(g.entry.name)).join(", ")}. They usually grow at or near permanent water.</div>` : ""}
      ${state.area.loading?.water ? `<div class="empty" role="status"><div class="spinner" aria-hidden="true"></div><p>Finding water…</p></div>` : list.length ? list.slice(0, n).map((w) => waterCard(w, ref)).join("") : `<div class="empty"><p>${state.publicOnly ? "No mapped water sources on public land within this radius. Untick <b>Public land only</b> to see all." : "No water sources are mapped in OpenStreetMap within this radius."}</p></div>`}
      ${list.length > n ? `<button class="btn more" data-more>Show ${Math.min(PAGE, list.length - n)} more of ${list.length - n}</button>` : ""}
      <h3 class="section-title">Finding water when nothing is mapped</h3>
      <ul class="tips">
        <li>Follow the land downhill: water collects in valleys, gullies and at the base of cliffs.</li>
        <li>Look for bright green vegetation, willows, cattails, cottonwoods or reeds. They grow at or near water.</li>
        <li>Animal trails often converge on water, especially at dawn and dusk; birds fly low toward it.</li>
        <li>In a dry creek bed, dig at the outside of a bend or below a cliff, where water lingers underground.</li>
        <li>Collect rain on a tarp, and morning dew by wiping grass with a cloth and wringing it out.</li>
        <li>Tie a clear bag over a leafy, non-toxic branch in sun (transpiration bag).</li>
        <li>Green coconuts and tapped birch or maple sap (late winter) are naturally clean.</li>
        <li>Never drink seawater or urine, and don't eat snow without melting it first.</li>
      </ul>`;
    wireCards(el);
  }

  function waterCard(w, ref) {
    const open = state.openCards.has("w:" + w.id);
    const ver = w.outside ? { btn: "", out: "" } : verifyHtml(w.near || w.at);
    return `<article class="card${open ? " open" : ""}" data-water="${esc(w.id)}">
      <button class="card-head" type="button" aria-expanded="${open}">
        <div class="water-icon">${w.icon}</div>
        <div class="card-title">
          <h3>${esc(w.name || w.label)}</h3>
          <div class="badges"><span class="badge water">${esc(w.label)}</span>${w.outside ? `<span class="badge nearby">Outside area</span>` : state.area.land ? landBadge(w.land) : ""}</div>
          <div class="meta">${isFinite(w.km) ? `${fmtDist(w.km)} ${w.near ? Geo.compass(Geo.bearing(ref.pt, w.near)) : ""} ${ref.label}` : ""}</div>
          <div class="score"><span class="track"><span style="width:${w.score}%"></span></span>Drinkable-source likelihood ${w.score}/100</div>
        </div>
        <span class="chev">▶</span>
      </button>
      <div class="card-body">
        <ul class="found-list">${w.notes.map((n) => `<li>${esc(n)}</li>`).join("")}${state.area.land ? `<li>Land: ${esc(landTitle(w.land))}</li>` : ""}</ul>
        ${w.near ? `<div class="muted" style="font-size:12px">Nearest point: ${w.near.lat.toFixed(5)}, ${w.near.lng.toFixed(5)}</div>` : ""}
        ${ver.out}
        <div class="card-actions">
          <button class="btn small" type="button" data-focus="water">📍 Show on map</button>
          ${ver.btn}
          <a class="btn small" href="https://www.openstreetmap.org/${esc(w.id)}" target="_blank" rel="noopener">OSM record ↗</a>
        </div>
      </div>
    </article>`;
  }

  function wireCards(el) {
    $$(".card-head", el).forEach((h) => h.addEventListener("click", () => {
      const card = h.closest(".card");
      card.classList.toggle("open");
      const open = card.classList.contains("open");
      h.setAttribute("aria-expanded", String(open));
      const key = card.dataset.key || "w:" + card.dataset.water;
      if (open) state.openCards.add(key); else state.openCards.delete(key);
    }));
    $$("[data-verify]", el).forEach((b) => b.addEventListener("click", () => {
      const [lat, lng] = b.dataset.verify.split(",").map(Number);
      verifyAt(lat, lng);
    }));
    $$("[data-focus]", el).forEach((b) => b.addEventListener("click", () => {
      const card = b.closest(".card");
      state.focus = b.dataset.focus === "water" ? { kind: "water", key: card.dataset.water } : { kind: "species", key: card.dataset.key };
      drawFindings();
      if (window.innerWidth < 900) $("#map").scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    const more = $("[data-more]", el);
    if (more) more.addEventListener("click", () => { state.shown[state.tab] = (state.shown[state.tab] || PAGE) + PAGE; render(); });
  }

  // ───────────── Offline areas ─────────────
  async function renderOffline(el) {
    const areas = (await DB.all()).sort((a, b) => b.createdAt - a.createdAt);
    let usage = "";
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      usage = `Using ${fmtBytes(e.usage || 0)} of device storage.`;
    }
    el.innerHTML = `
      <div class="callout info">To use the app with no signal: scan an area while online, press <b>Save for offline</b>, then open the app
        from your home screen (browser menu → <i>Add to Home Screen</i> / <i>Install app</i>). Saved areas open with no connection, and GPS keeps working.</div>
      <div class="callout warn" role="note"><strong>⚠ Safety:</strong> saved sightings are not proof and may be out of date. Verify with an expert before eating anything, treat all wild water, and check local rules: public land can still ban foraging.</div>
      ${areas.length ? areas.map((a) => `
        <article class="card"><div class="area-item">
          <div class="info"><strong>${esc(a.name)}</strong>
            <span class="muted" style="font-size:12px">${fmtRadius(a.radiusKm)} radius · ${a.inat.taxa.length} species · ${a.water.length} water · ${a.tiles?.length || 0} map tiles · saved ${new Date(a.savedAt || a.createdAt).toLocaleDateString()}</span></div>
          <button class="btn small primary" data-open="${a.id}">Open</button>
          <button class="btn small danger" data-del="${a.id}" aria-label="Delete ${esc(a.name)}">Delete</button>
        </div></article>`).join("") : `<div class="empty"><div class="big">⬇</div><p>No saved areas yet.</p></div>`}
      <p class="muted" style="font-size:12px">${usage}</p>`;
    $$("[data-open]", el).forEach((b) => b.addEventListener("click", async () => loadArea(await DB.get(b.dataset.open))));
    $$("[data-del]", el).forEach((b) => b.addEventListener("click", async () => {
      const a = await DB.get(b.dataset.del);
      if (!confirm(`Delete "${a.name}" and its offline map and photos?`)) return;
      await deleteArea(a);
      if (state.area?.id === a.id) state.area.saved = false;
      render();
    }));
  }

  async function deleteArea(a) {
    await DB.del(a.id);
    // remove cached files no other saved area still uses
    const keep = new Set();
    for (const o of await DB.all()) { (o.tiles || []).forEach((u) => keep.add(u)); (o.photos || []).forEach((u) => keep.add(u)); }
    const cache = await caches.open("lin-offline");
    await Promise.all([...(a.tiles || []), ...(a.photos || [])].filter((u) => !keep.has(u)).map((u) => cache.delete(u)));
  }

  function openSaveDialog() {
    const a = state.area;
    if (!a) return;
    const d = $("#saveDialog");
    $("#saveName").value = a.name;
    for (const lvl of ["low", "medium", "high"]) {
      const n = Sources.tileUrls(a.center, a.radiusKm, lvl).urls.length;
      $(`[data-est="${lvl}"]`).textContent = `· ${n} tiles, about ${fmtBytes(n * 18000)}`;
    }
    const photos = new Set(a.inat.taxa.map((t) => t.photo?.url).filter(Boolean));
    $("#photoEst").textContent = `· ${photos.size} photos, about ${fmtBytes(photos.size * 70000)}`;
    if (a.detail) $(`input[name="detail"][value="${a.detail}"]`).checked = true;
    d.showModal();
  }
  $("#saveBtn").addEventListener("click", async () => {
    // a saved area is refreshed by re-scanning it, then saving again with the same settings
    if (state.area?.saved) {
      const old = state.area;
      await scan(old.find); // same finds as the saved copy
      if (state.area !== old) { state.area.name = old.name; state.area.id = old.id; state.area.detail = old.detail; }
    }
    openSaveDialog();
  });
  $("#saveDialog").addEventListener("close", () => { if ($("#saveDialog").returnValue === "ok") saveOffline(); });

  async function saveOffline() {
    const a = state.area;
    a.name = $("#saveName").value.trim() || a.name;
    a.detail = $('input[name="detail"]:checked').value;
    const withPhotos = $("#savePhotos").checked;
    const tiles = Sources.tileUrls(a.center, a.radiusKm, a.detail).urls;
    const photos = withPhotos ? [...new Set(a.inat.taxa.map((t) => t.photo?.url).filter(Boolean))] : [];
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {}); // ask the browser not to evict our data

    const cache = await caches.open("lin-offline");
    const urls = [...photos, ...tiles];
    let done = 0, failed = 0;
    progress(0, "Downloading for offline use…");
    const queue = urls.slice();
    async function worker() {
      while (queue.length) {
        const u = queue.shift();
        try {
          if (!(await cache.match(u))) {
            let res = await fetch(u, { mode: "cors", credentials: "omit" }).catch(() => null);
            if (!res || !res.ok) res = await fetch(u, { mode: "no-cors" }); // some photo hosts lack CORS headers
            if (res.ok || res.type === "opaque") await cache.put(u, res); else failed++;
          }
        } catch { failed++; }
        done++;
        if (done % 5 === 0 || done === urls.length) progress((done / urls.length) * 100, `Downloading ${done} / ${urls.length}`);
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker)); // 4 parallel requests: fast, but polite to tile servers
    progress(null);

    a.saved = true; a.savedAt = Date.now(); a.tiles = tiles; a.photos = photos;
    await DB.put(a);
    savePrefs();
    render();
    if (failed) showError(`Saved, but ${failed} of ${urls.length} files failed. Refresh while online to retry.`);
    else toast(`“${a.name}” is ready for offline use ✓`, 6000);
  }

  // ───────────── Connectivity ─────────────
  function netChanged() {
    const on = navigator.onLine;
    const n = $("#netStatus");
    n.textContent = on ? "Online" : "Offline";
    n.classList.toggle("off", !on);
    updateCenterLabel();
    render();
  }
  window.addEventListener("online", netChanged);
  window.addEventListener("offline", netChanged);

  // ───────────── Safety notice ─────────────
  // The terms must be accepted before the app can be used. Acceptance is stored
  // with the terms' version, so changed terms are asked for again.
  const TERMS_VERSION = "2026-12-17";
  const safety = $("#safetyDialog");
  const termsAccepted = () => { try { return JSON.parse(localStorage.getItem("lin-terms") || "{}").v === TERMS_VERSION; } catch { return false; } };
  function openTerms() {
    const done = termsAccepted();
    $("#termsAcceptRow").hidden = done;
    $("#termsDecline").hidden = done;
    $("#termsIntro").textContent = done ? "The safety notes and terms you accepted." : "Please read the safety notes and the terms below. You need to accept them to use the app.";
    const st = $("#termsStatus");
    if (done) { st.hidden = false; st.textContent = `Accepted on ${new Date(JSON.parse(localStorage.getItem("lin-terms")).at).toLocaleString()} (terms version ${TERMS_VERSION}).`; }
    else st.hidden = true;
    $("#safetyOk").textContent = done ? "Close" : "Accept and continue";
    $("#safetyOk").disabled = !done && !$("#termsAgree").checked;
    if (!safety.open) safety.showModal();
  }
  $("#termsAgree").addEventListener("change", (e) => { $("#safetyOk").disabled = !e.target.checked; });
  $("#safetyOk").addEventListener("click", () => {
    const first = !termsAccepted();
    if (first) {
      if (!$("#termsAgree").checked) return;
      localStorage.setItem("lin-terms", JSON.stringify({ v: TERMS_VERSION, at: new Date().toISOString() }));
    }
    safety.close();
    if (!state.area) openFindDialog();
    else if (!areaFind().length) openFindDialog();
  });
  // Compact reminder under the header. "Got it" hides it for 30 days; "Details" reopens the full notes.
  const BANNER_DAYS = 30;
  const banner = $("#safetyBanner");
  const bannerDismissedAt = () => { try { return Number(localStorage.getItem("lin-banner")) || 0; } catch { return 0; } };
  banner.hidden = Date.now() - bannerDismissedAt() < BANNER_DAYS * 864e5;
  $("#safetyBannerClose").addEventListener("click", () => {
    try { localStorage.setItem("lin-banner", String(Date.now())); } catch { /* private mode: it just comes back next visit */ }
    banner.hidden = true;
  });
  $("#safetyDetails").addEventListener("click", openTerms);
  $("#termsDecline").addEventListener("click", () => {
    const st = $("#termsStatus");
    st.hidden = false;
    st.textContent = "You need to accept the terms to use Lost in Nature. If you don't agree, please close this page.";
  });
  // Escape or other ways of closing don't get past the terms before they're accepted
  safety.addEventListener("cancel", (e) => { if (!termsAccepted()) e.preventDefault(); });
  safety.addEventListener("close", () => { if (!termsAccepted()) setTimeout(openTerms, 0); });
  $("#safetyAgain").addEventListener("click", openTerms);

  // ───────────── Boot ─────────────
  // A shared link (?ll=lat,lng&name=...) opens the app centred there. It's read once,
  // then removed from the address bar so a reload doesn't keep jumping back to it.
  function readSharedLink() {
    const q = new URLSearchParams(location.search);
    if (!q.has("ll") && !q.has("name")) return null;
    history.replaceState(null, "", location.pathname + location.hash);
    const m = (q.get("ll") || "").match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!m) return null;
    const lat = +m[1], lng = +m[2];
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat, lng, name: (q.get("name") || "").slice(0, 60) };
  }

  async function boot() {
    const shared = readSharedLink();
    if (shared) {
      state.center = { lat: +shared.lat.toFixed(5), lng: +shared.lng.toFixed(5) };
      state.placeName = shared.name || `Shared location ${state.center.lat.toFixed(4)}, ${state.center.lng.toFixed(4)}`;
      prefs.lastArea = null; // open the shared spot, not the last saved area
      savePrefs();
      map.setView([state.center.lat, state.center.lng], 12);
    }
    $$(".unit-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.unit === state.units)));
    fillRadius();
    if (state.center) drawCenter();
    updateCenterLabel();
    netChanged();

    // Re-open the last saved area (works with no connection)
    try {
      const areas = await DB.all();
      const last = areas.find((x) => x.id === prefs.lastArea) || (!navigator.onLine ? areas.sort((x, y) => y.createdAt - x.createdAt)[0] : null);
      if (last) loadArea(last);
      else if (!navigator.onLine && !areas.length) selectTab("offline");
    } catch (e) { console.warn(e); }

    if (!termsAccepted()) openTerms();
    else if (!state.area) openFindDialog();
    else if (!areaFind().length) openFindDialog();

    // Track position quietly if permission was already granted
    navigator.permissions?.query({ name: "geolocation" }).then((p) => { if (p.state === "granted") startWatch(); }).catch(() => {});

    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      // When an updated version takes over, reload once so the page and its code match.
      const hadController = !!navigator.serviceWorker.controller;
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController || reloaded) return; // first install: nothing old to replace
        reloaded = true;
        location.reload();
      });
      navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch((e) => console.warn("SW failed", e));
    }
  }
  boot();

  // exposed for debugging/tests
  window.LIN = { state, render, loadArea, scan, map };
})();
