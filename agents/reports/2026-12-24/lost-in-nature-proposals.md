# Proposed changes — Lost in Nature

## 1. First-launch safety and land-access banner with a persistent Safety link

**Impact:** high · **Effort:** s

The app suggests eating wild plants and fungi, but the first screen has no warning that misidentification can be fatal, that water needs treating, or that land data can be wrong. A short acknowledgement stored locally covers the highest-risk gap and works with no signal.

**Sketch**

```
+--------------------------------------------------+
| Lost in Nature        [Safety] [mi|km] [theme]   |
+--------------------------------------------------+
| Before you eat or harvest anything               |
|                                                  |
| 1. Never eat wild plants, fungi or insects based |
|    on this app alone. Misidentification can kill.|
| 2. Treat all water: boil, filter or purify.      |
| 3. Land badges show access, not permission.      |
|    Check local rules and get owner consent.      |
|                                                  |
| [x] I understand this is a reference aid only    |
|                                                  |
|            [ Continue to map ]                   |
+--------------------------------------------------+
| (after ack: slim 1-line strip stays under topbar)|
| ! Verify ID - Treat water - Check land rules  [i]|
```

**Changes**

- Add a modal dialog (role=dialog, aria-modal, focus trapped) on first load with three plain-language rules: verify ID with an expert, treat water, check land rules.
- Disable 'Continue' until the checkbox is ticked. Store the acknowledgement in localStorage as safetyAck=<version>/<date>, and re-show it when the copy version changes.
- Add a 'Safety' button to the topbar that reopens the same content, so it is always one tap away.
- After acknowledgement, show a one-line dismissible strip above the map on each session: 'Verify ID - Treat water - Check land rules'.
- Add a footer line to species detail views: 'Reference aid, not an ID tool. Confirm with an expert before eating.'
- Cache the banner markup and copy in the service worker precache so it appears offline.

Files: `index.html`, `css/styles.css`, `js/app.js`, `sw.js`

---

## 2. Guided 3-step scan (Place, Choose, Scan) with a 'Save for offline' step

**Impact:** high · **Effort:** m

Find, My location, Radius, 'Choose what to find' and a disabled Scan button compete in one row, and the first step is unclear. Offline saving appears only after a scan and the Offline tab comes last, so users with no signal rarely prepare. A stepper fixes both with one flow.

**Sketch**

```
+--------------------------------------------------+
| Step 1 of 3 - Place                  o--o--o     |
| Where are you heading?                           |
| [ Search place or coordinates      ] [Go]        |
| [ Use my location ]   Radius [ 5 km v ]          |
+--------------------------------------------------+
| Step 2 of 3 - What to find                       |
| [Plants] [Fungi] [Insects] [Herbs] [Water]       |
|            [ Back ]  [ Next ]                    |
+--------------------------------------------------+
| Step 3 of 3 - Scan                               |
| Boulder, CO - 5 km - Plants, Water               |
|             [ Scan this area ]                   |
+--------------------------------------------------+
| Heading out of signal?                           |
| [ Save this area for offline ~12 MB ]            |
| Status: Not saved                                |
```

**Changes**

- Replace the single control row with a stepper that shows one step at a time. Step 1 holds search, My location and radius. Step 2 holds type chips and replaces the overlapping 'Choose what to find' control. Step 3 shows a summary and a single primary 'Scan this area' button.
- Enable Next and Scan only when the step is valid. Show the reason in plain text rather than a disabled button with a long instruction string.
- After a successful scan, show a result card with a prominent 'Save this area for offline' button, an estimated size, and an 'Offline-ready' badge with a date once it completes.
- On first load, once the safety acknowledgement is done, show a one-time prompt: 'Going out of signal? Save your area now.' It links to step 1 and the Offline tab. Store its dismissal locally.
- Show offline status in the topbar (online / offline / saved area) using an aria-live region.
- Add aria-pressed to type chips and an aria-label to the step nav. Make the existing tabs and legend secondary and collapsed by default during the scan flow.

Files: `index.html`, `css/styles.css`, `js/app.js`, `js/offline.js`, `sw.js`

---

## 3. Relabel land badges as 'Access' with caveats and a data source

**Impact:** medium · **Effort:** s

A 'public' badge can read as 'you may forage here', but many public lands, such as national parks, ban harvesting. Honest wording and a source line reduce legal and safety risk and fit directly into the safety banner work.

**Sketch**

```
+--------------------------------------------------+
| Wild garlic                       Plant          |
| Access: [Public land]  [Harvest rules: check]    |
| Source: OpenStreetMap - updated 2024-05-02       |
|                                                  |
| ! Public does not mean harvesting is allowed.    |
|   Parks and reserves often prohibit it.          |
|   Confirm with the land manager.                 |
|                                                  |
| Legend: [Public access] [Private access]         |
|         [Unknown]   (i) What do these mean?      |
```

**Changes**

- Rename badges to 'Public access', 'Private access' and 'Unknown access'. Remove any wording that implies foraging is permitted.
- Add a fixed secondary chip, 'Harvest rules: check', on every public badge.
- Add a short info popover from the legend and from each badge. It explains that the badge shows land ownership or access only, may be out of date, and that harvest rules vary.
- Show the data source and last-updated date on each place or species card. Take the values from the data actually used, and show 'unknown' if none is available.
- Default unknown land to a neutral 'Unknown access' badge and never to public.

Files: `index.html`, `css/styles.css`, `js/app.js`, `js/land.js`
