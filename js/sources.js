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
  const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const NOMINATIM = "https://nominatim.openstreetmap.org/search";
  const PLANTAE = 47126, FUNGI = 47170;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function getJson(url, tries = 3) {
    for (let i = 0; i < tries; i++) {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (res.ok) return res.json();
      // iNaturalist rate-limits bursts; back off and retry
      if (res.status === 429 || res.status >= 500) { await sleep(1500 * (i + 1)); continue; }
      throw new Error(`${new URL(url).host} answered ${res.status}`);
    }
    throw new Error(`${new URL(url).host} is busy — try again in a minute`);
  }

  const qs = (o) => new URLSearchParams(o).toString();

  /** Which curated species have been observed inside the circle? */
  async function inatSpecies(c, radiusKm, onStep) {
    const out = [];
    for (let page = 1; page <= 4; page++) {
      onStep?.(`Checking plant & fungus records (page ${page})…`);
      const data = await getJson(`${INAT}/v1/observations/species_counts?` + qs({
        lat: c.lat, lng: c.lng, radius: radiusKm.toFixed(2),
        taxon_id: `${PLANTAE},${FUNGI}`, quality_grade: "research",
        per_page: 500, page,
      }));
      out.push(...data.results);
      if (data.results.length < 500) break;
      await sleep(800); // be polite to the iNaturalist API (~1 req/sec)
    }
    const taxa = [];
    for (const r of out) {
      const t = r.taxon;
      const entry = window.SPECIES_INDEX.match(t?.name);
      if (!entry) continue;
      const p = t.default_photo;
      taxa.push({
        id: t.id, name: t.name, common: t.preferred_common_name || "", count: r.count, sci: entry.sci,
        photo: p ? { url: p.medium_url || p.url, attr: p.attribution || "" } : null,
      });
    }
    return taxa;
  }

  /** Exact sighting locations for the matched taxa (for the map and distances). */
  async function inatObservations(c, radiusKm, taxonIds, onStep) {
    const obs = [];
    const seen = new Set();
    const chunks = [];
    for (let i = 0; i < taxonIds.length; i += 120) chunks.push(taxonIds.slice(i, i + 120));
    const MAX = 2000;
    for (let ci = 0; ci < chunks.length && obs.length < MAX; ci++) {
      for (let page = 1; page <= 5 && obs.length < MAX; page++) {
        onStep?.(`Locating sightings… ${obs.length}`);
        const params = {
          lat: c.lat, lng: c.lng, radius: radiusKm.toFixed(2), taxon_id: chunks[ci].join(","),
          quality_grade: "research", per_page: 200, page, order_by: "observed_on",
        };
        let results;
        try {
          // v2 lets us request only the fields we need (much smaller download)
          const d = await getJson(`${INAT}/v2/observations?` + qs({ ...params, fields: "id,geojson,observed_on,obscured,taxon.id" }));
          results = d.results;
          if (results.length && !results[0].geojson && !results[0].taxon) throw new Error("v2 fields unsupported");
        } catch {
          const d = await getJson(`${INAT}/v1/observations?` + qs(params));
          results = d.results;
        }
        for (const o of results) {
          if (!o.geojson || !o.taxon || seen.has(o.id)) continue;
          seen.add(o.id);
          const [lng, lat] = o.geojson.coordinates;
          obs.push({ id: o.id, lat: +lat.toFixed(5), lng: +lng.toFixed(5), t: o.taxon.id, d: o.observed_on || "", o: !!o.obscured });
        }
        if (results.length < 200) break;
        await sleep(800);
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
    const q = `[out:json][timeout:90];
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
.pts out center tags 1500;
.lines out tags geom(${b.s.toFixed(5)},${b.w.toFixed(5)},${b.n.toFixed(5)},${b.e.toFixed(5)}) 2500;`;

    let data, lastErr;
    for (const url of OVERPASS) {
      try {
        const res = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
        if (!res.ok) throw new Error(`Overpass answered ${res.status}`);
        data = await res.json();
        break;
      } catch (e) { lastErr = e; }
    }
    if (!data) throw lastErr || new Error("Water lookup failed");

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

  async function geocode(q) {
    const data = await getJson(`${NOMINATIM}?` + qs({ format: "jsonv2", q, limit: 6 }), 1);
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

  return { inatSpecies, inatObservations, water, geocode, tileUrls, TILE_URL, WATER_TYPES };
})();
