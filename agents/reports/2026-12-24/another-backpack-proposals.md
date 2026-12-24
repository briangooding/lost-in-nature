# Proposed changes — Another Backpack

## 1. Fix og:title and twitter:title on the homepage

**Impact:** high · **Effort:** s

The homepage shares as the bare word "galleries" on Open Graph and as a blank headline on Twitter/X, so every shared link looks broken. This is the manager's first priority and is a small head-only fix.

**Sketch**

```
SHARE CARD (before -> after)

BEFORE                  AFTER
+------------------+   +----------------------+
| [hero image]     |   | [hero image]         |
|------------------|   |----------------------|
| anotherbackpack  |   | anotherbackpack.com  |
| galleries        |   | Another Backpack:    |
| (desc)           |   | Travel Photo Essays  |
|                  |   | 2007-2015            |
+------------------+   | Field notes from 14  |
 twitter: [blank]      | countries, 4 continents|
                       +----------------------+

og:title = twitter:title = WebSite name
title tag shortened to <=65 chars
```

**Changes**

- Find where the homepage og:title is output (SEO plugin field or theme header template) and replace the page-slug value with "Another Backpack: Travel Photo Essays 2007–2015".
- Replace the zero-width-space twitter:title with the same string, and strip any invisible characters from the field.
- Shorten the <title> to about 60 characters, for example "Another Backpack – Travel Photo Essays, 2007–2015", and decode the &#8211; entity.
- Align the WebSite JSON-LD name with the same brand string.
- Check the result in the Facebook Sharing Debugger and a Twitter/X card validator or LinkedIn Post Inspector.

Files: `header.php`, `functions.php (or SEO plugin settings)`, `front-page template`

---

## 2. Say "finished archive, 2007–2015" in the share description

**Impact:** medium · **Effort:** s

The og, twitter and meta descriptions are identical and never say the archive is complete or give its date range. One sentence sets expectations before the click, and it is a metadata change only.

**Sketch**

```
og:description (<=155 chars)

"Photo essays and field notes from 14 countries
 across 4 continents, 2007-2015. A finished
 archive. Current work: briangooding.com"

SHARE CARD
+--------------------------------+
| [hero image]                   |
| Another Backpack: Travel Photo |
| Essays 2007-2015               |
| Photo essays and field notes   |
| from 14 countries, 2007-2015.  |
| A finished archive.            |
+--------------------------------+
```

**Changes**

- Rewrite the meta description, og:description and twitter:description to name the date range, the 14 countries and 4 continents, and say it is a finished archive.
- Keep it under about 155 characters.
- Keep the three fields in sync from a single source (one SEO field or one template variable).

Files: `header.php`, `SEO plugin settings`

---

## 3. Add a short archive intro at the top of the homepage

**Impact:** high · **Effort:** s

Visitors land on galleries with no statement of what the archive is, who made it, or why it stops in 2015. A two-sentence intro with a year list sets tone and makes the timespan visible.

**Sketch**

```
+--------------------------------------------------+
| ANOTHER BACKPACK                                 |
|--------------------------------------------------|
| Photo essays, field notes and the occasional     |
| mishap from 14 countries, 2007-2015.             |
| A finished archive by Brian Gooding. Current     |
| work lives at briangooding.com.                  |
|                                                  |
| Browse by year: 2007 2008 2009 ... 2015          |
| [ Read the first essay ]  [ About this archive ] |
|--------------------------------------------------|
| [country gallery grid]                           |
+--------------------------------------------------+
```

**Changes**

- Add an intro section above the gallery grid with a one-sentence tone-setting line and a one-sentence statement that the archive is complete.
- Include a plain-text link to briangooding.com in the intro copy.
- Add a row of year links (2007–2015), pointing to existing date archives or static anchors, with no new backend.
- Style it as a compact block so the gallery grid stays above the fold on desktop.
- Leave nav and mobile menu markup untouched.

Files: `front-page template`, `style.css`

---

## 4. Add a bridge to briangooding.com on the homepage and essay pages

**Impact:** high · **Effort:** s

Readers arriving from briangooding.com have no clear way back, and nothing says which site is current. A slim banner with one button and a matching footer link fixes this without touching the nav.

**Sketch**

```
ESSAY PAGE (bottom, above footer)
+--------------------------------------------------+
| Archive, 2007-2015. No longer updated.           |
| Current work is at briangooding.com              |
|                    [ See current work -> ]       |
+--------------------------------------------------+

FOOTER
+--------------------------------------------------+
| (c) Brian Gooding | About this archive |         |
| briangooding.com | RSS                           |
+--------------------------------------------------+
```

**Changes**

- Create a reusable banner partial with the text "Archive, 2007–2015, no longer updated. Current work at briangooding.com" and a single button linking to briangooding.com.
- Place it at the end of each essay, and on the homepage under the intro block.
- Add a plain-language portfolio link to the footer.
- Add UTM-free, plain links so it works as static markup.
- Do not add items to the header nav or mobile menu, per the hold.

Files: `partials/archive-banner.php`, `single.php`, `footer.php`, `style.css`

---

## 5. Publish an "About this archive" page with authorship markup

**Impact:** medium · **Effort:** m

There is no author signal, no explanation for why the archive stops in 2015, and no sameAs link to the main site. One short page plus Person JSON-LD builds trust and gives the intro and banner a place to link.

**Sketch**

```
/about-this-archive
+--------------------------------------------------+
| About this archive                               |
|--------------------------------------------------|
| Who: Brian Gooding, photographer                 |
| What: 2007-2015, 14 countries, 4 continents      |
| Why it stopped: <2-3 honest sentences>           |
| Why a separate site: <1 sentence>                |
|                                                  |
| Where to find current work                       |
|  - briangooding.com (portfolio)                  |
|  - <other channels, if any>                      |
|                                                  |
| [ Back to the archive ]                          |
+--------------------------------------------------+
```

**Changes**

- Write and publish the page with sections for who, what, why it ended, and why it is a separate site from briangooding.com.
- Add a "Where to find my current work" list that links to briangooding.com and any secondary channels.
- Link the page from the intro block and the footer only, not the nav.
- Add Person JSON-LD with a sameAs link to briangooding.com alongside the existing WebSite node.

Files: `page-about-archive.php`, `header.php (JSON-LD)`, `footer.php`
