# Proposed changes — Brian Gooding

## 1. Three-path hero: License, Buy, Listen

**Impact:** high · **Effort:** s

Film makers, photo buyers and Patreon supporters all land on the same page, and nothing in the visible markup routes them. Three clear doors put the licensing route in front of the highest-value audience in one click.

**Sketch**

```
+------------------------------------------------+
| BRIAN GOODING   Licensing Music Photo Patreon  |
+------------------------------------------------+
|  [full-bleed photo]                            |
|  Ambient cinematic music & photography         |
|  Scores for film, documentary and games        |
|                                                |
| +--------------+ +-------------+ +------------+ |
| | LICENSE      | | BUY / VIEW  | | LISTEN &   | |
| | MUSIC        | | PHOTOGRAPHY | | SUPPORT    | |
| | For film &   | | Prints and  | | Streaming, | |
| | doc makers   | | projects    | | Patreon    | |
| | Hear the     | | Browse      | | Join       | |
| | reel ->      | | work ->     | | Patreon -> | |
| +--------------+ +-------------+ +------------+ |
+------------------------------------------------+
```

**Changes**

- Replace the current hero CTA area with three equal cards, stacked on mobile with Licensing first.
- Card 1 links to /licensing/ and is the primary style. Cards 2 and 3 use the secondary style.
- Write one-line audience-specific copy per card. Card 1 says 'Replies within 2 working days', but only if Brian confirms he can keep that promise.
- Add click-target events or UTM-free link labels so you can see which path gets used, if analytics already exist.
- Keep the hero image as a CSS background with explicit dimensions to avoid layout shift.

Files: `index.html`, `css/hero.css`, `css/components.css`

---

## 2. Licensing page with a quick-listen reel

**Impact:** high · **Effort:** m

Filmmakers decide in seconds, and competitors give them previews, spec lines and a clear next step on one page. A single reel of short clips with mood, tempo and length, plus a pre-filled enquiry button, lets them shortlist without leaving the page.

**Sketch**

```
+------------------------------------------------+
| Music for Film, Documentary & Games            |
| Direct licensing from the composer. [Enquire]  |
+------------------------------------------------+
| QUICK-LISTEN REEL            [> Play all]      |
| > Autumn's Empathy   3:42 | 62 BPM | reflective |
|   landscape, dawn         [License this track] |
| > Winter Light       4:10 | 54 BPM | expansive  |
|   aerial, snow            [License this track] |
| > Night Signal       2:58 | 70 BPM | tense      |
|   city, night             [License this track] |
+------------------------------------------------+
| HOW LICENSING WORKS                            |
| 1 Listen  2 Email brief  3 Get terms  4 Deliver|
| Reply within X working days                    |
+------------------------------------------------+
| Film | Documentary | Games | Custom score      |
```

**Changes**

- Create /licensing/ with an intro, the reel, a 4-step 'How licensing works' block and a use-case line (film, documentary, games).
- Build the reel from 6-8 hosted 30-60s MP3 or AAC previews using native <audio> controls. Only one clip plays at a time, with a small vanilla JS controller and preload='none'.
- Show a spec line under each track: length, BPM, mood tags and scene tags (landscape, night, aerial).
- Each row's 'License this track' button is a mailto: link with the subject and body pre-filled with the track title, so no backend is needed.
- Add a short licensing terms summary at the bottom, linked to a plain-language terms page. Write the content now and put prices or tiers in only once Brian decides them.
- Add simple category chips (Film, Documentary, Games) that filter rows with data attributes in JS.

Files: `licensing/index.html`, `js/reel.js`, `css/reel.css`, `assets/audio/previews/*.mp3`, `data/tracks.json`

---

## 3. Make licensing findable from nav, search and structured data

**Impact:** medium · **Effort:** s

Even a good licensing page does nothing if buyers can't see it from the header or from search results. The current title is too long, the meta description is short, and the structured data has no contact or composer identity.

**Sketch**

```
+------------------------------------------------+
| BG  Music Photography Licensing* Patreon  [@]  |
|                 *Available for licensing (dot) |
+------------------------------------------------+
| <title> Brian Gooding | Ambient Film Composer  |
| (<=65 chars)                                   |
| meta: Ambient cinematic music for film,        |
| documentary and games, licensed direct from    |
| the composer. Hear the reel, send a brief.     |
+------------------------------------------------+
| JSON-LD: Person + MusicGroup/composer +        |
|  contactPoint(email) + MusicRecording items    |
```

**Changes**

- Add 'Licensing' as a top-level nav item, with a small 'Available for licensing' status dot or badge in the header.
- Shorten the home title to 65 characters or fewer, for example 'Brian Gooding | Ambient Cinematic Composer & Photographer'. Give /licensing/ its own title and a 140-160 character description.
- Extend the JSON-LD with a contactPoint or email, a composer or MusicGroup identity, and MusicRecording entries for the reel tracks.
- Add the licensing page to the sitemap and link it in the footer on every page.

Files: `index.html`, `licensing/index.html`, `partials/header.html`, `partials/footer.html`, `sitemap.xml`

---

## 4. Fix the 404 favicons and self-host fonts

**Impact:** medium · **Effort:** s

The scan reports high-severity 404s on the favicon and icon files and on the Google Fonts hosts. Broken icons and an extra blocking font hop undermine trust on the page where a buyer decides whether to get in touch.

**Sketch**

```
BEFORE (head)            AFTER (head)
-----------------------  -----------------------
link favicon.svg  404    link favicon.svg  200
link favicon-32   404    link favicon-32   200
link apple-touch  404    link apple-touch  200
dns-prefetch gfonts      preload /fonts/x.woff2
preconnect gstatic       @font-face swap

Check: crawl -> 0 broken
       list each failing URL by name in report
```

**Changes**

- Upload favicon.svg, favicon-32.png and apple-touch-icon.png to the paths the head references, or update the link tags to the real paths. Then crawl the site to confirm no 404s remain.
- Download the 1-2 font families in use as WOFF2 and serve them from /fonts/ with @font-face and font-display: swap. Preload the main weight and remove the Google dns-prefetch and preconnect hints.
- Strip the unused WordPress admin and editor CSS blocks if they are still output on the front end.
- Adjust the link-check report so it lists the full URL of every failing asset instead of truncating the detail.

Files: `index.html`, `partials/head.html`, `css/fonts.css`, `fonts/*.woff2`, `assets/icons/*`

---

## 5. Cut the 7.5s first response before the reel goes live

**Impact:** high · **Effort:** m

A slow time to first byte is an origin or caching problem, and it will make the preview reel feel broken for visitors on first load. Fixing it matters more than any front-end polish.

**Sketch**

```
Request -> [CDN edge cache] -> HTML in <0.5s
                |
                +-miss-> origin (static files)

Target TTFB:   7.5s  ->  <0.8s
Headers: HTML  cache-control: public, max-age=300
         audio/fonts/img: max-age=1y, immutable
Audio: preload=none, range requests on
```

**Changes**

- Serve the site as pre-rendered static HTML from a CDN or static host with edge caching. If the current host is a cold or uncached PHP render, export the pages and deploy them.
- Set cache headers: short for HTML, long and immutable for fingerprinted CSS, JS, fonts, images and audio.
- Host the reel's audio previews on the same CDN, enable range requests, and use preload='none' so no audio loads before a click.
- Measure TTFB for /, /licensing/ and one audio file before and after, from at least two regions.

Files: `hosting config (_headers or nginx/CDN settings)`, `build or deploy script`, `assets/audio/previews/*.mp3`
