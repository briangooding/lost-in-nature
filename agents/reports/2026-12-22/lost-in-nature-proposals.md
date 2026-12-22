# Proposed changes — Lost in Nature

## 1. Add a dismissible safety banner and a land-access explainer

**Impact:** high · **Effort:** s

The app tells people what to eat, drink and use as medicine, but shows no warning on the first screen. Land badges also need a source and a legality caveat, since 'public' does not mean foraging is allowed.

**Sketch**

```
+------------------------------------------------+
| ⚠ Sightings ≠ proof. Verify with an expert     |
| before eating. Treat all water. Public land    |
| may still ban foraging.  [Details] [Got it]    |
+------------------------------------------------+

Result card:
+------------------------------------------------+
| Wild garlic        [Public ⓘ]   12 sightings   |
| ⓘ Land data: OpenStreetMap, updated at scan.   |
|   Check local rules. Unmapped = assume private.|
+------------------------------------------------+
| Details sheet: sources, accuracy, ethics:      |
| verify, ask permission, take only what you need|
+------------------------------------------------+
```

**Changes**

- Add a compact banner under the header with 'Got it' dismissal stored in localStorage; it reappears after 30 days and the 'Details' link stays in the footer
- Write a short 'Details' bottom sheet covering sightings-based data, misidentification risk, water treatment, and the ethics rules (verify, ask permission, take only what you need)
- Add an ⓘ tooltip or sheet on each land badge giving the data source, the scan date, and the line 'Public land does not mean foraging is allowed'
- Show the safety line again at the top of the saved offline view and in the printed or shared output
- Add a one-line caveat under 'Unmapped (assume private)'

Files: `index.html`, `css/styles.css`, `js/ui.js`, `js/land-badges.js`

---

## 2. Replace the scan row with a numbered 3-step flow

**Impact:** high · **Effort:** m

New users can't tell what to do first: the radius select, category chooser, hint and disabled button all sit on one line. A clear order of steps cuts first-run confusion and frees up the mobile screen.

**Sketch**

```
+--------------------------------------------+
| Lost in Nature              [km/mi] [☾]    |
+--------------------------------------------+
| 1 Where?  [Search place…][📍 My location]  |
|    52.2053, 0.1218 ±15 m  [Details ▾]      |
| 2 What?   (🌿)(🍄)(🐛)(💊)(💧)  all ✓       |
| 3 How far? [ 5 km ▾ ]                      |
| [        Scan this area        ]           |
+--------------------------------------------+
|              MAP (min 40% height)          |
|  [Legend ▸]                                |
+--------------------------------------------+
```

**Changes**

- Restructure the locator and scan controls into steps 1 Where, 2 What and 3 How far, with one primary 'Scan this area' button
- Replace the 'Choose what to find' dropdown with category chips that are all selected by default, so the button is enabled as soon as a location exists
- Collapse the decimal/DMS coordinates, accuracy, Copy and Share into a 'Details ▾' disclosure
- Make the legend a collapsed chip over the map instead of an overlay
- Add aria-label to the unlabeled input and use matching category names across chips, legend and tabs
- Cap the controls height on phones so the map gets at least 40% of the viewport

Files: `index.html`, `css/styles.css`, `js/app.js`, `js/ui.js`

---

## 3. Surface 'Save before you go' offline readiness on the first screen

**Impact:** high · **Effort:** m

Offline use is the core promise, but the control only shows up after a scan and 'Offline' is the last tab. Users need to prepare while they still have signal.

**Sketch**

```
+--------------------------------------------+
| ● Online — save an area before you go      |
| [ Install app ]  [ Save area for offline ] |
+--------------------------------------------+
 After scan:
+--------------------------------------------+
| ✔ Saved: Cambridge 5 km · 2 Jun · 4.2 MB   |
| [Update] [Delete]                          |
+--------------------------------------------+
 Offline state:
| ○ Offline — showing saved area 'Cambridge' |
```

**Changes**

- Add a status strip at the top showing online or offline state and the saved-area name and date
- Show an 'Install app' button using the beforeinstallprompt event, with iOS 'Share → Add to Home Screen' instructions
- Show 'Save area for offline' right after a scan, with a size estimate, and keep it visible in the results header
- Move Offline to the first tab or a persistent header icon, and list saved areas with Update and Delete
- When offline, auto-open the most recent saved area and disable controls that need network, with an explanation
- Check that the service worker precaches the shell and map tiles for the saved bounding box

Files: `index.html`, `sw.js`, `js/offline.js`, `js/ui.js`, `manifest.webmanifest`

---

## 4. Clarify result sorting and filters, and add confidence and in-season cues

**Impact:** medium · **Effort:** m

'Best bet', 'Most sightings' and 'Lower-risk only' don't say what they mean, and the toolbar only appears after a scan. Per-card evidence and seasonality help foragers judge results with no signal.

**Sketch**

```
+--------------------------------------------+
| 24 results   Sort: [Most recent sightings ▾]|
| ☐ Hide toxic lookalikes ⓘ  ☐ In season now |
+--------------------------------------------+
| Chanterelle                 [Public]       |
| ●●●○ 18 sightings · last 3 wks             |
| J F M A M J J A S O N D                    |
| ░ ░ ░ ░ ░ ▓ ▓ ▓ ▓ ▓ ░ ░   ⚠ lookalike     |
+--------------------------------------------+
```

**Changes**

- Rename the sort options to plain language: 'Most sightings', 'Most recent', 'Nearest', and drop 'Best bet' unless a tooltip defines it
- Rename 'Lower-risk only' to 'Hide toxic lookalikes' and explain it in an ⓘ tooltip
- Add an 'In season now' filter based on the current month and per-species month data
- Show a confidence dot scale and the last-sighting date on each card, derived from observation count and recency
- Render a 12-month seasonality bar on each card, using a bundled static lookup table
- Show the toolbar greyed out before the first scan instead of hiding it

Files: `js/results.js`, `js/species-data.json`, `css/styles.css`, `index.html`

---

## 5. Fix the broken GBIF link, add a visible sources list, and complete share metadata

**Impact:** low · **Effort:** s

The GBIF link returns 403, which looks broken and weakens trust. Sources need credit, and shared links currently show no preview card.

**Sketch**

```
Footer:
+--------------------------------------------+
| Data sources & licences                    |
|  • iNaturalist (CC-BY-NC)  • GBIF (CC0/BY) |
|  • OpenStreetMap (ODbL)    • Land: OSM     |
| Report a problem · GitHub                  |
+--------------------------------------------+
<head>
 og:title og:description og:image og:url
 <link rel=canonical href=…>
```

**Changes**

- Replace the GBIF link with a working URL such as https://www.gbif.org/occurrence/search, or link to the dataset docs, and check the rest of the links
- Add a footer 'Data sources & licences' section listing each source and its licence
- Add og:title, og:description, og:image (1200x630), og:url and twitter:card meta tags
- Add a canonical link to the GitHub Pages URL
- Add a 'Report a problem' link to a prefilled GitHub issue, which works without a backend

Files: `index.html`, `assets/og-image.png`
