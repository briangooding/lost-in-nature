# Proposed changes — Brian Gooding

## 1. Fix broken fonts/icons and cut the 7.5s first response

**Impact:** high · **Effort:** m

Google Fonts, the favicon and the apple-touch-icon all 404, and the HTML takes 7.5s to arrive. Visitors who license music will leave before a slow, partly broken page loads.

**Sketch**

```
BEFORE                    AFTER
+----------------+        +----------------+
| (blank 7.5s)   |        | [fav] Brian G. |
| fallback font  |        | self-hosted    |
| no favicon     |        | font, cached   |
| 5x 404 requests|        | 0x 404 requests|
+----------------+        +----------------+

TTFB target: <800 ms (static cache)
Third-party scripts: 6 -> 2
Fonts: /assets/fonts/*.woff2
Icons: favicon.svg, apple-touch-icon.png
```

**Changes**

- Replace the fonts.googleapis.com/gstatic preconnect and link tags with self-hosted woff2 files using font-display: swap
- Re-upload favicon.svg and apple-touch-icon.png to /assets/icons/ or fix the ?v=5 paths in the theme header
- Turn on full-page caching (static HTML cache plugin or CDN edge cache) to remove the 7.5s TTFB
- Audit the 5-6 third-party scripts; remove unused ones and load the rest with defer or on interaction
- Re-run the link check until 0 broken resources

Files: `wp-content/themes/afterimage/header.php`, `wp-content/themes/afterimage/functions.php`, `wp-content/themes/afterimage/assets/icons/`, `wp-content/themes/afterimage/assets/fonts/`

---

## 2. Add a one-line hero and three audience paths

**Impact:** high · **Effort:** s

Licensors, photo buyers and Patreon fans currently get equal-weight links with no explanation. A short statement of what Brian does, plus three labelled entry points, lets each visitor self-select in seconds.

**Sketch**

```
+------------------------------------------------+
| BRIAN GOODING                    [Listen][Contact]|
|                                                |
|  Ambient cinematic music & photography         |
|  for film, documentary and games.              |
|                                                |
| +--------------+ +-------------+ +------------+ |
| | MUSIC FOR    | | PHOTOGRAPHY | | SUPPORT    | |
| | PICTURE      | | Prints &    | | Patreon:   | |
| | License /    | | licensing   | | early      | |
| | commission > | | enquiries > | | tracks >   | |
| +--------------+ +-------------+ +------------+ |
|                                                |
|  Instagram · YouTube · Spotify · Apple Music   |
+------------------------------------------------+
```

**Changes**

- Write a 1-sentence hero statement naming the work and the audience
- Add three equal cards: 'Music for picture' (licensing page), 'Photography' (projects and enquiry), 'Support' (Patreon)
- Move social and streaming links into a quieter footer-style row below the cards
- Add a persistent header CTA 'License music' that links to the licensing section
- Make the cards stack on mobile with 44px+ tap areas

Files: `front-page.php`, `wp-content/themes/afterimage/style.css`, `header.php`

---

## 3. Build a licensing page with a quick-listen reel and mood-tagged tracks

**Impact:** high · **Effort:** m

Composers are judged by ear within 30 seconds, and film makers need a clear route to license. A playable reel plus a short enquiry path turns visits into leads without any backend.

**Sketch**

```
+------------------------------------------------+
| MUSIC FOR PICTURE                              |
| [ > Play showreel 2:30 ]  ───●────── 0:42      |
|                                                |
| Filter: [All][Tension][Wonder][Nature][Space]  |
| +--------------------------------------------+ |
| | > Track title    Wonder · 60bpm · 3:12  [Q]| |
| | > Track title    Tension · 48bpm · 2:40 [Q]| |
| | > Track title    Nature · 72bpm · 4:05  [Q]| |
| +--------------------------------------------+ |
| Credits: Film A · Doc B · Game C               |
|                                                |
| LICENSE OR COMMISSION                          |
| Name [____] Project [____] Use [v]             |
| [ Send enquiry ]   or email hello@...          |
+------------------------------------------------+
[Q] = prefilled enquiry for that track
```

**Changes**

- Create a /music-for-picture page with an embedded reel (Bandcamp, SoundCloud or self-hosted mp3, tap-to-play)
- List 8-12 tracks with mood, tempo and use tags and a simple JS filter
- Add a credits strip of films, documentaries and games with links
- Add an enquiry form via a static form service (Formspree or Netlify Forms) with a mailto fallback; each track's [Q] button prefills the track name
- Add a short note on licence types and typical turnaround

Files: `page-music-for-picture.php`, `assets/js/track-filter.js`, `assets/css/licensing.css`

---

## 4. Add a short bio, contact details and per-project photo enquiry buttons

**Impact:** medium · **Effort:** s

There's no visible evidence of who Brian is, where he works or how to reach him, and photography buyers have no route to buy or license an image. Both gaps cost trust and sales.

**Sketch**

```
+--------------------------------------+
| [portrait]  Brian Gooding            |
|             Composer & photographer  |
|             Based in <place>         |
| 2-3 lines on approach and credits.   |
| Selected: Film A · Doc B · Game C    |
| hello@briangooding.com  [Contact]    |
+--------------------------------------+
| PROJECT: Winter Fields               |
| [img][img][img]                      |
| Prints & licensing: [Enquire about   |
| this project]  (prefills subject)    |
+--------------------------------------+
```

**Changes**

- Add an About block with portrait, location, 2-3 sentence bio and selected credits on the homepage and a /about page
- Show a visible email address and a contact link in the header and footer
- Add an 'Enquire about this project' mailto or form link on each photography project, with the project name prefilled
- Add a short note on print sizes and licensing for editorial and commercial use
- Keep Person structured data consistent with the visible bio

Files: `page-about.php`, `single-project.php`, `footer.php`, `front-page.php`

---

## 5. Tidy metadata, share card and mobile image-sound pairings

**Impact:** medium · **Effort:** s

Small fixes to the title, description, share image, theme colour and mobile audio controls improve search snippets, link previews and the phone experience, where many visitors arrive from social links.

**Sketch**

```
SHARE CARD 1200x630       MOBILE PAIRING
+--------------------+    +--------------+
| [dark photo]       |    | [img lazy]   |
| BRIAN GOODING      |    | (  > Play  ) |
| Ambient cinematic  |    |  44px button |
| music & photography|    | ──●───  1:20 |
+--------------------+    +--------------+

<title> Brian Gooding | Cinematic Ambient Music  (<60)
theme-color: #0e0e10  color-scheme: dark light
```

**Changes**

- Shorten title to under 65 characters, e.g. 'Brian Gooding – Ambient Cinematic Composer & Photographer'
- Write a 140-160 character meta description distinct from the title, and a different og:description
- Design a 1200×630 share card with name and tagline, and add descriptive og:image:alt
- Add theme-color meta, a minimal manifest.webmanifest, and prefers-color-scheme default with a visible theme toggle
- Make audio tap-to-play with 44px controls, preload='none', and lazy-loaded responsive srcset images

Files: `header.php`, `functions.php`, `manifest.webmanifest`, `assets/js/theme-toggle.js`, `assets/css/player.css`
