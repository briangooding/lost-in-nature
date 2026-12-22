# Proposed changes — Another Backpack

## 1. Fix homepage share cards and shorten the title

**Impact:** high · **Effort:** s

The homepage og:title is the template name "galleries" and twitter:title is a zero-width space, so every share on Slack, iMessage, X or Facebook looks broken. This is the cheapest high-visibility fix on the site.

**Sketch**

```
Share card (Slack / iMessage) after fix
+------------------------------------------+
| [ hero photo 1200x630 ]                  |
|                                          |
+------------------------------------------+
| anotherbackpack.com                      |
| Another Backpack: Travel Photo Essays    |
|   2007-2015                              |
| Photo essays and field notes from 14     |
| countries on 4 continents, by Brian      |
| Gooding.                                 |
+------------------------------------------+

<title> (58 chars):
Another Backpack | Travel Photo Essays 2007-15
```

**Changes**

- Set og:title and twitter:title on the homepage to 'Another Backpack: Travel Photo Essays 2007–2015'
- Replace the zero-width-space twitter:title with the same string
- Write one description (under 160 chars) and reuse it for meta description, og:description and twitter:description
- Add a 1200x630 og:image and twitter:card=summary_large_image, using a hand-picked hero photo
- Shorten <title> to under 65 chars and decode the &#8211; entity to a plain pipe or dash
- Spot-check the homepage in the Facebook Sharing Debugger and the X/Slack unfurl

Files: `header.php or <head> template`, `SEO plugin settings or head partial`, `/assets/og-home.jpg`

---

## 2. Add an archive intro strip and a bridge back to briangooding.com

**Impact:** high · **Effort:** s

Newcomers, especially referrals from briangooding.com, can't tell who made the site, that it is a finished 2007–2015 archive, or what they'll find. A short framing block and a visible return link fix this without changing the gallery.

**Sketch**

```
+--------------------------------------------------+
| another backpack     Essays Notes Best Of  [=]   |
| Part of Brian Gooding's work -> briangooding.com |
+--------------------------------------------------+
|  A travel archive, 2007-2015                     |
|  Photo essays and field notes from 14 countries  |
|  across Asia, South America, Europe and the US.  |
|  I'm Brian Gooding. The trips are over; the      |
|  photographs are here.                           |
|                                                  |
|  [Start with the Best Of]  [Browse by country]   |
|  Looking for current work? briangooding.com ->   |
+--------------------------------------------------+
| [photo grid ...]                                 |
```

**Changes**

- Add a 3-4 sentence intro block above the grid: who, what, date range, what's inside (photo essays vs field notes)
- Add two buttons: 'Start with the Best Of' and 'Browse by country'
- Add a slim top bar link 'Part of Brian Gooding's work → briangooding.com'
- Add a matching 'Current work' link in the footer
- Append ?ref=anotherbackpack to outbound links so the bridge can be measured
- Show the intro only on the homepage and keep it under about 160px tall on mobile

Files: `index.html / front-page template`, `header partial`, `main.css`

---

## 3. Add editorial entry points to the nav and make the mobile menu usable

**Impact:** medium · **Effort:** m

Today the menu is only a country tree, so visitors who don't know where to look have no way in. Adding About, Best Of, Essays/Field Notes and Years gives them a way to start, and separating the parent link from its expand control fixes the touch problem.

**Sketch**

```
Desktop:
 Best Of | Essays | Field Notes | Places v | About

Mobile (hamburger open):
+------------------------------+
| Best Of                      |
| Essays                       |
| Field Notes                  |
| Years                  [ + ] |
| Places                 [ + ] |
|  > Asia (all)          [ + ] |
|     China                    |
|     Hong Kong                |
|  > South America (all) [ + ] |
| About & Contact              |
| [ Dark | Light ]  theme      |
+------------------------------+
Parent label = link, [+] = expand only (44px)
```

**Changes**

- Add top-level items: Best Of (a curated page of 12-20 essays), Essays, Field Notes, Years, About & Contact
- Move the country tree under a 'Places' item
- Render each parent as a link plus a separate 44x44px expand button with aria-expanded
- Add 'Asia (all)' style first children so the parent page stays reachable
- Create static pages for Best Of, About/Contact and Year indexes (2007…2015)
- Replace the icon-only theme toggle with a labeled 'Dark / Light' control and honor prefers-color-scheme on first visit

Files: `nav partial / menu template`, `nav.js`, `main.css`, `/best-of/`, `/about/`, `/years/`

---

## 4. Add one-line teasers to the index and 'next essay' links at the end of essays

**Impact:** high · **Effort:** m

Peers use a short curiosity hook per story and theme collections to keep people reading, whereas this archive offers only photos and a country tree. Teasers and next/related links turn single visits into longer sessions.

**Sketch**

```
Index card:
+--------------------+
| [ cover photo ]    |
| Night Trains, Laos |
| 24 photos · 2011   |
| Eleven hours, one  |
| broken fan, and a  |
| sunrise at Vang    |
| Vieng.             |
+--------------------+

End of essay:
--------------------------------------------
 Next: Slow Boat to Luang Prabang  ->
 More like this: [Trains] [Night] [Laos]
 Related: Hanoi Rooftops | Bangkok Markets
--------------------------------------------
```

**Changes**

- Add 'teaser' and 'photo_count' fields to each essay's front matter or custom field
- Write one-sentence teasers for the top 30 essays first, then backfill the rest
- Render the teaser, photo count and year on each index card
- Add 3-5 theme tags (trains, markets, street, night, portraits) alongside country and show them as filter chips on the index
- Add a 'Next essay' link plus 2-3 related essays (same theme or country) at the end of each essay
- Label each post Photo Essay or Field Note so the split in the nav has data behind it

Files: `single-essay template`, `archive/index grid template`, `essay content front matter`, `main.css`

---

## 5. Add a footer with author, rights, licensing contact and a labeled follow option

**Impact:** medium · **Effort:** s

The visible shell has no author name, copyright, or way to ask about using images, so the site reads as orphaned and invites reuse without credit. A footer with a mailto and follow links works with no backend.

**Sketch**

```
+--------------------------------------------------+
| Another Backpack                                 |
| Photographs & field notes by Brian Gooding,      |
| 2007-2015.                                       |
|                                                  |
| (c) 2007-2015 Brian Gooding. All rights reserved |
| Licensing or prints? Email hello@...  [Request]  |
|                                                  |
| Follow: [RSS feed] [Newsletter ->] [Current work]|
| Best Of | About | Contact | Years                |
+--------------------------------------------------+
```

**Changes**

- Add a site-wide footer with author name, '© 2007–2015 Brian Gooding' and a one-line usage policy (credit and link back; ask before commercial use)
- Add a 'Licensing or prints?' mailto link with a prefilled subject and the essay URL
- Label the RSS link as 'RSS feed' and add <link rel=alternate> in <head>
- Link 'Newsletter' to the existing signup on briangooding.com, with no new backend
- Add a short end-of-essay CTA: 'Enjoyed this? Follow new work' and 'Ask about a print'
- Optional: add a minimal manifest.webmanifest, a low-priority extra

Files: `footer partial`, `single-essay template`, `main.css`, `manifest.webmanifest`
