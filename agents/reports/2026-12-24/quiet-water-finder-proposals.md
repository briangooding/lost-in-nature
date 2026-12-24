# Proposed changes — Quiet Water Finder

## 1. Rework score to rank photo quality, not obscurity

**Impact:** high · **Effort:** m

The current score rewards unnamed water, distance from parking and few iNaturalist records, which pushes users to remote, low-habitat places. Ranking should reward what makes aquatic insects photographable: habitat, shoreline access and observed activity.

**Sketch**

```
+------------------------------------------------+
| Pond at Miller WMA            Score 82  [i]    |
| State WMA · 0.2 mi walk · shore access         |
|------------------------------------------------|
| Why this score                                 |
| Habitat (still/slow water, veg)  ████████ 34/40|
| Insect activity (iNat, 5 yr)     ██████░░ 22/30|
| Shore access & walk-in           ███████░ 18/20|
| Quiet bonus (capped)             ██░░░░░░  3/10|
|------------------------------------------------|
| Sort: [Best photo score v] Quiet | Closest      |
| Formula & caveats: how we score →              |
+------------------------------------------------+
```

**Changes**

- Replace the single score with four weighted factors: habitat (water type, vegetation or wetland tags, still or slow water), insect activity (iNaturalist Odonata/Ephemeroptera/etc. records, treated as a positive signal), shore access and short walk, and a quiet bonus capped at about 10%
- Remove the reward for unnamed water and for distance from parking; penalise very long walks instead
- Store the factor breakdown per spot in the result object and render it as bars in an expandable score panel
- Add a sort toggle (Best photo score / Quiet / Closest) with photo score as default
- Add a 'How scoring works' section with the formula, data sources and a note that access and safety must be verified on site

Files: `index.html`, `app.js`, `score.js`, `style.css`

---

## 2. One-tap first search with preset regions and a sample result

**Impact:** high · **Effort:** s

New visitors see no value until they type a place or grant location access, and on phones the search sits below a 52vh map. Presets and a prominent Near me button make the first search a single tap.

**Sketch**

```
+--------------------------------------------+
| Quiet Water Finder                         |
| Find calm water for aquatic insect macro   |
|                                            |
| [ ◎ Near me ]  or try a preset:            |
| [Hudson Valley][Ozarks][Florida spring]    |
| [Pacific NW][Texas Hill Country]           |
| Search a place: [__________] [Go]          |
|--------------------------------------------|
| Top result preview                         |
| 1. Miller Pond · Score 82 · 0.2 mi walk    |
| Scores rank photo quality. How? →          |
|--------------------------------------------|
|                 MAP (40vh)                 |
+--------------------------------------------+
```

**Changes**

- Move the sidebar above the map on narrow screens and reduce the map to about 40vh
- Add a large 'Near me' primary button plus 4–6 preset chips that run a search immediately with a fixed centre and radius
- Preload a default preset on first visit, or show a cached sample result, so the list is never empty
- Scroll to and highlight the result list after a search; add a 'Show on map' button on mobile list items
- Default the first search to a smaller radius to avoid the slow 15-mile query, with a 'widen search' link
- Add a one-line score explainer under the results header

Files: `index.html`, `app.js`, `style.css`

---

## 3. Access chips on each result, with a keyboard-operable, contrast-safe list

**Impact:** medium · **Effort:** m

Photographers need to know who manages the land and how far they must walk before committing, and the current list tags fail contrast and may not work by keyboard. A fixed chip set, plus text labels, fixes both trust and accessibility.

**Sketch**

```
+------------------------------------------------+
| ▸ Miller Pond                         Score 82 |
|   [Land: State WMA] [Walk 0.2 mi] [Shore ok]   |
|   [Permit: check] [Parking: nearby]            |
|------------------------------------------------|
| ▸ Cold Spring Run                     Score 76 |
|   [Land: USFS] [Walk 0.6 mi] [Stream]          |
|   [Permit: none known] [Seasonal: check]       |
|------------------------------------------------|
| Filters: [Free] [Short walk] [Pond] [Spring]   |
| Always confirm rules with the land manager.    |
+------------------------------------------------+
```

**Changes**

- Render each spot row as a real <button> (or an <li> containing a button) that handles Enter and Space, selects the spot and focuses the map popup
- Add chips for land manager, walk-in distance, water type and 'check permit/seasonal closures', filled from available land data and marked 'check' when unknown
- Darken tag text colours to at least 4.5:1 on the chip background, or use dark text with a coloured left border, and add text or icon prefixes so colour is not the only signal
- Add filters for short walk and water type
- Add a text-labelled legend with patterns or icons for land, water and hot spots, and make the list the primary accessible alternative to the map
- Add an access disclaimer to the footer and to each spot popup

Files: `index.html`, `app.js`, `style.css`

---

## 4. Fix the broken font link and add share/SEO metadata

**Impact:** medium · **Effort:** s

A 404 on the Google Fonts URL and missing metadata hurt first paint, search snippets and link previews. These are small fixes that make shared links look credible to photography communities.

**Sketch**

```
<head>
  <title>Quiet Water Finder – insect photo spots</title>
  <meta name="description" content="Find public land by
    ponds, streams and springs, ranked for aquatic
    insect macro photography.">
  <link rel="canonical" href="…/quiet-water-finder/">
  <meta property="og:title" …>
  <meta property="og:description" …>
  <meta property="og:image" content="og.png">
  <meta name="theme-color" content="#2677b8">
  <link rel="manifest" href="manifest.json">
  <link rel="preconnect"
    href="https://fonts.gstatic.com" crossorigin>
```

**Changes**

- Find the exact broken fonts.googleapis.com URL in the source and correct it, or replace it with system fonts or a self-hosted subset with font-display: swap
- Add a meta description, canonical link, Open Graph and Twitter tags, plus a 1200x630 preview image showing the map and a ranked result
- Add theme-color and a minimal manifest.json with icons so the site can be added to a home screen
- Pin Leaflet CSS and JS versions with SRI hashes and a crossorigin attribute, and add preconnect hints for the CDNs
- Show a small inline error if the map tiles or Leaflet fail to load

Files: `index.html`, `manifest.json`, `og.png`, `style.css`
