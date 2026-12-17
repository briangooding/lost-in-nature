/*
 * Data sources:
 *  - iNaturalist: research-grade observations of plants & fungi within the radius
 *  - OpenStreetMap Overpass: mapped water features (taps, springs, wells, streams, lakes)
 *  - Nominatim: place search
 * Plus geo helpers and map-tile maths for offline downloads.
 */
window.Geo = (() => {
  const R = 6371.0088;
  const rad = (d) => (d * Math.PI) / 180;
  function distKm(a, b) {
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function bearing(a, b) {
    const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
    const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }
  const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const compass = (deg) => DIRS[Math.round(deg / 45) % 8];
  function bbox(c, km) {
    const dLat = km / 110.574;
    const dLng = km / (111.32 * Math.cos(rad(c.lat)) || 1e-6);
    return { s: c.lat - dLat, n: c.lat + dLat, w: c.lng - dLng, e: c.lng + dLng };
  }
  /** Nearest point of any of the given polylines ([[lat,lng],...]) to p. */
  function nearestOnLines(lines, p) {
    let best = null, bestD = Infinity;
    for (const line of lines) for (const [lat, lng] of line) {
      const d = distKm(p, { lat, lng });
      if (d < bestD) { bestD = d; best = { lat, lng }; }
    }
    return best ? { pt: best, km: bestD } : null;
  }
  return { distKm, bearing, compass, bbox, nearestOnLines };
})();

window.Sources = (() => {
  const INAT = "https://api.inaturalist.org";
  // Public Overpass servers, tried in order when one is busy or failing
  const OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  ];
  const NOMINATIM = "https://nominatim.openstreetmap.org/search";
  const PLANTAE = 47126, FUNGI = 47170, INSECTA = 47158;
  const ALL_FIND = ["edible", "fungi", "insects", "medicinal", "water"];
  const sleep = (ms, signal) => new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(done, ms);
    function done() { signal?.removeEventListener("abort", abort); resolve(); }
    function abort() {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      reject(new DOMException("Aborted", "AbortError"));
    }
    signal?.addEventListener("abort", abort, { once: true });
  });

  // One scan at a time: starting a new scan aborts the previous scan's requests.
  let ctrl = null;
  function newScan() { ctrl?.abort(); ctrl = new AbortController(); return ctrl.signal; }
  function cancelScan() { ctrl?.abort(); ctrl = null; }
  const sig = () => ctrl?.signal;

  // iNaturalist asks API users to stay around 1 request per second
  let lastInat = 0, inatQueue = Promise.resolve();
  async function inatThrottle(signal) {
    const turn = inatQueue.then(async () => {
      const wait = lastInat + 700 - Date.now();
      if (wait > 0) await sleep(wait, signal);
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      lastInat = Date.now();
    });
    inatQueue = turn.catch(() => {});
    await turn;
  }

  // Exact iNaturalist and GBIF reads are reusable briefly for immediate rescans.
  const SEARCH_CACHE_TTL = 60_000, SEARCH_CACHE_LIMIT = 24, SEARCH_CACHE_MAX_CHARS = 4_000_000;
  const searchCache = new Map();
  let searchCacheChars = 0;
  function dropCachedSearch(url) {
    const entry = searchCache.get(url);
    if (entry) {
      searchCache.delete(url);
      searchCacheChars -= entry.json.length;
    }
  }
  function cachedSearch(url) {
    const entry = searchCache.get(url);
    if (!entry) return null;
    if (entry.expires <= Date.now()) {
      dropCachedSearch(url);
      return null;
    }
    dropCachedSearch(url);
    searchCache.set(url, entry);
    searchCacheChars += entry.json.length;
    return JSON.parse(entry.json);
  }
  function cacheSearch(url, data) {
    if (!url.startsWith(INAT) && !url.startsWith("https://api.gbif.org/")) return;
    const json = JSON.stringify(data);
    if (json.length > SEARCH_CACHE_MAX_CHARS) return;
    dropCachedSearch(url);
    while (searchCache.size >= SEARCH_CACHE_LIMIT || searchCacheChars + json.length > SEARCH_CACHE_MAX_CHARS) {
      dropCachedSearch(searchCache.keys().next().value);
    }
    searchCache.set(url, { json, expires: Date.now() + SEARCH_CACHE_TTL });
    searchCacheChars += json.length;
  }

  /**
   * fetch() that gives up after `ms` (body included). A timeout is reported as an
   * ordinary error with `timeout: true`, unlike a superseded scan (AbortError), so
   * callers retry or move to another server instead of stopping.
   */
  async function fetchT(url, opts = {}, ms = 30000, signal = sig()) {
    const c = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; c.abort(); }, ms);
    const stop = () => c.abort();
    if (signal) { if (signal.aborted) c.abort(); else signal.addEventListener("abort", stop, { once: true }); }
    try {
      const res = await fetch(url, { ...opts, signal: c.signal });
      return { res, text: await res.text() };
    } catch (e) {
      if (timedOut && !signal?.aborted) throw Object.assign(new Error("timed out"), { timeout: true });
      throw e;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
    }
  }

  /**
   * GET JSON with a per-try time limit. Busy answers (429, 5xx), dropped
   * connections, garbled bodies and timeouts are retried with a growing pause;
   * other HTTP errors fail straight away.
   */
  async function getJson(url, tries = 3, signal = sig(), ms = 30000) {
    const cached = cachedSearch(url);
    if (cached !== null) return cached;
    const host = new URL(url).host;
    let last = "is busy", wait = 0;
    for (let i = 0; i < tries; i++) {
      if (i) await sleep(wait || 1200 * i + Math.random() * 500, signal);
      wait = 0;
      if (signal?.aborted) throw new DOMException("aborted", "AbortError");
      if (url.startsWith(INAT)) await inatThrottle(signal);
      try {
        const { res, text } = await fetchT(url, { headers: { Accept: "application/json" } }, ms, signal);
        if (res.ok) {
          const data = JSON.parse(text);
          cacheSearch(url, data);
          return data;
        }
        if (res.status === 429 || res.status >= 500) {
          last = "is busy";
          // rate-limited: wait as long as the server asks, or back off doubling from 2 s
          if (res.status === 429) wait = Math.min(15000, (+res.headers.get("Retry-After") || 0) * 1000 || 2000 * 2 ** i) + Math.random() * 600;
          continue;
        }
        throw Object.assign(new Error(`${host} answered ${res.status}`), { final: true });
      } catch (e) {
        if (e.name === "AbortError" || e.final) throw e;
        last = e.timeout ? "timed out" : e instanceof SyntaxError ? "sent a broken answer" : "couldn't be reached";
      }
    }
    throw new Error(`${host} ${last}, try again in a minute`);
  }

  const qs = (o) => new URLSearchParams(o).toString();

  // Overpass mirrors fail in different ways: unreachable, a broken database, or
  // turning queries away when busy. One that failed hard is tried last for a
  // while (remembered across visits), so a dead mirror doesn't cost every scan a
  // wasted round trip before the working one is asked.
  // A dropped connection only sidelines a server briefly: browsers also report a
  // busy answer that lacks CORS headers (overpass-api.de's 429 page) as a network
  // error ("Load failed" in Safari), and that server is usually back within a minute.
  const DOWN_KEY = "lin-overpass-down", DOWN_MS = 10 * 60 * 1000, NET_DOWN_MS = 90 * 1000;
  let downAt = {}; // server url → time it may be tried first again
  try { downAt = JSON.parse(localStorage.getItem(DOWN_KEY) || "{}") || {}; } catch { /* private mode */ }
  const isDown = (u) => downAt[u] && Date.now() < downAt[u];
  function markDown(u, ms) {
    if (ms) downAt[u] = Date.now() + ms; else if (downAt[u]) delete downAt[u]; else return;
    try { localStorage.setItem(DOWN_KEY, JSON.stringify(downAt)); } catch { /* storage full or blocked */ }
  }

  // Public Overpass servers allow few queries at once from one address and turn
  // the rest away as "busy". So each server gets one of our queries at a time:
  // with several healthy servers the queries spread out; with only one they
  // queue for it instead of all being refused.
  const active = new Map(); // server url → queries running
  const SLOTS = { "overpass-api.de": 2 }; // its published per-address allowance
  const idle = (u) => (active.get(u) || 0) < (SLOTS[new URL(u).host] || 1);
  async function takeServer(prefs, signal, onWait) {
    for (let waited = 0; ; waited++) {
      if (signal?.aborted) throw new DOMException("aborted", "AbortError");
      const healthy = prefs.filter((u) => !isDown(u));
      const pool = healthy.length ? healthy : prefs; // all down: try them anyway
      const u = pool.find(idle);
      if (u) { active.set(u, (active.get(u) || 0) + 1); return u; }
      if (waited === 4) onWait?.();
      await sleep(250, signal);
    }
  }
  const release = (u) => active.set(u, Math.max(0, (active.get(u) || 1) - 1));

  /**
   * Run an Overpass query. Servers sometimes answer with an XML/HTML error page
   * (busy, rate-limited, timed out) instead of JSON, so the body is read as text
   * and turned into a readable message. A busy server is asked again after a
   * pause (busy servers often accept the next try); a dead one is skipped. Each
   * try has a time limit, and the whole query a time budget (counted from its
   * first try, not from when it began waiting for a free server), so a hung
   * server can't stall the scan. Two timeouts mean the query itself is too heavy
   * right now, and more tries wouldn't help.
   */
  async function overpass(q, { start = 0, signal = sig(), onStep, perTryMs = 60000, budgetMs = 150000, maxTries = 8 } = {}) {
    const prefs = OVERPASS.slice(start).concat(OVERPASS.slice(0, start));
    const errors = [];
    let timeouts = 0, t0 = 0, lastUrl = null;
    // a dead server fails within a second, so it doesn't use up one of the tries
    for (let i = 0, attempts = 0; i < maxTries && attempts < maxTries + OVERPASS.length; i++, attempts++) {
      // after a failure, prefer a different server, but don't skip the only working one
      const order = lastUrl && prefs.length > 1 ? prefs.filter((u) => u !== lastUrl).concat(lastUrl) : prefs;
      const url = await takeServer(order, signal, () => onStep?.("Waiting for a free map server…", null, true)), host = new URL(url).host;
      if (!t0) t0 = Date.now();
      const left = budgetMs - (Date.now() - t0);
      if (left < 8000) { release(url); errors.push("no free map server in time"); break; }
      onStep?.(i ? `Map server was busy, retrying (try ${i + 1})…` : "", null, true);
      const tTry = Date.now();
      let kind = null;
      try {
        const { res, text } = await fetchT(url, { method: "POST", body: "data=" + encodeURIComponent(q),
          headers: { "Content-Type": "application/x-www-form-urlencoded" } }, Math.min(perTryMs, left), signal);
        let data = null;
        try { data = JSON.parse(text); } catch { /* not JSON: an error page */ }
        const fail = (message, k) => Object.assign(new Error(message), { kind: k });
        if (data && res.ok) {
          // runtime errors (timeout, out of memory) arrive as JSON with a "remark"
          const remark = data.remark || "";
          if (/error/i.test(remark) && !(data.elements || []).length) {
            throw fail(remark.replace(/^runtime error:\s*/i, ""), /timeout|timed out|memory/i.test(remark) ? "timeout" : "down");
          }
          markDown(url, 0);
          return data;
        }
        const msg = (text.match(/<strong[^>]*>\s*Error\s*<\/strong>\s*:?\s*([^<]+)/i)?.[1] || "").trim();
        const quick = Date.now() - tTry < 8000;
        if (res.status === 429 || /rate_limited|too many|dispatcher/i.test(text)) throw fail("busy (rate-limited)", "busy");
        if (/timeout|timed out|out of memory/i.test(msg)) throw fail("query timed out", "timeout");
        if (res.status >= 500) throw fail(quick ? "busy" : "timed out", quick ? "busy" : "timeout");
        throw fail(msg || `answered ${res.status}`, "down");
      } catch (e) {
        if (e.name === "AbortError") throw e;
        kind = e.kind || (e.timeout ? "timeout" : "down"); // a dropped connection counts as down
        errors.push(`${host}: ${e.message}`);
        if (kind === "down") { markDown(url, e.kind ? DOWN_MS : NET_DOWN_MS); i--; }
      } finally {
        release(url);
      }
      lastUrl = url;
      if (kind === "timeout" && ++timeouts >= 2) break;
      await sleep(kind === "busy" ? 1200 + 800 * Math.min(i, 4) + Math.random() * 800 : 200, signal);
    }
    throw new Error("map servers are busy, try Rescan in a minute (" + [...new Set(errors)].join("; ") + ")");
  }

  /** Which curated species have been observed inside the circle? */
  function matchesFind(entry, find = ALL_FIND) {
    return (find.includes("edible") && entry.kind === "plant" && entry.uses.includes("edible"))
      || (find.includes("fungi") && entry.kind === "fungus" && entry.uses.includes("edible"))
      || (find.includes("insects") && entry.kind === "insect")
      || (find.includes("medicinal") && entry.uses.includes("medicinal"));
  }

  async function inatSpecies(c, radiusKm, onStep, onPartial, find = ALL_FIND) {
    const out = [];
    const wantsPlants = find.includes("edible") || find.includes("medicinal");
    const wantsFungi = find.includes("fungi") || find.includes("medicinal");
    const groups = [];
    if (wantsPlants || wantsFungi) {
      const both = wantsPlants && wantsFungi;
      groups.push({
        ids: both ? `${PLANTAE},${FUNGI}` : wantsPlants ? `${PLANTAE}` : `${FUNGI}`,
        pages: 4, what: both ? "plant & fungus" : wantsPlants ? "plant" : "fungus",
      });
    }
    // Insects get their own query so their high observation counts don't crowd
    // plants and fungi out when multiple groups are selected.
    if (find.includes("insects")) groups.push({ ids: `${INSECTA}`, pages: 2, what: "insect" });
    const share = groups.map(() => 0); // fraction of each group's pages fetched
    const report = (gi, f) => { share[gi] = f; onStep?.(null, share.reduce((a, b) => a + b, 0) / Math.max(1, groups.length)); };
    await Promise.all(groups.map(async (g, gi) => {
      for (let page = 1; page <= g.pages; page++) {
        onStep?.(`Checking ${g.what} records (page ${page}, up to ${g.pages})…`);
        const data = await getJson(`${INAT}/v1/observations/species_counts?` + qs({
          lat: c.lat, lng: c.lng, radius: radiusKm.toFixed(2),
          taxon_id: g.ids, quality_grade: "research",
          per_page: 500, page,
        }));
        out.push(...data.results);
        const last = data.results.length < 500 || page === g.pages;
        report(gi, last ? 1 : page / g.pages);
        onPartial?.(toTaxa(out, find));
        if (last) break;
      }
    }));
    return toTaxa(out, find);
  }

  function toTaxa(out, find = ALL_FIND) {
    const taxa = [];
    const seen = new Set();
    for (const r of out) {
      const t = r.taxon;
      if (!t || seen.has(t.id)) continue; // never count a species twice
      seen.add(t.id);
      const entry = window.SPECIES_INDEX.match(t?.name);
      if (!entry || !matchesFind(entry, find)) continue;
      const p = t.default_photo;
      taxa.push({
        id: t.id, name: t.name, common: t.preferred_common_name || "", count: r.count, sci: entry.sci,
        photo: p ? { url: p.medium_url || p.url, attr: p.attribution || "" } : null,
      });
    }
    return taxa;
  }

  let inatV2 = true; // set false once v2 fails, so later pages go straight to v1

  /** Exact sighting locations for the matched taxa (for the map and distances). */
  async function inatObservations(c, radiusKm, taxonIds, onStep, MAX = 2000, onPartial) {
    const obs = [];
    const seen = new Set();
    const chunks = [];
    for (let i = 0; i < taxonIds.length; i += 120) chunks.push(taxonIds.slice(i, i + 120));
    for (let ci = 0; ci < chunks.length && obs.length < MAX; ci++) {
      for (let page = 1; page <= 5 && obs.length < MAX; page++) {
        onStep?.(`Locating sightings (taxon batch ${ci + 1}/${chunks.length}, page ${page} of up to 5; ${obs.length}/${MAX} max locations)…`);
        const params = {
          lat: c.lat, lng: c.lng, radius: radiusKm.toFixed(2), taxon_id: chunks[ci].join(","),
          quality_grade: "research", per_page: 200, page, order_by: "observed_on",
        };
        let results, total = 0;
        try {
          if (!inatV2) throw new Error("v2 off");
          // v2 lets us request only the fields we need (much smaller download)
          const d = await getJson(`${INAT}/v2/observations?` + qs({ ...params, fields: "id,geojson,observed_on,obscured,taxon.id" }));
          results = d.results; total = d.total_results || 0;
          if (results.length && !results[0].geojson && !results[0].taxon) { inatV2 = false; throw new Error("v2 fields unsupported"); }
        } catch (e) {
          if (e.name === "AbortError") throw e;
          const d = await getJson(`${INAT}/v1/observations?` + qs(params));
          results = d.results; total = d.total_results || 0;
        }
        // this chunk is done after min(total, 5 pages) records, or once MAX is reached
        const chunkF = Math.min(1, (page * 200) / Math.max(1, Math.min(total, 1000)));
        onStep?.(null, Math.max((ci + chunkF) / chunks.length, obs.length / MAX));
        for (const o of results) {
          if (!o.geojson || !o.taxon || seen.has(o.id)) continue;
          seen.add(o.id);
          const [lng, lat] = o.geojson.coordinates;
          obs.push({ id: o.id, lat: +lat.toFixed(5), lng: +lng.toFixed(5), t: o.taxon.id, d: o.observed_on || "", o: !!o.obscured });
        }
        onPartial?.(obs.slice());
        if (results.length < 200) break;
      }
    }
    return obs;
  }

  // ───────────── Water ─────────────
  const WATER_TYPES = {
    tap:       { label: "Drinking-water tap / fountain", icon: "🚰", score: 95, note: "Mapped as drinking water. Usually treated, but check it is flowing and not shut off for the season." },
    point:     { label: "Water point", icon: "🚰", score: 85, note: "Refill point for drinking water (often for campers or boats)." },
    spring:    { label: "Spring", icon: "⛲", score: 75, note: "Groundwater coming to the surface, often the cleanest natural source. Collect right where it emerges, and still filter or boil it." },
    well:      { label: "Well", icon: "🪣", score: 62, note: "You may need a bucket, rope or working pump. Wells can be disused or contaminated." },
    stream:    { label: "Stream", icon: "〰️", score: 58, note: "Moving water. Collect from fast-flowing, clear stretches upstream of farms, roads and settlements. Always treat it." },
    waterfall: { label: "Waterfall", icon: "🌊", score: 56, note: "Moving, oxygenated water. Treat it like a stream." },
    river:     { label: "River", icon: "🏞️", score: 48, note: "Reliable volume, but rivers collect runoff from a large area. Filter AND boil or disinfect." },
    lake:      { label: "Lake / reservoir", icon: "💧", score: 42, note: "Standing water. Collect away from the shore edge and algae, and always treat it. Avoid water with blue-green algal scum." },
    pond:      { label: "Pond", icon: "💧", score: 30, note: "Small standing water, higher risk. Filter, then boil. Last resort." },
    canal:     { label: "Canal", icon: "〰️", score: 22, note: "Often polluted by boats and runoff. Last resort; filter and boil." },
  };

  function classify(tags) {
    const t = tags || {};
    let key = null;
    if (t.amenity === "drinking_water" || (t.man_made === "water_tap" && t.drinking_water !== "no")) key = "tap";
    else if (t.amenity === "water_point") key = "point";
    else if (t.natural === "spring") key = "spring";
    else if (t.man_made === "water_well") key = "well";
    else if (t.waterway === "waterfall") key = "waterfall";
    else if (t.waterway === "river") key = "river";
    else if (t.waterway === "stream" || t.waterway === "brook") key = "stream";
    else if (t.waterway === "canal") key = "canal";
    else if (t.natural === "water") {
      const w = t.water || "";
      if (["wastewater", "sewage", "basin", "lock", "salt", "salt_pool", "evaporation", "fishpass"].includes(w) || t.salt === "yes") return null;
      if (w === "river" || w === "stream") key = w === "river" ? "river" : "stream";
      else if (w === "pond" || w === "oxbow" || w === "lagoon") key = "pond";
      else if (w === "canal") key = "canal";
      else key = "lake";
    } else if (t.drinking_water === "yes") key = "tap";
    if (!key) return null;

    const base = WATER_TYPES[key];
    let score = base.score;
    const notes = [base.note];
    if (t.drinking_water === "yes" && key !== "tap") { score += 15; notes.unshift("Tagged as drinkable by mappers."); }
    if (t.drinking_water === "no") { score = 10; notes.unshift("⚠ Mapped as NOT drinkable."); }
    if (t.intermittent === "yes" || t.seasonal === "yes") { score -= 20; notes.push("Seasonal: may be dry part of the year."); }
    if (t.disused === "yes" || t.abandoned === "yes" || /disused|broken/.test(t.operational_status || "")) { score -= 30; notes.push("Marked disused or broken."); }
    if (t.access === "private" || t.access === "no") { score -= 10; notes.push("Private access."); }
    if (t.pump === "manual") notes.push("Hand pump.");
    if (t.fee === "yes") notes.push("Fee may apply.");
    return { type: key, label: base.label, icon: base.icon, score: Math.max(1, Math.min(100, score)), notes };
  }

  /** Thin a polyline to at most `max` vertices so stored areas stay small. */
  function thin(geom, max = 80) {
    if (geom.length <= max) return geom;
    const step = Math.ceil(geom.length / max);
    const out = geom.filter((_, i) => i % step === 0);
    out.push(geom[geom.length - 1]);
    return out;
  }

  async function water(c, radiusKm, onStep) {
    onStep?.("Finding mapped water sources…");
    const r = Math.round(radiusKm * 1000);
    const a = `(around:${r},${c.lat},${c.lng})`;
    const b = window.Geo.bbox(c, radiusKm);
    const q = `[out:json][timeout:55];
(
  nwr${a}[amenity=drinking_water];
  nwr${a}[amenity=water_point];
  nwr${a}[man_made=water_tap];
  nwr${a}[man_made=water_well];
  nwr${a}[natural=spring];
  node${a}[waterway=waterfall];
  node${a}[drinking_water=yes];
  relation${a}[natural=water];
)->.pts;
(
  way${a}[waterway~"^(river|stream|brook|canal)$"];
  way${a}[natural=water];
)->.lines;
.pts out tags center 1500;
.lines out tags geom(${b.s.toFixed(5)},${b.w.toFixed(5)},${b.n.toFixed(5)},${b.e.toFixed(5)}) 2500;`;

    const data = await overpass(q, { start: 0, onStep });

    const items = [];
    const groups = new Map(); // merge named rivers/streams/lakes split into many ways
    for (const el of data.elements || []) {
      const cls = classify(el.tags);
      if (!cls) continue;
      const name = el.tags?.name || "";
      const base = { id: `${el.type}/${el.id}`, name, ...cls };
      if (el.type === "node") items.push({ ...base, pt: [el.lat, el.lon] });
      else if (el.center) items.push({ ...base, pt: [el.center.lat, el.center.lon] });
      else if (el.geometry) {
        const geom = thin(el.geometry.filter(Boolean).map((g) => [+g.lat.toFixed(5), +g.lon.toFixed(5)]));
        if (geom.length < 2) continue;
        const key = name ? `${cls.type}:${name}` : null;
        if (key && groups.has(key)) {
          const g = groups.get(key);
          if (g.lines.length < 40) g.lines.push(geom);
          g.score = Math.max(g.score, cls.score);
        } else {
          const item = { ...base, lines: [geom] };
          if (key) groups.set(key, item);
          items.push(item);
        }
      }
    }
    return items;
  }

  // ───────────── Land access (public / restricted / private) ─────────────
  // Classes: "public" (open to the public), "restricted" (permit, seasonal, closed,
  // military), "private". Anything not covered by a polygon is "unmapped".
  const PUBLIC_OWN = ["public", "national", "state", "municipal", "county", "federal", "community", "government", "crown"];
  const PRIVATE_USE = {
    farmland: "Farmland", farmyard: "Farmyard", residential: "Residential", orchard: "Orchard", vineyard: "Vineyard",
    industrial: "Industrial", commercial: "Commercial", retail: "Retail", allotments: "Allotments",
    greenhouse_horticulture: "Greenhouses", quarry: "Quarry",
  };

  function classifyLand(t) {
    const own = (t.ownership || "").toLowerCase();
    const acc = (t.access || "").toLowerCase();
    const isProtected = t.boundary === "protected_area" || t.boundary === "national_park" || t.leisure === "nature_reserve";
    const isPark = ["park", "common", "recreation_ground"].includes(t.leisure) || t.landuse === "recreation_ground";
    const publicOwned = PUBLIC_OWN.includes(own);
    if (t.landuse === "military" || t.military) return { cls: "restricted", label: "Military land" };
    if (acc === "private" || acc === "no")
      return publicOwned || isProtected || isPark ? { cls: "restricted", label: "Public land, no public access" } : { cls: "private", label: "Private, no access" };
    if (own === "private")
      return isProtected || isPark || acc === "yes" || acc === "permissive"
        ? { cls: "public", label: "Privately owned, open to the public" } : { cls: "private", label: "Private land" };
    if (isProtected) return { cls: "public", label: t.boundary === "national_park" ? "National park" : (t.protection_title || "Protected area") };
    if (isPark) return { cls: "public", label: t.leisure === "common" ? "Common land" : "Public park" };
    if (publicOwned) return { cls: "public", label: "Public land" };
    if (PRIVATE_USE[t.landuse]) return { cls: "private", label: PRIVATE_USE[t.landuse] + " (private)" };
    return null;
  }

  /** Join relation member ways into closed rings (they arrive as separate segments). */
  function assembleRings(ways) {
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    const pool = ways.filter((w) => w.length > 1).map((w) => w.slice());
    const rings = [];
    while (pool.length) {
      let ring = pool.shift();
      for (let guard = 0; !same(ring[0], ring[ring.length - 1]) && guard < 5000; guard++) {
        const end = ring[ring.length - 1], start = ring[0];
        const i = pool.findIndex((w) => same(w[0], end) || same(w[w.length - 1], end) || same(w[0], start) || same(w[w.length - 1], start));
        if (i < 0) break;
        const w = pool.splice(i, 1)[0];
        if (same(w[0], end)) ring = ring.concat(w.slice(1));
        else if (same(w[w.length - 1], end)) ring = ring.concat(w.slice(0, -1).reverse());
        else if (same(w[w.length - 1], start)) ring = w.slice(0, -1).concat(ring);
        else ring = w.slice(1).reverse().concat(ring);
      }
      if (ring.length >= 4) rings.push(ring);
    }
    return rings;
  }

  function makePoly(id, name, info, owner, src, rings) {
    rings = rings.map((r) => thin(r.map(([a, b]) => [+a.toFixed(5), +b.toFixed(5)]), 400)).filter((r) => r.length >= 4);
    if (!rings.length) return null;
    let s = 90, n = -90, w = 180, e = -180, area = 0;
    for (const r of rings) {
      for (const [la, ln] of r) { if (la < s) s = la; if (la > n) n = la; if (ln < w) w = ln; if (ln > e) e = ln; }
      let a = 0;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][1] + r[i][1]) * (r[j][0] - r[i][0]);
      area += Math.abs(a / 2);
    }
    return { id, name, cls: info.cls, label: info.label, owner, src, rings, bb: [s, w, n, e], area };
  }

  /**
   * OpenStreetMap land areas, in two queries sent side by side:
   *   "core"   parks, reserves, national parks, military land (the public-land basics)
   *   "detail" ownership and private-access tags, farms, housing, industry
   * Two smaller queries are accepted by busy servers more readily than one large
   * one, and if the detail query fails the core answer still arrives (with a warning).
   */
  function osmLandQuery(a, part) {
    if (part === "core") return `[out:json][timeout:55];
(
  wr${a}[boundary~"^(protected_area|national_park)$"];
  wr${a}[leisure~"^(nature_reserve|park|common|recreation_ground)$"];
  wr${a}[landuse~"^(military|recreation_ground)$"];
);
out geom qt;`;
    return `[out:json][timeout:55][maxsize:400000000];
(
  wr${a}[ownership];
  wr${a}[access~"^(private|no)$"][!highway][!building][!barrier];
)->.own;
(
  wr${a}[landuse~"^(${Object.keys(PRIVATE_USE).join("|")})$"];
)->.priv;
.own out geom qt;
.priv out geom qt 4000;`;
  }

  function osmPolys(data) {
    const polys = [];
    const seen = new Set();
    for (const el of data.elements || []) {
      const key = `${el.type}/${el.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const t = el.tags || {};
      const info = classifyLand(t);
      if (!info) continue;
      let rings = [];
      const pts = (g) => (g || []).filter(Boolean).map((p) => [p.lat, p.lon]);
      if (el.type === "way" && el.geometry) rings = [pts(el.geometry)];
      else if (el.type === "relation" && el.members) rings = assembleRings(el.members.filter((m) => m.type === "way" && m.geometry).map((m) => pts(m.geometry)));
      const p = makePoly(key, t.name || "", info, t.operator || t.owner || "", "OpenStreetMap", rings);
      if (p) polys.push(p);
    }
    return polys;
  }

  async function landOsm(c, radiusKm, part, onStep) {
    const a = `(around:${Math.round(radiusKm * 1000)},${c.lat},${c.lng})`;
    // start on a different server from the water query (0), so the queries spread out
    const data = await overpass(osmLandQuery(a, part), { start: part === "core" ? 1 : 2, onStep });
    return osmPolys(data);
  }

  // US only: PAD-US (USGS Protected Areas Database) public-access layer. Much more
  // complete than OSM for federal land such as BLM and national forests.
  const PADUS = "https://services.arcgis.com/v01gqwM5QqNysAAi/ArcGIS/rest/services/Public_Access/FeatureServer/0/query";
  const MANAGERS = { USFS: "US Forest Service", BLM: "Bureau of Land Management", NPS: "National Park Service", FWS: "US Fish & Wildlife Service",
    BOR: "Bureau of Reclamation", USACE: "US Army Corps of Engineers", DOD: "Dept. of Defense", TVA: "Tennessee Valley Authority",
    SDNR: "State natural resources agency", SPR: "State parks", SFW: "State fish & wildlife", SLB: "State land board", CITY: "City", CNTY: "County", PVT: "Private", NGO: "Non-profit" };
  const inUS = (c) => (c.lat > 24 && c.lat < 50 && c.lng > -125 && c.lng < -66) || (c.lat > 51 && c.lat < 72 && (c.lng < -129 || c.lng > 170))
    || (c.lat > 18 && c.lat < 23 && c.lng > -161 && c.lng < -154) || (c.lat > 17.5 && c.lat < 18.7 && c.lng > -67.5 && c.lng < -65);

  function classifyPadus(props) {
    const p = {};
    for (const k in props) p[k.toLowerCase()] = props[k];
    const accRaw = String(p.pub_access ?? "").trim();
    const acc = /^o/i.test(accRaw) ? "OA" : /^r/i.test(accRaw) ? "RA" : /^(x|c)/i.test(accRaw) ? "XA" : "UK";
    const mtype = String(p.mang_type ?? "");
    const isPrivate = /^(pvt|priv)/i.test(mtype);
    const mgr = String(p.mang_name ?? "");
    const owner = MANAGERS[mgr] || mgr;
    let info;
    if (acc === "OA") info = { cls: "public", label: isPrivate ? "Privately owned, open to the public" : "Public land, open access" };
    else if (acc === "RA") info = { cls: "restricted", label: "Restricted access (permit or seasonal)" };
    else if (acc === "XA") info = { cls: "restricted", label: "Closed to the public" };
    else info = isPrivate ? { cls: "private", label: "Private land" } : { cls: "restricted", label: "Public land, access unknown" };
    return { info, owner, name: p.unit_nm || p.loc_nm || "" };
  }

  // Only the fields classifyPadus reads: much less to download than outFields=*
  const PADUS_FIELDS = "Pub_Access,Mang_Type,Mang_Name,Unit_Nm";

  async function landPadus(c, radiusKm) {
    const b = window.Geo.bbox(c, radiusKm);
    const polys = [];
    // coarser outlines for bigger areas: ~20 m detail at 1 km, ~100 m at 40 km
    const offset = Math.max(0.0002, Math.min(0.001, radiusKm * 0.000025));
    for (let page = 0; page < 2; page++) {
      const params = {
        where: "1=1", geometry: `${b.w},${b.s},${b.e},${b.n}`, geometryType: "esriGeometryEnvelope", inSR: 4326, outSR: 4326,
        spatialRel: "esriSpatialRelIntersects", returnGeometry: true, maxAllowableOffset: offset.toFixed(5), geometryPrecision: 5,
        resultRecordCount: 2000, resultOffset: page * 2000,
      };
      let feats, more = false;
      try {
        const d = await getJson(`${PADUS}?` + qs({ ...params, outFields: PADUS_FIELDS, f: "geojson" }), 2);
        if (d.error) throw new Error(d.error.message || d.error.details?.join(" ") || "PAD-US error");
        feats = (d.features || []).map((f) => ({ props: f.properties || {}, rings: geoRings(f.geometry) }));
        more = !!(d.exceededTransferLimit || d.properties?.exceededTransferLimit);
      } catch (e) {
        if (e.name === "AbortError") throw e;
        // Esri JSON with every field: works even if the service renames a field
        const d = await getJson(`${PADUS}?` + qs({ ...params, outFields: "*", f: "json" }), 2);
        if (d.error) throw new Error(d.error.message || "PAD-US error");
        feats = (d.features || []).map((f) => ({ props: f.attributes || {}, rings: (f.geometry?.rings || []).map((r) => r.map(([x, y]) => [y, x])) }));
        more = !!d.exceededTransferLimit;
      }
      feats.forEach((f, i) => {
        const { info, owner, name } = classifyPadus(f.props);
        const p = makePoly(`padus/${page}-${i}`, name, info, owner, "PAD-US (USGS)", f.rings);
        if (p) polys.push(p);
      });
      if (!more) break;
    }
    return polys;
  }
  function geoRings(g) {
    if (!g) return [];
    const flip = (r) => r.map(([x, y]) => [y, x]);
    if (g.type === "Polygon") return g.coordinates.map(flip);
    if (g.type === "MultiPolygon") return g.coordinates.flat().map(flip);
    return [];
  }

  /**
   * Land access from every source at once. Progress is reported as each source
   * finishes. If the OSM detail query fails but other sources answered, the
   * result still comes back, with a warning, because its gaps matter: private
   * inholdings inside parks may then be missing.
   */
  async function land(c, radiusKm, onStep) {
    onStep?.("Checking public & private land…", 0);
    const us = inUS(c);
    const jobs = [["core", landOsm(c, radiusKm, "core", onStep)], ["detail", landOsm(c, radiusKm, "detail", onStep)]];
    if (us) jobs.push(["padus", landPadus(c, radiusKm)]);
    let finished = 0;
    const results = await Promise.allSettled(jobs.map(([, p]) => p.finally(() => onStep?.(null, ++finished / jobs.length))));
    if (results.some((r) => r.reason?.name === "AbortError")) throw results.find((r) => r.reason?.name === "AbortError").reason;
    // a park with an ownership tag comes back from both OSM queries: keep one copy
    const ids = new Set();
    const polys = results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).filter((p) => !ids.has(p.id) && ids.add(p.id));
    const failed = results.map((r, i) => (r.status === "rejected" ? [jobs[i][0], r.reason?.message || "failed"] : null)).filter(Boolean);
    if (!polys.length && failed.length) throw new Error([...new Set(failed.map((f) => f[1]))].join("; "));
    const WHAT = { core: "OpenStreetMap parks and reserves", detail: "OpenStreetMap private-land detail (inholdings may be missing)", padus: "PAD-US public land" };
    const warnings = failed.map(([k, m]) => `${WHAT[k]} didn't load: ${m}`);
    return { polys, sources: [...new Set(polys.map((p) => p.src))], padus: us, warnings };
  }

  /** Land class at a point: the smallest polygon containing it wins (most specific). */
  function landAt(polys, lat, lng) {
    let best = null;
    for (const p of polys) {
      const [s, w, n, e] = p.bb;
      if (lat < s || lat > n || lng < w || lng > e) continue;
      if (best && p.area >= best.area) continue;
      let inside = false; // even-odd rule across all rings handles holes
      for (const r of p.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [yi, xi] = r[i], [yj, xj] = r[j];
        if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) best = p;
    }
    return best;
  }

  // ───────────── Fallback: nearest adjacent data with likely habitat overlap ─────────────
  /** Elevations (m) for [{lat,lng}] via Open-Meteo (free, no key; up to 100 points per call). */
  async function elevations(points) {
    const out = [];
    for (let i = 0; i < points.length; i += 100) {
      const chunk = points.slice(i, i + 100);
      const d = await getJson("https://api.open-meteo.com/v1/elevation?" + qs({
        latitude: chunk.map((p) => p.lat.toFixed(4)).join(","), longitude: chunk.map((p) => p.lng.toFixed(4)).join(","),
      }), 2);
      out.push(...(d.elevation || []));
    }
    return out;
  }

  /**
   * When the area has few or no guide species on record, widen the search step by
   * step and keep species recorded at a similar elevation: within a region,
   * elevation is the strongest single driver of climate and habitat.
   */
  async function nearbySpecies(c, radiusKm, haveIds, onStep, want = 5, find = ALL_FIND) {
    let R = radiusKm, extra = [];
    for (const [i, mult] of [3, 10, 30].entries()) {
      R = Math.min(radiusKm * mult, 160);
      onStep?.(`Few records here. Checking up to ${Math.round(R)} km away…`, i * 0.2);
      const t = await inatSpecies(c, R, undefined, undefined, find);
      extra = t.filter((x) => !haveIds.has(x.id));
      if (extra.length + haveIds.size >= want || R >= 160) break;
    }
    if (!extra.length) return { radiusKm: R, taxa: [], obs: [], centerElev: null };
    onStep?.("Locating nearby records…", 0.6);
    const obs = await inatObservations(c, R, extra.map((t) => t.id), (m) => onStep?.(m), 600);
    // nearest record of each species to the centre
    const nearest = new Map();
    for (const o of obs) {
      const d = window.Geo.distKm(c, o);
      if (d <= radiusKm) continue; // inside the area would have been found already
      const cur = nearest.get(o.t);
      if (!cur || d < cur.km) nearest.set(o.t, { o, km: d });
    }
    const located = extra.filter((t) => nearest.has(t.id));
    let centerElev = null, elevs = null;
    try {
      onStep?.("Comparing elevations (habitat match)…", 0.9);
      const e = await elevations([c, ...located.map((t) => nearest.get(t.id).o)]);
      centerElev = e[0];
      elevs = e.slice(1);
    } catch (e) { if (e.name === "AbortError") throw e; /* elevation is a bonus; carry on without it */ }
    const taxa = [];
    located.forEach((t, i) => {
      const n = nearest.get(t.id);
      const dElev = elevs && centerElev != null && elevs[i] != null ? Math.round(elevs[i] - centerElev) : null;
      const habitat = dElev == null ? "unknown" : Math.abs(dElev) <= 300 ? "similar" : Math.abs(dElev) <= 800 ? "different" : "unlikely";
      if (habitat === "unlikely") return; // probably a different habitat zone (e.g. mountain vs valley)
      taxa.push({ ...t, nb: { km: +n.km.toFixed(2), dElev, habitat } });
    });
    const keep = new Set(taxa.map((t) => t.id));
    return { radiusKm: R, taxa, obs: obs.filter((o) => keep.has(o.t)), centerElev };
  }

  /** Nearest mapped water just outside the area, when none is mapped inside it. */
  async function nearbyWater(c, radiusKm, onStep) {
    const R = Math.min(Math.max(radiusKm * 4, 10), 40);
    onStep?.(`No water mapped here. Checking up to ${Math.round(R)} km away…`);
    const items = await water(c, R);
    const dist = (w) => w.pt ? window.Geo.distKm(c, { lat: w.pt[0], lng: w.pt[1] }) : (window.Geo.nearestOnLines(w.lines, c)?.km ?? Infinity);
    return items.map((w) => ({ ...w, outside: true, outKm: dist(w) }))
      .filter((w) => w.outKm > radiusKm)
      .sort((a, b) => (a.outKm - a.score / 20) - (b.outKm - b.score / 20))
      .slice(0, 25);
  }

  // ───────────── GBIF: a second species source ─────────────
  // GBIF pools records from hundreds of sources: museum and herbarium specimens,
  // government surveys, Pl@ntNet, Mushroom Observer, Observation.org and more.
  // It also republishes iNaturalist; those copies are skipped (already counted).
  const GBIF = "https://api.gbif.org/v1/occurrence/search";
  const INAT_DATASET = "50c9509d-22c7-4a22-a47d-8c48425ef4a7";
  const GBIF_GROUPS = [{ key: 6, pages: 3, what: "plant" }, { key: 5, pages: 2, what: "fungus" }, { key: 216, pages: 2, what: "insect" }];
  const BASIS = { PRESERVED_SPECIMEN: "specimen", LIVING_SPECIMEN: "specimen", HUMAN_OBSERVATION: "observation",
    MACHINE_OBSERVATION: "observation", MATERIAL_SAMPLE: "sample", OCCURRENCE: "record" };

  async function gbif(c, radiusKm, onStep, find = ALL_FIND) {
    const b = window.Geo.bbox(c, radiusKm);
    const records = [];
    const groups = GBIF_GROUPS.filter((g) =>
      (g.what === "plant" && (find.includes("edible") || find.includes("medicinal")))
      || (g.what === "fungus" && (find.includes("fungi") || find.includes("medicinal")))
      || (g.what === "insect" && find.includes("insects")));
    const totalPages = groups.reduce((n, g) => n + g.pages, 0);
    let pagesDone = 0;
    await Promise.all(groups.map(async (g) => {
      for (let page = 0; page < g.pages; page++) {
        onStep?.(`Checking GBIF ${g.what} records (page ${page + 1} of up to ${g.pages})…`);
        const d = await getJson(`${GBIF}?` + qs({
          taxonKey: g.key, decimalLatitude: `${b.s.toFixed(4)},${b.n.toFixed(4)}`, decimalLongitude: `${b.w.toFixed(4)},${b.e.toFixed(4)}`,
          hasCoordinate: true, hasGeospatialIssue: false, occurrenceStatus: "PRESENT", limit: 300, offset: page * 300,
        }), 4); // GBIF rate-limits bursts of parallel pages; give it room to recover
        records.push(...(d.results || []));
        const last = d.endOfRecords || (d.results || []).length < 300;
        pagesDone += last ? g.pages - page : 1; // an early last page finishes the group
        onStep?.(null, pagesDone / totalPages);
        if (last) break;
      }
    }));
    const taxa = new Map(), obs = [];
    for (const r of records) {
      if (r.datasetKey === INAT_DATASET || /inaturalist/i.test(r.institutionCode || "")) continue;
      if (r.decimalLatitude == null || r.decimalLongitude == null) continue;
      if (r.year && r.year < 1950) continue;                          // too old to say much about today
      if ((r.coordinateUncertaintyInMeters || 0) > 5000) continue;    // location too vague
      const p = { lat: r.decimalLatitude, lng: r.decimalLongitude };
      if (window.Geo.distKm(c, p) > radiusKm) continue;               // bbox corners lie outside the circle
      const name = r.species || r.scientificName?.split(" ").slice(0, 2).join(" ");
      const entry = window.SPECIES_INDEX.match(name);
      if (!entry || !matchesFind(entry, find)) continue;
      const id = "g:" + (r.speciesKey || name);
      if (!taxa.has(id)) taxa.set(id, { id, name, common: r.vernacularName || "", count: 0, gbif: 0, sci: entry.sci, photo: null, basis: {}, gbifKey: r.speciesKey || null });
      const t = taxa.get(id);
      t.gbif++;
      const kind = BASIS[r.basisOfRecord] || "record";
      t.basis[kind] = (t.basis[kind] || 0) + 1;
      const m = (r.media || []).find((x) => x.type === "StillImage" && /^https:/.test(x.identifier || ""));
      if (!t.photo && m) t.photo = { url: m.identifier, attr: [m.rightsHolder || m.creator, m.license?.split("/").slice(-3, -1).join(" ")].filter(Boolean).join(", ") + " (via GBIF)" };
      obs.push({ id: "g" + r.key, lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5), t: id, d: (r.eventDate || "").slice(0, 10),
        src: "gbif", ds: r.datasetName || r.institutionCode || "", kind, gbifKey: r.key });
    }
    return { taxa: [...taxa.values()], obs };
  }

  /** Merge GBIF into iNaturalist results: same species share one entry, with both counts. */
  function mergeSpecies(inatTaxa, inatObs, gb) {
    const taxa = inatTaxa.map((t) => ({ ...t, gbif: 0 }));
    const byName = new Map(taxa.map((t) => [t.name.toLowerCase(), t]));
    const remap = new Map();
    for (const g of gb.taxa) {
      const ex = byName.get(g.name.toLowerCase());
      if (ex) { ex.gbif = g.gbif; ex.basis = g.basis; if (!ex.photo) ex.photo = g.photo; remap.set(g.id, ex.id); }
      else taxa.push({ ...g });
    }
    const obs = inatObs.concat(gb.obs.map((o) => (remap.has(o.t) ? { ...o, t: remap.get(o.t) } : o)));
    return { taxa, obs };
  }

  // ───────────── Land: second-opinion verification at one spot ─────────────
  const RANK = { public: 1, restricted: 2, private: 3 };
  /** Combine source answers. When they disagree, the more restrictive one wins (safer). */
  function combineLand(answers) {
    const known = answers.filter((a) => a && a.cls);
    if (!known.length) return { cls: "unmapped", agree: false, conflict: false, answers };
    const worst = known.reduce((a, b) => (RANK[b.cls] > RANK[a.cls] ? b : a));
    const conflict = known.some((a) => a.cls !== known[0].cls);
    return { cls: worst.cls, poly: worst, agree: known.length > 1 && !conflict, conflict, answers };
  }

  /** Smallest polygon containing the point, separately for each source. */
  function landAtBySource(polys, lat, lng) {
    const out = {};
    for (const src of new Set(polys.map((p) => p.src))) out[src] = landAt(polys.filter((p) => p.src === src), lat, lng);
    return out;
  }

  /**
   * Live check of one spot against full-detail data: OpenStreetMap areas that
   * contain the point (not the simplified, capped outlines used for the map), and
   * in the US the PAD-US record at that point.
   */
  async function verifyLand(lat, lng) {
    const ctrl2 = new AbortController();
    setTimeout(() => ctrl2.abort(), 45000);
    const jobs = [(async () => {
      const q = `[out:json][timeout:25];is_in(${lat},${lng})->.a;(way(pivot.a);rel(pivot.a););out tags bb;`;
      const d = await overpass(q, { start: 2, signal: ctrl2.signal, perTryMs: 25000, budgetMs: 42000, maxTries: 4 });
      let best = null, bestArea = Infinity;
      for (const el of d.elements || []) {
        const info = classifyLand(el.tags || {});
        if (!info) continue;
        const bb = el.bounds;
        const area = bb ? (bb.maxlat - bb.minlat) * (bb.maxlon - bb.minlon) : 1e9;
        if (area < bestArea) { bestArea = area; best = { ...info, name: el.tags.name || "", owner: el.tags.operator || el.tags.owner || "" }; }
      }
      return { src: "OpenStreetMap", ...(best || { cls: null }) };
    })()];
    if (inUS({ lat, lng })) jobs.push((async () => {
      const d = await getJson(`${PADUS}?` + qs({
        geometry: `${lng},${lat}`, geometryType: "esriGeometryPoint", inSR: 4326, spatialRel: "esriSpatialRelIntersects",
        outFields: "*", returnGeometry: false, f: "json",
      }), 2, ctrl2.signal);
      if (d.error) throw new Error(d.error.message);
      const hits = (d.features || []).map((f) => classifyPadus(f.attributes || {}));
      if (!hits.length) return { src: "PAD-US (USGS)", cls: null };
      const worst = hits.reduce((a, b) => (RANK[b.info.cls] > RANK[a.info.cls] ? b : a));
      return { src: "PAD-US (USGS)", ...worst.info, name: worst.name, owner: worst.owner };
    })());
    const settled = await Promise.allSettled(jobs);
    const answers = settled.map((r, i) => (r.status === "fulfilled" ? r.value : { src: i ? "PAD-US (USGS)" : "OpenStreetMap", cls: null, error: r.reason?.message || "failed" }));
    return { ...combineLand(answers), at: Date.now() };
  }

  async function geocode(q) {
    const data = await getJson(`${NOMINATIM}?` + qs({ format: "jsonv2", q, limit: 6 }), 1, undefined);
    return data.map((d) => ({ name: d.display_name, lat: +d.lat, lng: +d.lon }));
  }

  // ───────────── Map tiles ─────────────
  const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  const lon2x = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z);
  const lat2y = (lat, z) => {
    const r = (lat * Math.PI) / 180;
    return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
  };
  function tileUrls(c, radiusKm, detail) {
    const b = window.Geo.bbox(c, radiusKm * 1.1);
    // zoom where the whole circle spans ~3 tiles
    let base = 1;
    for (let z = 1; z <= 18; z++) { if (lon2x(b.e, z) - lon2x(b.w, z) >= 3) { base = z; break; } }
    const extra = { low: 2, medium: 3, high: 4 }[detail] ?? 3;
    let maxZ = Math.min(17, base + extra);
    const build = (mz) => {
      const urls = [];
      for (let z = Math.max(3, base - 3); z <= mz; z++) {
        const x0 = lon2x(b.w, z), x1 = lon2x(b.e, z), y0 = lat2y(b.n, z), y1 = lat2y(b.s, z);
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++)
          urls.push(TILE_URL.replace("{z}", z).replace("{x}", x).replace("{y}", y));
      }
      return urls;
    };
    let urls = build(maxZ);
    // keep downloads polite to the volunteer-run OSM tile servers
    while (urls.length > 2500 && maxZ > base) urls = build(--maxZ);
    return { urls, maxZoom: maxZ };
  }

  return { newScan, cancelScan, gbif, mergeSpecies, combineLand, landAtBySource, verifyLand, nearbySpecies, nearbyWater, elevations, inatSpecies, inatObservations, water, land, landAt, classifyLand, classifyPadus, geocode, tileUrls, TILE_URL, WATER_TYPES };
})();
