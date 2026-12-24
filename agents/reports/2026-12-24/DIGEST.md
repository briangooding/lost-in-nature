# Site agents digest — 2026-12-24

The scanner reported 31 UX findings across the four sites, and the designer added 16 proposals. The biggest issues are the missing foraging safety warning on Lost in Nature, the 7.5s first response on briangooding.com, and blank or generic share-card titles on Another Backpack. Several scanner findings admit the data was too thin to name the broken URLs or the unlabeled field, so those are reporting gaps rather than confirmed faults. The competitor analyst found a niche that looks open for aquatic-insect photography ranking and for a photographer-composer licensing portfolio. However, the analyst did not check most peer sites directly, and did not re-check Another Backpack's tracked URLs.

## Do these first
- **First-launch safety and land-access banner with a persistent Safety link** _(lost-in-nature, high)_ — The app suggests eating wild plants and fungi, but the first screen has no warning that misidentification can be fatal, that water needs treating, or that land 
  - The app recommends eating wild plants and fungi with no visible safety or land-access warning, which is a liability and trust risk, and competitors already gate on this.
- **Cut the 7.5s first response before the reel goes live** _(briangooding-com, high)_ — A slow time to first byte is an origin or caching problem, and it will make the preview reel feel broken for visitors on first load. Fixing it matters more than
  - A 7.5s first response is probably a server or origin problem and will undermine any licensing page or reel you add.
- **Fix og:title and twitter:title on the homepage** _(another-backpack, high)_ — The homepage shares as the bare word "galleries" on Open Graph and as a blank headline on Twitter/X, so every shared link looks broken. This is the manager's fi
  - The homepage og:title is just "galleries" and twitter:title is an invisible character, which is a quick fix that improves every share.

## New (47)
- **The broken URL cannot be named from the supplied HTML, and the GBIF theory is unconfirmed** _(lost-in-nature, high)_ — The excerpt contains no GBIF link and no external hyperlink at all. Every href/src in it is a relative local path: manifest.webmanifest, icons/icon.svg, icons/i
- **No unlabeled field is visible in the excerpt; the 'input-no-label' hit is probably in truncated or generated markup** _(lost-in-nature, medium)_ — Every visible control has a name. searchInput and filterInput have aria-label, radiusSelect has a label plus aria-label, and sortSelect has aria-label. The lege
- **No visible safety or accuracy warning for a tool that recommends eating wild plants and fungi** _(lost-in-nature, high)_ — Nothing in the first screen warns that fungi, plants and insects can be fatal if misidentified. It also doesn't say that water must be treated, or that land-acc
- **The scan flow has too many competing controls and the first step is unclear** _(lost-in-nature, medium)_ — Find, My location, Radius, 'Choose what to find', Scan area (disabled) and a long instruction string sit in one row. 'Choose what to find' overlaps with the tab
- **The offline promise is buried; the best conversion step happens after a scan** _(lost-in-nature, medium)_ — Users with no signal need to prepare before they leave. The 'Save for offline' button appears only after an area is scanned, and the Offline tab is last. Add a 
- **The tab and unit controls lack state and keyboard semantics** _(lost-in-nature, low)_ — The role=tablist nav has no aria-label, and the tabs have no aria-controls or arrow-key handling. The mi/km buttons expose no pressed state (aria-pressed). The 
- **Public/private land badges imply legal certainty without sources or caveats** _(lost-in-nature, medium)_ — Foragers need to know if collecting is allowed. Public land often still prohibits harvest, for example in national parks. Label the badge as 'access' rather tha
- **Broken-link URLs and status codes can't be listed from the supplied data** _(quiet-water-finder, high)_ — The checker flagged broken-links, but the excerpt has no URLs or status codes, and the page is cut off before the footer and JS. I won't invent three URLs. Pull
- **Colored list tags fail WCAG AA contrast in light mode** _(quiet-water-finder, high)_ — Tags are 0.7rem text colored with --water (#2677b8), --land (#6c8b36) and --hot (#b8661a) on the --chip background (#e5ece6). Estimated contrast is about 3.1–3.
- **Ranked list rows may not be operable by keyboard** _(quiet-water-finder, high)_ — .spot is styled with cursor:pointer and a :focus-visible rule, but the excerpt shows no button or link inside it. Confirm each row has tabindex=0, a button role
- **Map features likely unreachable by keyboard and encoded by color alone** _(quiet-water-finder, medium)_ — Leaflet markers are focusable by default, but SVG polygons and polylines for land and water are not, and the legend separates land, water and hot spots only by 
- **On phones the search sits below a 52vh map** _(quiet-water-finder, medium)_ — The map is ordered first and the sidebar, with search, Near me and filters, comes after it, so the main action starts below the fold. Selecting a list item give
- **First visit needs typing or location permission before showing value** _(quiet-water-finder, medium)_ — The intro is text-heavy, and no results appear until the user searches. Add example regions (one-click presets), a sample result or screenshot, and a short expl
- **The 'hidden score' ranks quietness, not insect-photography quality, and access claims are unqualified** _(quiet-water-finder, medium)_ — The score rewards unnamed water, distance from parking, and few iNaturalist records. That conflicts with the promise of aquatic insect habitat, and it may send 
- **Render-blocking third-party CSS and no integrity or error fallback** _(quiet-water-finder, low)_ — Google Fonts and Leaflet CSS load from CDNs as render-blocking stylesheets, with no SRI on Leaflet and no crossorigin preconnect to fonts.gstatic.com. The 15-mi
- **The 5 broken assets can't be named from this data; fix the reporting, not just the assets** _(briangooding-com, high)_ — The excerpt stops inside the inline CSS and contains no failing URLs. The only asset URLs in view are the og:image (/wp-content/uploads/autumn-and-winter-autumn
- **A 7.5s first response is almost certainly an origin or server problem, not scripts or media** _(briangooding-com, high)_ — Time to first byte is measured before any third-party script or large image is requested, so those cannot cause it. On a WordPress site that points to an uncach
- **Third-party script count (5 vs 6) needs one fixed definition** _(briangooding-com, medium)_ — The visible head contains no third-party script tags. It has only a dns-prefetch to fonts.googleapis.com and a preconnect to fonts.gstatic.com, which are resour
- **Google Fonts adds a blocking third-party hop and a privacy question** _(briangooding-com, medium)_ — The head already reserves two connections (dns-prefetch and preconnect) for Google's font hosts. Self-hosting the font files as WOFF2 with font-display: swap re
- **Front-end pages carry WordPress admin and editor CSS** _(briangooding-com, low)_ — The inline wp-block-library and global-styles blocks include admin colour variables, body.admin-color-* rules, gradient presets and a screen-reader block that t
- **Verify there is an obvious licensing and commissioning route for film and documentary buyers** _(briangooding-com, high)_ — The structured data and meta describe the offer, but nothing in the visible markup shows a contact, licensing or sync-enquiry path, and the sameAs list is all s
- **Structured data and social preview are thin for a creative portfolio** _(briangooding-com, low)_ — The JSON-LD has only Person and WebSite. Add a contactPoint or email, a MusicGroup or composer identity, and ImageGallery or MusicRecording entries for key work
- **Theme preference ignores the system setting and may flash on load** _(briangooding-com, low)_ — The inline script applies light mode only if localStorage holds 'light'. First-time visitors don't get prefers-color-scheme, which is a problem on mobile and in
- **Homepage og:title is the bare word "galleries"** _(another-backpack, high)_ — Verified in the head: og:title is "galleries". It looks like the page template or page-title slug, not a brand or value statement. It also doesn't match the <ti
- **twitter:title contains only an invisible zero-width character** _(another-backpack, high)_ — The twitter:title content is a zero-width space ("​"), so it is effectively empty. Twitter/X cards will show a blank or fallback headline above a large image. T

## Resolved (33)
- ✅ 1 broken link(s)/resource(s) (lost-in-nature)
- ✅ No visible foraging safety or accuracy disclaimer on first screen (lost-in-nature)
- ✅ Search area controls are cluttered, and the order of steps is confusing (lost-in-nature)
- ✅ Offline capability is hidden in a tab and a button, though it is the core promise (lost-in-nature)
- ✅ Public/private land badges lack explanation, source and a legality caveat (lost-in-nature)
- ✅ Category labels and filters are inconsistent across the legend, tabs and filters (lost-in-nature)
- ✅ Results controls have unclear labels and appear only after scanning (lost-in-nature)
- ✅ The coordinate rows add visual noise and use jargon (lost-in-nature)
- ✅ Empty state doesn't get users to a first result quickly (quiet-water-finder)
- ✅ 'Hidden score' ranks by obscurity, not by insect-photography quality (quiet-water-finder)
- ✅ No visible caveats on access legality, data accuracy or safety (quiet-water-finder)
- ✅ Phone layout stacks a dense control panel under a 52vh map, with no way to move between them (quiet-water-finder)
- ✅ Two parallel search methods and an unclear radius flow (quiet-water-finder)
- ✅ Spot cards lack the details a photographer needs to decide (quiet-water-finder)
- ✅ No way to save, share or return to findings (quiet-water-finder)
- ✅ Meaning carried by color and the map; chip and tag contrast unverified (quiet-water-finder)
- ✅ Slow first response (7524 ms) (briangooding-com)
- ✅ No clear licensing or commissioning route for film/documentary makers (briangooding-com)
- ✅ Three audiences compete with no segmented entry points (briangooding-com)
- ✅ No evident quick-listen reel or credited work as proof (briangooding-com)
- ✅ Weak identity and credibility signals (briangooding-com)
- ✅ No path to buy, license or enquire about photography (briangooding-com)
- ✅ Image-and-sound pairings risk being heavy and awkward on mobile (briangooding-com)
- ✅ Light/dark theme toggle is hidden logic with no visible control or sensible default (briangooding-com)
- ✅ Share preview is one generic image with a duplicated title/description and no alt context (briangooding-com)
- ✅ Social share metadata is broken or meaningless on the homepage (another-backpack)
- ✅ Homepage excerpt gives no explanation that this is a finished 2007–2015 archive (another-backpack)
- ✅ Navigation is only a country/continent taxonomy with no editorial entry points (another-backpack)
- ✅ No visible link or context for visitors coming from briangooding.com (another-backpack)
- ✅ No subscribe, follow or next-step prompts (another-backpack)
- ✅ No author identity, copyright or usage terms in the visible shell (another-backpack)
- ✅ Nested country menu risks being hard to use on mobile (another-backpack)
- ✅ Dark default may not suit photo review and the theme preference is a hidden icon-only control (another-backpack)

## Stuck — surfaced 3+ runs
- **No theme-color meta tag** _(briangooding-com, low, seen 6 runs)_
- **No web app manifest linked** _(briangooding-com, low, seen 6 runs)_ — Not installable to a home screen.
- **6 third-party scripts** _(briangooding-com, low, seen 6 runs)_ — Each is a speed, privacy and offline risk.
- **5 broken link(s)/resource(s)** _(briangooding-com, high, seen 6 runs)_ — https://fonts.gstatic.com/ → 404

## Needs your decision
The 'resolved' list looks like last run's findings under different wording, and many of them reappear as new items (safety disclaimer, slow first response, share metadata, licensing path). I can't tell whether they were fixed or just re-keyed, so please say whether anything was actually changed on the sites. The recurring list also has duplicate briangooding entries to be cleaned up. Decide whether the photo-quality score for Quiet Water Finder is the direction you want, since it changes what the site ranks.

## Peers of lost-in-nature
- [Mushroom Tracker: ID & Map (already tracked, re-checked)](https://apps.apple.com/us/app/mushroom-tracker-id-map/id6748661615) — Private, offline-first iPhone/Android mushroom map with AI ID, a month-by-month season calendar, a find journal and US public-land boundaries.
- [Forage (foragemap.com) (already tracked, re-checked)](https://foragemap.com/) — Progressive Web App with a community map of wild food, fungi and water, with optional offline city packs.
- [Foraging ID: Plant & Mushroom](https://apps.apple.com/us/app/foraging-id-plant-mushroom/id6746189090) — iOS app with an offline season guide for 14 regions (51 species), a mushroom fruiting forecast and a private spots map.
- [MY FORAGE: Foraging Journal](https://play.google.com/store/apps/details?id=com.myforage.app&hl=en_US) — Android offline foraging journal and spot map. Entries sync when the user is back online, and sensitive spots are blurred.
- [ForageGuide: Wild Foraging](https://play.google.com/store/apps/details?id=com.shaonx.forage_guide&hl=en_US) — Free Android/Flutter app combining a nearby-species finder (via iNaturalist), a season calendar, edibility labels and a field journal.

## Peers of quiet-water-finder
- [ShotSpot – Location Scouting](https://apps.apple.com/us/app/shotspot-location-scouting/id6761196985) — iOS app for pinning photo spots. It overlays US land ownership (BLM, National Forest, private) and shows what activities are allowed on that land.
- [ScoutASpot](https://scoutaspot.com/) — Community map of photoshoot locations. Each listing carries notes on light, access, parking, permits, fees and pets.
- [LensScape](https://www.lensscapeapp.com/features) — Photo-spot scouting app and web map with 261K+ spots. It adds golden and blue hour timing, aurora overlays, saved lists and a visit log.
- [Paddling.com Locations Map](https://paddling.com/paddle/locations) — Map of paddling launch points. Listings carry amenity tags such as free parking, permit required and bathrooms.
- [OpenBirding (eBird hotspots)](https://openbirding.org/) — Open-source map of eBird birding hotspots on an OpenStreetMap base map. It has offline hotspot packs and ranked lists of hotspots by species.

## Peers of briangooding-com
- [The Blue Mask (Simon Wilkinson)](https://www.thebluemask.com/music/documentary/) — A composer's site selling atmospheric, ambient and cinematic piano music to license for documentaries and films. It has a dedicated documentary page and royalty-free volumes.
- [Alberto Puviani](https://www.albertopuviani.art/) — A cinematic composer's site offering direct sync licensing for film, documentary, TV, advertising and trailers.
- [Music For Your Film (Tim Williams)](https://www.musicforyourfilm.net/) — A single-composer catalogue of 54 cinematic, emotional, folk and ambient tracks with instant licensing at a low price.
- [AudioNetwork](https://blog.audionetwork.com/the-edit/knowledge-base/music-for-documentary-filmmakers/) — A production music library for broadcast and documentary. Its search works by mood, instrumentation or scene, and it offers free music research.
- [TuneReel](https://tunereel.com/) — A royalty-free film music library where you filter by mood, tempo or sonic vibe and license a single track or a membership.

## Peers of another-backpack
- [Roving Light TravelPhotoBlog (Swee Ong)](http://blog.roving-light.com/2008/) — A dated travel photo blog with year and month archives. Its header menu links to home, gallery, portfolio, stock, articles and blog.
- [Kapitol Photography – Travel archive](https://kapitolphotography.com/category/daily-life/travel/) — A travel category inside a photographer's main site. It mixes photo essays and journal-style reflections, with a month-by-month archive running from 2006 to 2016.
- [TGH Photography and Travel Portal/Blog](https://blog.photojournalist-tgh.tv/uncategorized/updates-and-changes-to-my-photography-sites) — A photographer explains why he split a 10+ year travel and photography blog (since 2006) from a new portfolio site, and how the two now relate.
- [Embrace Life Photography – Old Blog For Archives Only](https://www.embracelifephoto.com/blog/other/for-archives-only/) — A retired blog with a plain notice that it is no longer updated and a link to the current portfolio site. It is a wedding and portrait business, not travel, but it is a clear example of 'archive only' framing.
- [Ephemerratic – Travel Photo Essays](http://ephemerratic.com/travel-photo-essays) — A photographer's travel photo-essay archive page. It opens with a statement about shooting only in color and why.

_Full detail: `agents/reports/2026-12-24/`_