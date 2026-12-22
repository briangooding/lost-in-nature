# Proposed changes — Quiet Water Finder

## 1. One-tap example searches and auto-run first result

**Impact:** high · **Effort:** s

The empty sidebar shows a long explainer and nothing else, so new visitors may leave before seeing value. Example regions get them to a ranked list in one tap.

**Sketch**

```
+----------------------------------------------+
| Quiet Water Finder                           |
| [ Search a town, park or ZIP ] [Near me]     |
| Try an example:                              |
| (Hudson Valley NY) (Driftless WI) (Ocala FL) |
| (Willamette OR)                              |
|                                              |
| ▸ How scores work (collapsed)                |
|----------------------------------------------|
| Map shows pins after first tap               |
+----------------------------------------------+
```

**Changes**

- Add example-place chips under the search box that fill the input and run the search
- Collapse the 'How it works' text into a <details> element, closed by default
- Optionally run a default example on first visit (when no URL state), with a dismissible 'Showing example: Hudson Valley' note
- Add a short one-line value statement above the search box

Files: `index.html`, `app.js`, `style.css`

---

## 2. Explain the score and enrich spot cards with photographer info

**Impact:** high · **Effort:** m

The score rewards 'unvisited' rather than insect quality, which is opaque and may mislead. Showing score components plus distance, walk time, area, and taxa already seen lets photographers judge a spot.

**Sketch**

```
+--------------------------------------------+
| Unnamed pond near Cole Rd           Score 78|
| 4.2 mi away · 0.3 mi walk from parking     |
| 12 ac · BLM · Open access                  |
|--------------------------------------------|
| Why this score        [?]                  |
| Still water        ████████░░  +30         |
| Away from road     ██████░░░░  +20         |
| Few records        █████░░░░░  +15         |
| Insects seen: 6 odonates, 2 mayflies       |
| Best season: Jun–Aug                       |
| [iNaturalist records] [Directions] [Save]  |
+--------------------------------------------+
```

**Changes**

- Rename 'Hidden score' to 'Quiet-water score' and add a tooltip/popover explaining each component
- Render a small bar breakdown per factor in the detail view
- Compute and show straight-line distance from the search point and walk distance from the nearest parking point
- Show acreage and the taxa already seen, pulled from the existing iNaturalist query (counts of Odonata/Ephemeroptera)
- Show best season from observation months histogram
- Add a 'Prefer sites with insect records' toggle that flips the obscurity weighting

Files: `app.js`, `style.css`, `index.html`

---

## 3. Add visible access, data-accuracy and safety notices

**Impact:** high · **Effort:** s

The tool directs people to remote federal land based on datasets with known errors, and the 'Open access only' filter implies certainty it can't give. A clear caveat protects users and builds trust.

**Sketch**

```
+--------------------------------------------+
| Spot detail                                |
| ⚠ Verify access before you go              |
|  Land data may be outdated: check for      |
|  closures, private inholdings and fences.  |
|  [Open managing agency page] [Report issue]|
|--------------------------------------------|
| Filters                                    |
| [x] Open access only (per source data)     |
|                                            |
| Footer: Data sources · Limits · Safety     |
+--------------------------------------------+
```

**Changes**

- Add a compact warning block in every spot detail with a link to the managing agency, when the data provides one
- Relabel the filter 'Open access only (per source data)' with a tooltip explaining limits
- Add a one-time dismissible first-use notice covering data accuracy, seasonal closures and remote-area safety
- Add a footer 'Data & limits' section listing sources and their update dates
- Add a 'Report an issue' link to a prefilled GitHub issue

Files: `index.html`, `app.js`, `style.css`

---

## 4. URL-encoded searches and locally saved spots

**Impact:** medium · **Effort:** m

Photographers plan at home and visit later with poor signal, but results vanish on reload. URL state and localStorage need no backend and make findings shareable.

**Sketch**

```
+--------------------------------------------+
| Results (14)    [Copy link] [Saved (3)]    |
|--------------------------------------------|
| ☆ Cole Rd pond                        78   |
| ★ Spring Run seep                     74   |
| ☆ Beaver flat                         71   |
|--------------------------------------------|
| URL: ...#q=42.1,-73.9&r=10&f=open&s=abc123 |
|                                            |
| Saved: [Export GPX] [Export list]          |
+--------------------------------------------+
```

**Changes**

- Write search center, radius, filters and selected spot id to the URL hash and restore on load
- Add a 'Copy link' button
- Add a star toggle on cards that stores spot id, name, coords and score in localStorage
- Add a 'Saved' view that works without re-querying
- Add GPX/CSV export of saved spots for offline GPS apps

Files: `app.js`, `index.html`, `style.css`

---

## 5. Fix broken links and add share/SEO metadata

**Impact:** medium · **Effort:** s

Template-string URLs are rendered literally and return 404s, and a missing Google Fonts reference breaks a resource. There is also no description or preview card for shared links.

**Sketch**

```
<head>
 <title>Quiet Water Finder</title>
 <meta name="description" content="Find public
   land beside ponds and streams, ranked for
   photographing dragonflies and other aquatic
   insects.">
 <link rel="canonical" href="https://briangooding
   .github.io/quiet-water-finder/">
 <meta property="og:title" ...>
 <meta property="og:description" ...>
 <meta property="og:image" content="og.png">
 <meta name="theme-color" content="#0e2a33">
 <link rel="manifest" href="manifest.json">
</head>
```

**Changes**

- Find where the `${esc(o.url)}` and iNaturalist `${s.lat...}` strings are emitted as plain strings and switch them to real template literals or correctly built hrefs
- Fix the Google Fonts <link> to a full css2?family=... URL, or self-host the fonts
- Add meta description, canonical, Open Graph and Twitter tags, plus a 1200x630 og.png
- Add theme-color and a minimal manifest.json with icons
- Run a link check after the fix

Files: `index.html`, `app.js`, `manifest.json`, `og.png`
