# Lost in Nature

Find edible plants, fungi, insects, medicinal herbs and drinking water near any location, even offline

## Live

https://briangooding.github.io/lost-in-nature/

## What it does

It has no backend and no build step, and needs no API keys: just static files you can host anywhere.

- **Choose an area:** search a place, enter `lat, lng`, use your GPS, or tap the map and press **📍 Search here** (long-press or right-click searches straight away; you can also drag the pin). A plain tap never moves the search on its own: it opens the nearest found item within finger reach, or shows what land that spot is on, so near-misses on small map dots don't start a new scan. Pick a radius (0.5–25 mi or 1–40 km); radii over 10 km (about 6.2 mi) may take longer to scan. The **mi/km** switch in the top-right changes every distance in the app.
- **Choose finds and scan:** when no area is open, the chooser appears after accepting the safety terms and before the first search (saved choices are preselected). Choose edible plants, edible fungi, edible insects, medicinal plants and fungi, and/or water; the picker notes that water adds a slower map-server search, which often takes a scan past a minute. The app waits for confirmation before searching. Only selected find groups are searched; land data is still checked for access badges. Change the selection later to hide results or add more: earlier results stay cached with the area, so only newly selected groups are searched. Your choices are remembered. After confirming, as soon as you set a location (search result, coordinates, map tap, dragging the pin, My location) or change the radius, the app scans that circle. Rapid taps are combined into one scan, and **Rescan** repeats it. Selected results appear as each query finishes: species names and counts, then sighting locations and distances, alongside museum records, selected water, and land badges. The progress bar is weighted by how long each data section usually takes and filled by real page progress; beside it are how many sections are done, what is still loading, the elapsed time, and notes such as "waiting for a free map server". A "Still searching" note in the results says the same. Identical iNaturalist and GBIF requests are reused briefly for quicker rescans. It pulls real records:
  - 🌿 **Edible plants**, 🍄 **Edible fungi** and 🌼 **Medicinal** tabs: research-grade [iNaturalist](https://www.inaturalist.org) sightings plus [GBIF](https://www.gbif.org) records (herbarium and museum specimens, biodiversity surveys and other citizen-science projects; iNaturalist's own copies in GBIF are skipped, as are records from before 1950 or with a location vaguer than 5 km), matched against a curated guide of ~100 species. Each card has a photo, the parts used, season, preparation, medicinal uses, **dangerous lookalikes**, a risk rating, how many times it has been recorded here (and by which source), and the nearest sighting (distance and compass direction).
  - 🦗 **Edible insects:** about 30 edible insects (grasshoppers, locusts, crickets, katydids, weaver ants, termites, palm-weevil grubs, cicadas, giant water bugs, honey bees, mopane worms and more), with cooking rules and what to avoid (brightly coloured, hairy or stinging insects, blister beetles, and shellfish-allergy cross-reactions).
  - 💧 **Water:** taps, springs, wells, streams, rivers and lakes mapped in [OpenStreetMap](https://www.openstreetmap.org), each with a *drinkable-source likelihood* score (a mapped tap scores higher than a spring, which beats a stream, then a lake, then a pond). Seasonal, disused, private or "not drinkable" tags lower the score. The tab also lists water-loving plants recorded nearby, treatment advice, and tips for finding water where nothing is mapped.
- **Nearby-area fallback:** if fewer than 5 guide species are on record inside your radius, the app widens the search (3×, 10×, then 30×, up to 160 km) and borrows species recorded at a **similar elevation** to your area: within a region, elevation is the strongest single driver of climate and habitat. Within ±300 m counts as similar habitat; 300–800 m is shown as "less likely"; anything further apart is dropped. Borrowed species are badged **Nearby area**, listed after local records, faded on the map, and explained in a note at the top of each tab. If no water is mapped inside your radius, the nearest sources just outside it are shown, badged **Outside area**. Elevations come from [Open-Meteo](https://open-meteo.com/en/docs/elevation-api).
- **Public or private land:** a colour-coded land layer (🟢 public, 🟠 restricted, 🔴 private, ⚪ not mapped, so assume private). Every sighting and water source gets a land badge; cards point to the nearest sighting *on public land*; **Public land only** filters everything; and with GPS on, the app shows what land you're standing on. Data comes from OpenStreetMap worldwide (parks, reserves, national parks, common land, ownership and access tags, farms, housing and industry), plus the USGS [PAD-US](https://www.usgs.gov/programs/gap-analysis-project/science/pad-us-data-overview) public-access database in the US. Where areas overlap, the smallest one wins, so a private inholding inside a national forest counts as private.
  - **Second check:** in the US, OpenStreetMap and PAD-US each give their own answer. When they agree the badge says **2 sources**; when they disagree it says **sources disagree** and the more restrictive answer is used. **🔎 Verify land** on any card, or next to "You're on", re-checks that exact spot live against full-detail data: the OpenStreetMap areas that contain it (not the simplified outlines used for the map) and, in the US, the PAD-US record there. Results are kept with the area, including saved ones. Outside the US only OpenStreetMap covers land access, so there the check re-reads its full-detail data rather than a second, independent source.
- **Map:** colour-coded sightings and water. **Show on map** zooms to one species or source. The map key only ticks the find groups the current search included; groups it left out are unticked and faded. Ticking one asks whether to search this area for it too (keeping the results you have) or cancel; after searching, it is ticked.
- **Coordinates:** under the search bar, the app shows the latitude and longitude of the search centre and, once GPS is on, of you (with GPS accuracy), in decimal degrees and in degrees-minutes-seconds. Tapping any spot on the map shows that spot's coordinates too. **Copy** puts `lat, lng` on the clipboard (the same format the search box accepts). **Share** opens your phone's share sheet (or copies the text where sharing isn't available) with both formats, an OpenStreetMap link, and a link that opens Lost in Nature centred on that spot, so the person you send it to can scan the same area. Coordinates work offline; only the links need a connection to open.
- **Safety reminder:** a banner under the header says sightings are not proof, to verify with an expert before eating, to treat all wild water, and that public land can still ban foraging. **Details** reopens the full notes and terms; **Got it** hides the banner for 30 days. The same note is shown above the results of a saved area (and on the **⬇ Offline** tab), and **Share** adds it to the text you send. Land badges and the map key also say that public land does not mean foraging is allowed, and name the data sources.
- **Save for offline:** stores the findings, photos and map tiles on your device. With no connection the app opens straight to your saved area, and GPS still works, so distances and directions are measured from where you're standing.

## How to use

1. While online, scan the area you're heading to, then press **⬇ Save for offline** and choose the map detail level.
2. Install the app: in your phone browser's menu, choose **Add to Home Screen** (iOS Safari) or **Install app** (Android Chrome).
3. With no signal, open it from your home screen. Your saved areas are under the **⬇ Offline** tab.

Re-save an area (**↻ Refresh offline copy**) before each trip to update it.

To tell someone where you are, press **◎ My location**, then **Share** next to **◎** (or **Copy** and paste the numbers into a text or call). Read the degrees-minutes-seconds line aloud to emergency services if they ask for it.

If an error occurs, **Send to app developer** opens a prefilled GitHub issue draft. Review the text before submitting; issues may be public.

## Run locally

The service worker (which provides offline mode) only runs over `https://` or on `localhost`, not from a `file://` path.

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## How it's built

### How the data works, and its limits

- **Sightings are not guarantees.** iNaturalist and GBIF records show where people have photographed something, not what is there today. No records doesn't mean it isn't there. Some observers blur their locations by a few km (shown in the popup).
- **GBIF specimens can be old.** A herbarium sheet from 1960 shows a plant grew there then. The map popup shows each record's date, dataset and type.
- **The guide decides what counts.** Neither iNaturalist nor GBIF says whether a species is edible. `js/species.js` holds that knowledge. An entry matches either a whole genus (used only where the genus is broadly safe, e.g. *Rubus*) or one exact species. Edit that file to add regional species.
- **Water depends on OpenStreetMap coverage**, which is excellent in some places and thin in others.
- **Map-server reliability.** Water and land come from free public Overpass servers, which are often busy or down. Each query has a time limit per try and an overall budget, a busy server is retried after a pause, and a broken one is skipped for a while (remembered on the device). Each server gets one query at a time (two for overpass-api.de), so when only one works the queries wait their turn instead of all being refused. Land is fetched as two smaller queries (parks and reserves; private-land detail) that busy servers accept more readily. If only the detail query fails, the land layer still loads, with a warning that private inholdings may be missing.
- **Progress bar.** Each part of the scan gets a share of the bar sized to how long it usually takes, filled by the pages it has actually finished, plus a slow creep between pages that never runs far ahead of real work. Next to the bar: what's still loading, the elapsed time, and notes such as "waiting for a free map server".
- **Map tiles** come from the volunteer-run OpenStreetMap servers. Offline downloads are capped at 2,500 tiles per area and fetched 4 at a time, to stay within their [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). For heavy use, change `TILE_URL` in `js/sources.js` to a tile provider you have an account with.

### ⚠ Safety and terms

The first time the app opens (and again whenever the terms change), it shows the safety notes and the terms of use, including a disclaimer of warranties, assumption of risk, limitation of liability, and release and indemnity. The app can't be used until the user ticks the agreement box and presses **Accept and continue**: Escape and **Decline** don't get past it, and no scan runs before acceptance. The acceptance time and terms version are stored on the device. Edit the text in `index.html` (`#safetyDialog`) and bump `TERMS_VERSION` in `js/app.js` to make everyone accept again. The wording is a starting point, not legal advice: have a lawyer review it for the places the app will be used.


Land access is a guide, not legal advice: public land can still ban foraging (many national parks do). Never eat a wild plant or fungus based on this app alone; several have deadly lookalikes, which every card lists. Treat all wild water (boil it, or filter plus disinfect). Medicinal notes describe traditional uses, not medical advice.

### Files

| Path | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `css/styles.css` | Styles (light & dark) |
| `js/species.js` | Curated field guide: edibility, medicine, lookalikes, risk |
| `js/sources.js` | iNaturalist, GBIF, Overpass (OSM water & land), PAD-US, Open-Meteo, Nominatim search, land checks, geo and tile maths |
| `js/db.js` | IndexedDB storage for saved areas |
| `js/app.js` | Map, tabs, cards, units, GPS, offline save and restore |
| `sw.js` | Service worker: app shell, offline tiles and photos |
| `vendor/leaflet/` | Leaflet 1.9.4 map library (bundled so the map works offline) |

Data: observations and photos © iNaturalist contributors (licence shown with each photo); further occurrence records via GBIF.org from the publishing institutions; map and water data © OpenStreetMap contributors (ODbL).

## Deploy

GitHub Pages serves the `main` branch. In the repository, go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then save. Pushing to `main` updates the live site.

### Site agents

Four AI agents (scanner, competitor analyst, designer, manager) audit this and other sites weekly. See [`agents/README.md`](agents/README.md).
