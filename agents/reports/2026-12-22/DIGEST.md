# Site agents digest — 2026-12-22

The scanner found technical issues on all four sites. The main ones are broken links or resources on three sites (1 on Lost in Nature, 3 on Quiet Water Finder, 5 on briangooding.com) and a 7.5s first response on briangooding.com. Its UX review raised many high-severity items, mostly missing safety and access caveats, unclear first-run flows, and no licensing route on briangooding.com. The designer turned these into 25 proposals, which is more than anyone can act on at once. The competitor analyst covered only Lost in Nature and Another Backpack and returned nothing for Quiet Water Finder or briangooding.com. Nothing was resolved this run, and briangooding.com's broken links, theme-color, manifest and script issues have now appeared in 3 runs.

## Do these first
- **Fix broken fonts/icons and cut the 7.5s first response** _(briangooding-com, high)_ — Google Fonts, the favicon and the apple-touch-icon all 404, and the HTML takes 7.5s to arrive. Visitors who license music will leave before a slow, partly broke
  - Five broken assets and a 7.5s first response have persisted for 3 runs and hurt every visitor before any design work matters.
- **Add a dismissible safety banner and a land-access explainer** _(lost-in-nature, high)_ — The app tells people what to eat, drink and use as medicine, but shows no warning on the first screen. Land badges also need a source and a legality caveat, sin
  - A foraging site with no visible safety or accuracy disclaimer and unexplained public/private land badges is a real risk to users and to you.
- **Add visible access, data-accuracy and safety notices** _(quiet-water-finder, high)_ — The tool directs people to remote federal land based on datasets with known errors, and the 'Open access only' filter implies certainty it can't give. A clear c
  - It shows spots with no caveats on access legality, data accuracy or safety, and this is a quick, low-effort fix.

## New (71)
- **Incomplete Open Graph tags** _(lost-in-nature, low)_ — Shared links will have no preview card.
- **No canonical link** _(lost-in-nature, low)_
- **1 form field(s) with no label** _(lost-in-nature, medium)_ — Add <label for> or aria-label.
- **1 broken link(s)/resource(s)** _(lost-in-nature, high)_ — https://www.gbif.org/ → 403
- **No visible foraging safety or accuracy disclaimer on first screen** _(lost-in-nature, high)_ — The app tells people what to eat, drink and use as medicine, yet the first page shows no warning. Nothing says results are sightings-based, may be misidentified
- **Search area controls are cluttered, and the order of steps is confusing** _(lost-in-nature, high)_ — The scan row puts a radius select, 'Choose what to find', a long hint sentence and a disabled 'Scan area' button on one line. A new user cannot tell what comes 
- **Offline capability is hidden in a tab and a button, though it is the core promise** _(lost-in-nature, high)_ — The audience often has no signal, but the page does not say 'save before you go' or explain the install/PWA step. The 'Save for offline' button only appears aft
- **Header, locator, map and panel stack leaves little room for results on a phone** _(lost-in-nature, high)_ — The topbar, unit toggle, theme toggle, search form (input, Find, My location), scan row, coordinate rows and floating legend all compete with the map before any
- **Public/private land badges lack explanation, source and a legality caveat** _(lost-in-nature, medium)_ — 'Public', 'Restricted' and 'Unmapped (assume private)' are useful, but the page does not say where the data comes from, how current it is, or that public land d
- **Category labels and filters are inconsistent across the legend, tabs and filters** _(lost-in-nature, medium)_ — The legend says 'Medicinal plants & fungi' and 'Drinking water'. The tabs say 'Medicinal' and 'Water'. Medicinal comes last in the tabs but fourth in the legend
- **Results controls have unclear labels and appear only after scanning** _(lost-in-nature, medium)_ — The sort options 'Best bet' and 'Most sightings' do not say what they mean, and 'Lower-risk only' does not say what risk it refers to (toxic lookalikes? rarity?
- **The coordinate rows add visual noise and use jargon** _(lost-in-nature, low)_ — The decimal and DMS coordinates, the accuracy figure and the Copy and Share buttons are all shown inline above the map. They suit survivalists, but for most use
- **Missing meta description** _(quiet-water-finder, medium)_ — Search results and link previews will show arbitrary text.
- **Incomplete Open Graph tags** _(quiet-water-finder, low)_ — Shared links will have no preview card.
- **No theme-color meta tag** _(quiet-water-finder, low)_
- **No canonical link** _(quiet-water-finder, low)_
- **No web app manifest linked** _(quiet-water-finder, low)_ — Not installable to a home screen.
- **3 broken link(s)/resource(s)** _(quiet-water-finder, high)_ — https://briangooding.github.io/quiet-water-finder/$%7Besc(o.url)%7D → 404
- **Empty state doesn't get users to a first result quickly** _(quiet-water-finder, high)_ — The sidebar opens with a long 'How it works' data-source explanation and nothing is shown until the user searches. There are no example places, no auto-run for 
- **'Hidden score' ranks by obscurity, not by insect-photography quality** _(quiet-water-finder, high)_ — The score rewards unnamed water, distance from parking and few iNaturalist records. These measure 'unvisited', not 'good for dragonflies, damselflies or mayflie
- **No visible caveats on access legality, data accuracy or safety** _(quiet-water-finder, high)_ — The tool sends people to remote land based on federal datasets that often have wrong access flags, seasonal closures, private inholdings and unmapped fences. 'O
- **Phone layout stacks a dense control panel under a 52vh map, with no way to move between them** _(quiet-water-finder, medium)_ — The map takes 52vh and the sidebar sits below it. After a search the user must scroll past the header, filters and intro to reach results. Tapping a map pin giv
- **Two parallel search methods and an unclear radius flow** _(quiet-water-finder, medium)_ — The user picks between typed place, 'Near me', and 'click map then Search map center'. The last one is buried in a small meta line with an inline button. Changi
- **Spot cards lack the details a photographer needs to decide** _(quiet-water-finder, medium)_ — Cards show a score and tags but not distance from the search point, walking distance from parking, acreage, the species or taxa already seen, or best season. Sh
- **No way to save, share or return to findings** _(quiet-water-finder, medium)_ — Results vanish on reload and there are no shareable URLs for a search or a selected spot. Field planning usually happens at home and the visit happens later, of

## Resolved (0)

## Stuck — surfaced 3+ runs
- **No theme-color meta tag** _(briangooding-com, low, seen 3 runs)_
- **No web app manifest linked** _(briangooding-com, low, seen 3 runs)_ — Not installable to a home screen.
- **6 third-party scripts** _(briangooding-com, low, seen 3 runs)_ — Each is a speed, privacy and offline risk.
- **5 broken link(s)/resource(s)** _(briangooding-com, high, seen 3 runs)_ — https://fonts.gstatic.com/ → 404

## Needs your decision
Decision for you: the designer produced about 25 proposals across four sites. Please pick one site as this month's priority (I suggest briangooding.com, since it is the front door and has the persistent faults), and the agents will concentrate there. The scanner's recurring-issues list also contains duplicate entries and an inconsistent script count; I've asked for cleaner reporting.

## Peers of lost-in-nature
- [iNaturalist](https://www.inaturalist.org) — <cite index='15-3,15-4'>A large citizen-science app that identifies plants and animals around you, and turns shared observations into research-quality data.</cite>
- [Falling Fruit](https://www.fallingfruit.org) — <cite index='21-1'>A nonprofit that maps the world's edible plants and promotes urban foraging.</cite> <cite index='20-5'>Its map holds millions of locations, covering thousands of edible types.</cite>
- [Forage (foragemap.com)](https://foragemap.com/) — <cite index='38-1,38-2'>A map and field guide for foragers, built as a Progressive Web App with optional offline city packs.</cite>
- [Mushroom Tracker: ID & Map](https://apps.apple.com/us/app/mushroom-tracker-id-map/id6748661615) — <cite index='32-5,32-6'>A private foraging map that keeps working without signal, with downloadable map regions and public-land boundaries for US regions.</cite>
- [Forage For All](https://github.com/techempower-org/forageforall) — <cite index='33-1'>A free, open-source map of fruit trees and edible plants growing on public land.</cite>

## Peers of another-backpack
- [Thomas Fitzgerald Photography – The PhotoJournal](https://www.thomasfitzgerald.photography/photoblog) — A mostly gear-free photo blog of long-form photo essays and photo stories from Ireland, the UK and further afield.
- [Kathmandu & Beyond – Photo Essays](https://www.kathmanduandbeyond.com/travel-photo-essays/) — A travel site with a dedicated photo-essay section of themed series, such as Lenin statues in the former USSR and abandoned vehicles.
- [Pics of Asia (Photography Blog)](https://www.picsofasia.com/photography-blog) — A blog by a Vietnam-based photographer. It mixes tutorials, tour reports and travel diaries and funnels readers to paid small-group photo tours.
- [The Wandering Folio](https://thewanderingfolio.substack.com/p/welcome-to-the-wandering-folio) — A Substack photo-folio of slow travel, with photographs and field notes kept in several parts.
- [Fabien Astre](https://fabienastre.com/travel-blog/) — A travel photographer's site combining photo stories, cultural encounters, photo tips and fine-art prints.

_Full detail: `agents/reports/2026-12-22/`_