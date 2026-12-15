---
version: alpha
name: FALK-Index
description: An evidence database of where the work on a watch is done. The look comes from the inside of a movement — rhodium-grey plates, blued-steel ink, one ruby for action, gilt for provisional — set in one condensed grotesque. Seven separate scores, never a total; production archetypes as the shorthand.
# Machine-readable tokens in the DESIGN.md format (getdesign.md). Values mirror src/styles/global.css, which wins if they ever differ.

colors:
  page: "#E8EBEF"
  surface: "#F7F8FA"
  surface-raised: "#FFFFFF"
  surface-sunk: "#DCE0E6"
  edge: "#C9CFD8"
  ink: "#14233F"
  ink-muted: "#4A5361"
  action: "#9C1A33"
  action-hover: "#7D1428"
  gilt: "#A07A2C"
  gilt-tint: "#F1E7D2"
  level-1: "#D5DCE6"
  level-2: "#AFBCCF"
  level-3: "#7F93B0"
  level-4: "#4A6288"
  level-5: "#14233F"
  dark-page: "#0B121E"
  dark-surface: "#111A2A"
  dark-surface-raised: "#172238"
  dark-surface-sunk: "#070C15"
  dark-ink: "#E8EDF4"
  dark-ink-muted: "#A0ABBD"
  dark-action: "#EC7A8E"
  dark-level-1: "#26375A"
  dark-level-5: "#DCE2EA"

typography:
  display:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: clamp(48px, 6.4vw, 100px)
    fontWeight: 640
    fontStretch: 70%
    lineHeight: 0.94
    letterSpacing: -0.035em
  section:
    fontFamily: "Archivo Variable"
    fontSize: clamp(32px, 3.6vw, 52px)
    fontWeight: 630
    fontStretch: 74%
    lineHeight: 1.02
    letterSpacing: -0.03em
  lead:
    fontFamily: "Archivo Variable"
    fontSize: clamp(19px, 1.7vw, 24px)
    lineHeight: 1.4
    letterSpacing: -0.012em
  body:
    fontFamily: "Archivo Variable"
    fontSize: 16px–18px
    lineHeight: 1.5
  prose:
    fontFamily: "Source Serif 4 Variable, Georgia, serif"
    fontSize: 17px
    lineHeight: 1.6
  code:
    fontFamily: "Archivo Variable"
    fontSize: 22px
    fontWeight: 700
    fontStretch: 62%
    fontFeature: tabular-nums

rounded:
  instrument: 2px
  control: 8px
  plate: 10px

spacing:
  s1: 4px
  s2: 8px
  s3: 12px
  s4: 16px
  s5: 24px
  s6: 32px
  s7: 48px
  s8: 64px
  s9: 96px
  s10: 144px
  tile-gap: 8px
  page-max: 1280px

components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
  button-secondary:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  tile:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.plate}"
    note: Tiles sit 8px apart on a 12-column board; surfaces step in tone, never in rules or shadows.
  profile-strip:
    note: Seven rows, five square segments each, one hue; darker means more internal. U is hatched. No total row.
  pattern-strip:
    note: An archetype's observed pattern; seven rows of six marks (0–5), tinted where scores were seen, solid at the most common. Never joined into a shape.
  archetype-card:
    backgroundColor: "{colors.surface}"
    selectedBackground: "{colors.ink}"
    rounded: "{rounded.plate}"
---

# FALK Index: Design direction

**Companion to:** `docs/PLAN.md` (screens from §5, rules from §4.2)
**Status:** Draft for review

> **Archetypes, 29 Oct 2026.** The home page now teaches the production archetypes as the site's consumer vocabulary (§5.1 below), with a reference page at `/archetypes/` (§5.12). Plain-English archetype copy lives once, in `src/lib/archetypes.ts`; the formal definitions stay in the methodology. Archetype score patterns are *observed* from published records (§4.3), never thresholds.

> **Refresh, 21 Oct 2026.** The meanings below still hold (blued-steel ramp, ruby = action, gilt = provisional, hatching = U, no sums).
> What changed, and where `src/styles/global.css` now overrides the values in this document:
> - **Colour:** a deeper dark ground (`#0B121E`), a raised `--c-surface-2` step, and surfaces separated by tone rather than rules.
> - **Type:** Archivo is the one interface voice, set larger with negative tracking (display up to ~92px); Source Serif is kept for evidence prose only.
> - **Shape:** `--r-control` 8px, `--r-plate` 10px; the page frame is 1280px.
> - **Shell:** a sticky bar with a seven-segment mark, a "/" shortcut to search, and a "Menu" disclosure below 1100px. The active page is marked by a 1px ruby line. The footer builds the wordmark large.
> - **Home (§5.1):** a board of tiles (12 columns, 8px gaps): name tile, a live "Compare two watches" tile, colour photographs of real movements from makers in the index (openly licensed; see `public/images/movements/CREDITS.txt`), a generated guilloché texture in the palette's blues, the seven measures as rows, test records as tabs, open-data facts cut across the guilloché.
> - **Motion (§3.3):** besides the strip fill, the first workshop photograph opens once like a shutter, and home sections lift their parts in once as they arrive. Both are off under `prefers-reduced-motion`.

---

## 1. Brief, restated

- **Subject:** an evidence database describing *where* the work on a watch happens: movement, case, dial, craft, assembly, development.
- **Audience:** serious collectors, watch journalists, and the brands and watchmakers being described. They read carefully, argue about details, and notice anything that smells of marketing.
- **Primary job:** let a reader see a watch's seven-dimension profile at a glance, then **open any dimension and check the evidence for themselves**.
- **What the design must never do:** make a profile look like a score, a rank, or a verdict on quality ("provenance, not prestige").

---

## 2. Aesthetic direction: rhodium, blued steel, one jewel

The visual language comes from the inside of a watch movement, not from luxury advertising.

- **Rhodium plate.** Cool, pale, silvery greys for surfaces. A movement's mainplate and bridges are layered flat metal, so the page is layered flat tone. Depth comes from tonal steps between "plate" and "bridge", never from drop shadows.
- **Blued steel.** The ink colour. Screws and hands are heat-blued to a deep blue-black, and heat treatment is literally one of the processes FALK records under DH. All text, and all profile fills, are blued steel.
- **One jewel.** Ruby red, used for one meaning only: *the thing you can act on* (links, focus, the active filter). A movement's jewels sit exactly where motion happens, and that's where ruby goes.
- **Gilt.** Warm brass, reserved for *provisional or contested* states: seed records and disputed claims. Older gilt movements are the archive; gilt here means "not yet settled".
- **Technical-drawing hatching** for **U (unknown)**. In engineering drawings, section hatching marks a region; here it marks "no evidence". It's the one place pattern appears.

**The one bold thing:** the **profile strip**. Everything else stays quiet, typographic, and disciplined, so the seven measures are what people remember.

### What I rejected during review, and why

| First instinct | Problem | Changed to |
|---|---|---|
| Radar/spider chart for the 7 dimensions | The enclosed area reads as a total, which breaks invariant 1 ("no sums") by implication | Seven separate, side-by-side gauges with no connecting line or shape |
| Green-to-red score colours | Implies 5 is "good" and 0 is "bad"; FALK says outsourcing isn't inferior | A single-hue blued-steel ramp. Darker means *more internal*, not *better* |
| Warm cream, serif headlines, terracotta accent | The default "editorial" look; also looks like any luxury brand site | Cool rhodium greys, a condensed grotesque for display, ruby only for interaction |
| Monospace for dimension codes and dates | A template tell; adds nothing for MA/MM/EX | Archivo's condensed width with tabular figures. It reads like dial and drawing lettering |
| Hairline-ruled broadsheet columns | Generic "newspaper of record" styling | Tonal plates and bridges; borders only where they encode something (relationship type, U) |
| Uppercase tracked labels above every section | Template chrome | Sentence-case headings that say what the section contains |

---

## 3. Design tokens

### 3.1 Colour

Base palette (six named values):

| Name | Hex | Role |
|---|---|---|
| Mainplate | `#E3E6EA` | Page background |
| Bridge | `#F6F7F8` | Raised surfaces: record panels, tables, form fields |
| Blued steel | `#14233F` | Ink: body text, headings, full-level profile fill |
| Graphite | `#4A5361` | Secondary text, metadata, captions |
| Ruby | `#9C1A33` | Links, focus ring, active/selected controls, primary button |
| Gilt | `#A07A2C` | Provisional and disputed states (fills and tints only, never small text) |

Derived tokens:

```css
:root {
  /* surfaces */
  --c-page:          #E3E6EA;   /* mainplate */
  --c-surface:       #F6F7F8;   /* bridge */
  --c-surface-sunk:  #D7DBE1;   /* inset: filter sheet, code of record JSON */
  --c-edge:          #C4CAD3;   /* 1px plate edge, where a boundary is needed */

  /* text */
  --c-ink:           #14233F;   /* 14.8:1 on surface */
  --c-ink-2:         #4A5361;   /* 7.3:1 on surface */
  --c-ink-inverse:   #F6F7F8;

  /* interaction */
  --c-action:        #9C1A33;   /* 7.5:1 on surface */
  --c-action-hover:  #7D1428;
  --c-focus:         #9C1A33;

  /* provisional / disputed */
  --c-gilt:          #A07A2C;
  --c-gilt-tint:     #F1E7D2;   /* banner background; ink text on it */
  --c-gilt-ink:      #6E5218;   /* gilt-coloured text when needed, 6.3:1 */

  /* profile level ramp: one hue, darker = more internal. NOT good→bad. */
  --c-level-0:       transparent;  /* outline only, 1.5px --c-ink-2 */
  --c-level-1:       #D5DCE6;
  --c-level-2:       #AFBCCF;
  --c-level-3:       #7F93B0;   /* ink numeral, 5.0:1 */
  --c-level-4:       #4A6288;   /* inverse numeral, 6.2:1 */
  --c-level-5:       #14233F;   /* inverse numeral */
  --c-level-text-light: var(--c-ink);          /* levels 0–3 */
  --c-level-text-dark:  var(--c-ink-inverse);  /* levels 4–5 */

  /* unknown (U): technical hatching */
  --pattern-unknown: repeating-linear-gradient(
      45deg, var(--c-ink-2) 0 1.5px, transparent 1.5px 6px);
}
```

Dark mode ("blued steel at night"). This uses the same structure, with the plate turned to steel and the ink turned to rhodium:

```css
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --c-page:         #0E1726;
    --c-surface:      #16223A;
    --c-surface-sunk: #0A1220;
    --c-edge:         #2A3A57;
    --c-ink:          #DCE2EA;
    --c-ink-2:        #9AA6B8;
    --c-ink-inverse:  #0E1726;
    --c-action:       #EC7A8E;   /* 5.5:1 on gilt tint, 5.9:1 on surface, 6.6:1 on page */
    --c-action-hover: #F28A9B;
    --c-focus:        #EC7A8E;
    --c-gilt:         #C9A25A;
    --c-gilt-tint:    #2E2715;
    --c-gilt-ink:     #D9B871;
    --c-level-1:      #26375A;
    --c-level-2:      #3C5482;
    --c-level-3:      #6680AE;
    --c-level-4:      #9DB1D3;
    --c-level-5:      #DCE2EA;
    /* in dark mode levels 0–2 take light numerals, 3–5 take dark */
  }
}
:root[data-theme="dark"] { /* same values as above */ }
```

**Colour rules**
- Ruby means "interactive", every time. It's never decorative and never used for a score.
- Gilt means "provisional or disputed", every time.
- Scores and confidence never use hue. Only the blued-steel ramp, plus text.
- Every colour-coded thing also carries text (a numeral, a letter, or a word).

### 3.2 Typography

Two families, clearly distinct, both under the OFL licence. Self-host them (the site is static, and this avoids a third-party request).

| Family | Role | Why this one |
|---|---|---|
| **Archivo** (variable: `wdth` 62–125, `wght` 100–900) | Display, UI, dimension codes, numerals, tables | Its condensed widths have the tight, engineered quality of dial printing and drawing lettering, while normal widths stay clean for controls. Tabular lining figures keep the scores aligned. |
| **Source Serif 4** (variable, with optical sizes) | Rationale, claims, excerpts, methodology prose, About | The evidence is long-form reading, and a text serif with optical sizing reads like a careful report, not a brochure. |

Type scale (from the classical scale in *The Elements of Typographic Style*: 12, 14, 16, 18, 21, 24, 36, 48, 72):

| Token | Size / line-height | Family, settings | Use |
|---|---|---|---|
| `--t-hero` | 72 / 72 | Archivo `wdth 68`, `wght 640`, tracking −1% | Home headline only |
| `--t-display` | 48 / 52 | Archivo `wdth 72`, `wght 620` | Record model name, page titles |
| `--t-h2` | 36 / 40 | Archivo `wdth 80`, `wght 580` | Section headings |
| `--t-h3` | 24 / 30 | Archivo `wdth 90`, `wght 560` | Dimension names, sub-sections |
| `--t-lead` | 21 / 32 | Source Serif 4, opsz 20 | Intro paragraphs |
| `--t-prose` | 18 / 29 (1.6) | Source Serif 4, opsz 18 | Rationale, claims, long text |
| `--t-ui` | 16 / 23 (1.45) | Archivo `wdth 100`, `wght 420` | Controls, tables, nav |
| `--t-small` | 14 / 20 | Archivo `wdth 100`, `wght 440` | Metadata, captions, source lines |
| `--t-micro` | 12 / 16 | Archivo `wdth 100`, `wght 500` | Strip numerals (compact), legal |
| `--t-code` | 24 / 24 | Archivo `wdth 62`, `wght 700`, `tnum` | MA/MM/EX… codes and full-strip numerals |

**Type rules**
- Prose measure: max `68ch` (serif). UI text blocks: max `60ch`.
- Sentence case everywhere: headings, buttons, labels. No all-caps labels.
- No single-word emphasis in headlines (no lone italic or coloured word).
- Excerpts (quotations from sources) are set in Source Serif *italic* with a 3px blued-steel left rule. That's the one place a rule appears beside text, because it marks "these are someone else's words".
- Dates are written as `13 Oct 2026` in prose and `2026-10-13` only in data downloads.
- Metadata is never joined with middle dots. Use short labelled pairs (a definition list), or a natural sentence.

### 3.3 Space, layout, shape, motion

```css
:root {
  /* 4px base */
  --s-1: 4px;  --s-2: 8px;  --s-3: 12px; --s-4: 16px;
  --s-5: 24px; --s-6: 32px; --s-7: 48px; --s-8: 64px; --s-9: 96px;

  /* layout */
  --page-max: 1200px;
  --gutter: 16px;            /* mobile side gutter */
  --gutter-lg: 32px;         /* ≥1024px */
  --measure: 68ch;

  /* shape: radius follows hierarchy, not one value for everything */
  --r-instrument: 0;         /* profile cells: measuring marks are square */
  --r-control: 3px;          /* inputs, buttons, chips */
  --r-plate: 6px;            /* panels / surfaces */

  /* elevation: tone, never shadow */
  --edge: 1px solid var(--c-edge);

  /* motion */
  --ease: cubic-bezier(.2, .7, .2, 1);
  --d-quick: 140ms;          /* hover / press */
  --d-open: 220ms;           /* expand / collapse */
  --d-reveal: 480ms;         /* the one load moment (home hero) */
}
```

- **Grid:** 12 columns at ≥1024px, 6 at 640–1023px, and a single column below 640px. Everything is **left-aligned**. Numerals in tables are right-aligned with tabular figures.
- **Breakpoints:** `640px`, `1024px`, `1280px`.
- **Motion:**
  - There is exactly one non-user motion: on the home hero, the two profile strips fill in dimension order once (MA→PD, 60ms stagger).
  - User-triggered motion: dimension rows expand (height plus fade, `--d-open`), the filter sheet slides, and copy confirmations appear.
  - No hover lift on rows, and no section fade-ins.
  - Under `prefers-reduced-motion: reduce`, all of this is instant.
- **Focus:** `2px solid var(--c-focus)` with a `2px` offset on every focusable element. Never removed.
- **Touch targets:** at least 44 × 44px, including the profile cells that toggle a dimension open.

---

## 4. Core components

### 4.1 Profile strip (the signature element)

There are two sizes. Both are real semantic tables, with a caption and headers, so screen readers get "Movement Architecture, 5 of 5" and so on.

**Full strip** (record page, home hero). It has one row per dimension, which reads as seven separate measures, not a shape:

```
MA  ▮▮▮▮▮  5   Movement architecture
MM  ▮▮▮▮▮  5   Movement manufacturing
EX  ▮▮▮▮▮  5   Exterior manufacturing
DH  ▮▮▮▮▮  5   Dial and hands
CF  ▮▮▮▮▮  5   Craft and finishing
WE  ▮▮▮▮▯  4   Watchmaking execution
PD  ▨▨▨▨▨  U   Product development       ← hatched, "Unknown" in text
```

- **Code:** `--t-code`, blued steel.
- **Five segments:** square (`--r-instrument`), 20 × 28px, 3px gap. Filled segments use that row's level colour, and empty ones are outlines. All five segments of a row take the same tone (`--c-level-N`), so the darkness *and* the count both encode the level.
- **Numeral:** `--t-code`.
- **U:** all five segments hatched with `--pattern-unknown`, the numeral replaced by "U", and the name followed by "unknown" in `--c-ink-2`.
- **Whole row is a button** (on the record page) that opens that dimension's evidence below.
- There is **no total, average, or summary row**, ever.

**Compact strip** (index rows, brand lists, supplier pages). Seven 28 × 28px squares in a row, 2px gap, each filled with its level colour, with the numeral centred (`--t-micro`, bold). U cells are hatched with a "U". The dimension codes sit above as column headers in the index table, and appear in a tooltip and in the accessible name elsewhere.

```
 MA MM EX DH CF WE PD
[5][5][5][5][5][5][5]
[0][0][0][5][5][3][3]
[4][0][0][0][0][1][5]
[0][0][0][0][0][U][4]
```

**Confidence D:** the strip is replaced by a hatched plate of the same size, containing the text: "Not enough evidence for a profile yet. Provenance notes are below." No classification is shown (F7).

### 4.2 Other components

| Component | Design |
|---|---|
| **Classification label** | Archivo `wdth 90`, `--t-h3`, ink. A secondary archetype (rank 2) follows on its own line in `--t-ui`, `--c-ink-2`: "with Watchmaking Atelier traits". No pill or badge shape, because it's a description, not a tier. |
| **Independent Watchmaker descriptor** | A plain line under the classification: "Independent watchmaker: Roger W. Smith works on these watches personally." It names the person, since the handbook calls this a human descriptor. |
| **Confidence mark** | A letter in a 28px square with a 1.5px outline (no fill), followed by its meaning in words: **A** Strong primary evidence, **B** Good evidence, limited gaps, **C** Material gaps remain, **D** Sparse or conflicting. |
| **Relationship tag** (provenance) | Shape encodes how internal the work is, and the text always says it. *Internal*: solid blued-steel chip, inverse text. *In-group*: outline chip with a solid left half. *External specialist*: outline chip. *Contract*: dashed outline chip. *Unknown*: hatched chip. Radius `--r-control`. |
| **Source tier** | Words, not colour: "Primary source" in ink, "Secondary source" in `--c-ink-2`. Followed by the source type in natural language ("Manufacturer statement", "Technical interview"). |
| **Claim entry** | Statement (serif, `--t-prose`), excerpt (serif italic with a left rule), then a source line: title (link), tier, "Checked 13 Oct 2026", "Added by editor-handle". Contradicting claims sit under their own heading, "Conflicting evidence", with a gilt left rule instead of blued steel. |
| **Provisional banner** | Full-width gilt-tint band above the record header, ink text: "Provisional record. This profile comes from the v0.2 reference dataset; evidence for each dimension is still being attached." Link: "How records are evidenced". |
| **Buttons** | Primary: ruby fill, inverse text, `--r-control`, Archivo `wght 560`. Secondary: ruby text with a 1.5px ruby outline. The label says exactly what happens ("Send correction", "Download CSV"). No trailing arrows. |
| **Links** | Ruby, underlined with a 1px offset of 3px. Underline thickens to 2px on hover. |
| **Nav** | Wordmark "FALK Index" in Archivo `wdth 68`, `wght 700`, 21px. Links: Records, Archetypes, Methodology, Sources, About, Forum; plus a search field that filters records. Data lives in the footer ("Data downloads"), the home page's open-data tile, About and Terms, not the top menu: most readers visit it once. Active page: ruby 2px underline. Below 1200px the links collapse behind a "Menu" button, so the row never pushes the account links off screen. |
| **Footer** | Short and plain: methodology version (link), data licence, "No paid placement or sponsored scores", contact, and a "Send a correction" link. |

### 4.3 Archetype components

| Component | Design |
|---|---|
| **Pattern strip** (`PatternStrip.astro`) | An archetype's observed pattern, drawn from records whose *main* archetype it is. Seven rows, each a 0–5 scale of six square marks: tinted (`--c-level-2`) across the scores seen, solid (`--c-level-5`) with its numeral at the most common score, hatched when no record has a score. A plain band beside each row ("Usually high", "Usually low", "Varies widely", "Not yet known") is computed from the scores, not authored. Always captioned "Seen across N records where it is the main archetype". U is excluded from every figure, never counted as 0. |
| **Mini pattern** | Seven 12 × 16px marks in the most-common level's tone, no numerals, decorative (`aria-hidden`). Used on archetype cards and in lists; the words always sit next to it. |
| **Archetype card** | A tile that selects one archetype (an ARIA tab). Name (22px, `wdth 84`), the one-sentence summary, the mini pattern and a record count. Selected: ink ground, inverse text, the mini pattern on a surface chip so its tones stay readable. No icons, no badges. |
| **Archetype panel** | Name, summary, "What it generally means", up to two example records (compact strip and confidence), the pattern strip, "Browse N records" (`/records/?cls=…`, counted the way the filter counts) and a link to `/archetypes/#…`. |
| **Wording** | Archetypes are "descriptions, not rankings", stated wherever they are introduced. Patterns say "typically", "generally", "usually"; nothing says "requires". Archetype names describe production, not ownership. |

---

## 5. Screens

The ASCII wireframes are desktop (≥1024px) unless noted. On mobile, everything is a single column with a 16px gutter and no horizontal page scroll. Wide tables become stacked rows.

### 5.1 Home

**Hero concept:** the handbook's own founding example, *the model, not the logo*. One brand, J.N. Shapiro, has two watches with radically different profiles, shown side by side as full strips that fill once on load. The point of FALK is understood before any explanation.

```
┌───────────────────────────────────────────────────────────────────┐
│ FALK Index  Records Archetypes Methodology Sources About Forum [Search…] │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  How a watch is actually made,          J.N. Shapiro              │
│  and the evidence for it.               Infinity      Resurgence  │
│  (hero, 72/72, cond.)                   MA ▯▯▯▯▯ 0    ▮▮▮▮▮ 5      │
│                                         MM ▯▯▯▯▯ 0    ▮▮▮▮▮ 5      │
│  Seven measures of where the work       EX ▯▯▯▯▯ 0    ▮▮▮▮▮ 5      │
│  happens: movement, case, dial,         DH ▮▮▮▮▮ 5    ▮▮▮▮▮ 5      │
│  craft, assembly and development.       CF ▮▮▮▮▮ 5    ▮▮▮▮▮ 5      │
│  Each one links to its sources.         WE ▮▮▮▯▯ 3    ▮▮▮▮▮ 5      │
│  (lead, serif)                          PD ▮▮▮▯▯ 3    ▮▮▮▮▮ 5      │
│                                         Same maker. Different     │
│  [Browse 56 records]  Read the method   watches. Different routes.│
│                                                                   │
├───────────────────────────────────────────────────────────────────┤
│  A profile is not a ranking                                       │
│  (h2) Outsourcing to a world-class specialist isn't inferior to   │
│  making a part in-house. Darker means more of the work happens    │
│  inside the brand, not that the watch is better. Scores are never │
│  added together. (prose, max 68ch)                                │
├───────────────────────────────────────────────────────────────────┤
│  The seven dimensions                                             │
│  MA Movement architecture   Who engineered the caliber?           │
│  MM Movement manufacturing  Who physically makes its parts?       │
│  …                          (two-column list on desktop; each     │
│                              row links to Methodology#ma etc.)    │
├───────────────────────────────────────────────────────────────────┤
│  Records that test the method                                     │
│  Fleming Series 1     [compact strip]  High design and movement   │
│                                        authorship, little made    │
│                                        in-house.                  │
│  Artur Akmaev Koi     [compact strip]  Master craft on an         │
│                                        external movement.         │
│  AWAKE / anOrdain     [compact strips] Artisan work done by       │
│                                        partners vs. in-house.     │
│  Czapek Antarctique   [compact strip]  Designed in-house, made by │
│                                        partners.                  │
├───────────────────────────────────────────────────────────────────┤
│  How this was built (small): AI transparency note, verbatim intent│
│  from the handbook, link to About.                                │
├───────────────────────────────────────────────────────────────────┤
│ footer                                                            │
└───────────────────────────────────────────────────────────────────┘
```

- **Mobile:** headline (48px) → lead → the two strips stacked as one table with two value columns (Infinity | Resurgence) so they still compare row by row → buttons.
- **Copy note:** the hero sentence is plain and descriptive, with no slogan. "Provenance over prestige" appears once, in the footer.

**Revised 29 Oct 2026: the home page teaches the vocabulary.** The goal is that a first-time visitor understands what FALK does in 15 seconds and what an archetype is in under a minute. In order:

1. **Hero** (name tile beside the Nomos caseback photograph): "Who really makes your watch?", the supporting sentence directly under it, the "who does what" claim and two actions, "Explore watches" and "How it works".
2. **Seven measures. One clearer picture.** Three short paragraphs beside one real profile strip (Nomos Tangente neomatik). Links to the methodology; no level descriptions on the home page.
3. **A vocabulary for how watches are made.** The archetype explorer: eight cards in a 4 × 2 grid (2 columns below 1024px, names only below 640px) selecting one panel (§4.3). Without script every panel is listed in turn. Below it, the Independent Watchmaker descriptor and a tile linking to `/archetypes/`.
4. **Same maker, two archetypes.** The statement "The scores are the evidence. The archetype is the shorthand.", the Shapiro Infinity (Artisan Atelier) and Resurgence (Integrated Manufacture) explained in two sentences, beside the live compare tool, whose note now names both archetypes.
5. **Explore the watches.** Search, "Browse all", and every archetype as a link with its mini pattern and count.
6. **Research you can check.** The open-data tile and record card, then how the site was built (methodology version, AI note, provisional count) with links to Methodology, Sources, Corrections and About.

**Revised 15 Dec 2026: less is more.** The six sections above asked a first visitor to read about 1,900 words. The home page now does three things and sends everything else to its own page, at about 220 words. Desktop is a split stage: one movement photograph stays put on the left (45%) and changes as each section reaches the middle of the screen; the reading column scrolls on the right. Below 1024px the page is one column: the hero first, then the first photograph, which does not change (narrowing the window shows it again). In order:

1. **Hero:** "Who really makes your watch?", one sentence on what FALK Index is, the search (the main action) and "Browse all N watches". Title and search stay on the first screen on iPhone SE and iPhone 14 and on short, wide desktop windows (`phone.check.ts`).
2. **How to read a profile:** two sentences, one real profile strip (Nomos Tangente neomatik), and "not a ranking", linking to the methodology.
3. **Eight ways watches are made:** the archetypes as filled bars with their record counts; each opens in place to its one-line summary and a browse link. "All eight, explained" goes to `/archetypes/`.
4. A closing line of facts: counts, open data, no paid placement, the AI note and the provisional count.

Moved off the home page: the archetype explorer and score patterns and the Independent Watchmaker descriptor (all on `/archetypes/`), the compare tool (to return on its own page), and the open-data tile (on `/data/`). `site.test.ts` holds the home page to one `h1`, three sections and under 400 words.

**Revised 15 Dec 2026, later: the watch's papers.** The split stage read as a template. The home page is now built as an object from the subject's own world: a watch's papers, the certificate collectors want with every watch. FALK's papers say who made each part. Paper (cream #F7F4EC, printed in the light theme's inks in both themes) sits on the page's ground. In order:

1. **The first screen:** the question, one sentence and the search on the left; on the right, **the papers for** one watch as a sheet of paper, tilted a little, its photograph tipped in over the top corner with its credit, then its archetype, its seven-score profile and how to read it. Buttons above the sheet switch between the watches that have their own photographs (`WATCH_PHOTOS`); without script the first stays. The search suggests watches as the reader types, from the same list and script as the header search. Below 1024px the question and search come first and stay on the first screen (`phone.check.ts`).
2. **Every watch gets its papers:** a full-width movement photograph with two lines, and six paper slips of real records (one per archetype, settled evidence first) standing along its foot at different heights, each printed like a receipt: the watch, its archetype, a line and a small bar per score, and its count of sources. On a phone the slips scroll sideways.
3. **Archetypes:** two columns. On the left the word set to fill its column, one line (from buying nearly everything in to making nearly everything; "none is better than another"), held in view while the list scrolls past. On the right the eight on a sheet of the same paper, every other entry a tone darker like a ledger, in the methodology's order; each shows its name, seven small marks for the most common score its records show per part (`PatternStrip mini`; hidden below 640px) and its count, and opens in place. The sheet's last line, set like an entry, links to all eight explained.
4. **The back of the papers:** a full-width band of the same paper that runs into the footer: the counts of watches, makers and suppliers, and sources set large, then the no-paid-placement and AI note with the provisional count, and the links to open data, corrections and the project; an engine-turned guilloché plate fills its right side (below it on a phone).

The design sheet's "curtain" footer was not taken: it would change the footer on every page. No video: the site has no clip of its own.

### 5.2 Records (Index)

**Concept:** a working instrument for comparing records. The filters are precise, the table is dense but calm, and sorting never offers anything that looks like "best".

```
┌───────────────────────────────────────────────────────────────────┐
│ nav                                                               │
├───────────────────────────────────────────────────────────────────┤
│  Records                                         (display)        │
│  56 watches, each profiled by model, reference or production      │
│  route. (lead)                                                    │
├──────────────────┬────────────────────────────────────────────────┤
│ Filter (sunk     │  38 of 56 records        Sort: [Brand A–Z ▾]   │
│ plate, sticky)   │                          (Brand, Model, Years)  │
│                  │ ┌─────────────┬──────────┬───────────────┬─┬──┐ │
│ Search           │ │Brand  Model │MA…PD     │Classification │C│Yr│ │
│ [ Shapiro     ]  │ ├─────────────┼──────────┼───────────────┼─┼──┤ │
│                  │ │J.N. Shapiro │[5][5]…   │Integrated     │A│23│ │
│ Dimensions       │ │Resurgence   │          │Manufacture    │ │– │ │
│ MA  min[0▾] max[5▾]│ ├─────────────┼──────────┼───────────────┼─┼──┤ │
│ MM  min[0▾] max[1▾]│ │Fleming      │[4][0]…   │Design-led     │B│  │ │
│ …   ☐ include U  │ │Series 1     │          │Établisseur    │ │  │ │
│                  │ │ ⚑ provisional (gilt mark + word)           │ │
│ Classification   │ └─────────────┴──────────┴───────────────┴─┴──┘ │
│ ☐ Integrated M.  │                                                │
│ ☐ Design-led É.  │  Each row is one link to the record.           │
│ …                │                                                │
│ Confidence       │                                                │
│ ☐A ☐B ☐C ☐D      │                                                │
│ Ownership        │                                                │
│ ☐ Independent    │                                                │
│ ☐ Group-owned    │                                                │
│ Scale  [Any ▾]   │                                                │
│ [Clear filters]  │                                                │
└──────────────────┴────────────────────────────────────────────────┘
```

- **Column order:** model, profile, classification, confidence, years. Classification sits *after* the profile ("classification comes last").
- **Dimension range filter:** paired min/max selects per dimension, plus "include unknown (U)". This is how a reader finds "MA ≥ 4 and MM ≤ 1".
- **Sort options:** brand, model, production years. There is deliberately **no sort by any score**, not even a single dimension. A reader wanting "highest MA" filters MA to 5 instead, which is a set, not a ranking.
- **Filter state** lives in the URL query, so a filtered view can be shared and cited.
- **Empty state:** "No records match these filters. Widen a dimension range or remove a classification." Button: "Clear filters".
- **Mobile:** a "Filter (3)" button opens the filters as a full-height sheet (slides up, `--d-open`). Rows become stacked items: brand (small) and model (h3), compact strip, then classification and confidence on one line.

### 5.3 Watch record

**Concept:** a provenance sheet. The judgment (classification) and the profile sit together on the left; the evidence for the measure being read fills the rest. This is the most important screen.

```
┌───────────────────────────────────────────────────────────────────────────┐
│ nav (sticky)                                                              │
├───────────────────────────────────────────────────────────────────────────┤
│ ▒ Provisional record banner (seed records only, gilt tint band)           │
├───────────────────────────────────────────────────────────────────────────┤
│ J.N. Shapiro (link)                       [Send a correction]             │
│ Resurgence (h1)                           Discuss this record (n)         │
│ Caliber: JNS-2   Made: 2023 to present    Download JSON                   │
│ ───────────────────────────────────────────────────────────────────────── │
│ Profile   Evidence   History  (section links)                             │
├─ 380px ────────────────┬─ main column ────────────────────────────────────┤
│ ┌ Profile (sticky) ───┐│┌ Summary band (plate) ──────────────────────────┐│
│ │▐MA ▮▮▮▮▮ 5 Movement▐│││ Integrated Manufacture (h2)   Evidence [A] …   ││
│ │ MM ▮▮▮▮▮ 5 Movement │││ short description             Version  3 · …   ││
│ │ EX ▮▮▮▮▯ 4 Exterior │││ right-of-reply note           Scored   v0.2    ││
│ │ …  (7 rows, links)  │││                                                ││
│ │ Not a ranking…      ││└────────────────────────────────────────────────┘│
│ └─────────────────────┘│┌ Selected panel (plate) ────────────────────────┐│
│ ┌ Specimen (sticky) ──┐││ MA 5  Movement architecture                    ││
│ │ [front ] [back  ]   │││ 5 of 5: Deep proprietary caliber…              ││
│ │ credit    credit    │││ Rationale (serif prose, 68ch)                  ││
│ │ or: Who makes it,   │││ Who makes it                                   ││
│ │ at a glance + photo │││ component · maker · relationship tag           ││
│ │ invitation          │││ Supporting / Conflicting / Context             ││
│ └─────────────────────┘││ (at least as tall as the left column)          ││
│                        │└────────────────────────────────────────────────┘│
├────────────────────────┴──────────────────────────────────────────────────┤
│ Draft under review (only with a draft)       (reading width, page edge)   │
│ History (h2): latest version, Compare, Earlier versions (n) fold          │
│ Closing note (small): the record's notes                                  │
└───────────────────────────────────────────────────────────────────────────┘
```

(The caliber name and workshop in the wireframe are placeholders for layout, not research.)

- **One grid below the header (≥1024px):** a 380px left column holding the profile picker and the specimen card, and the main column holding the summary band and the evidence. The grid ends where the evidence ends: the draft, History and the closing note run below it at a reading width (56rem) on the page's left edge, not beside the picker.
- **Header:** brand, title, details; on the right "Send a correction" (button), "Discuss this record (n)" and "Download JSON". Section links under it: Profile (only when there is one), Evidence, History. There is no separate "Use this record" section.
- **Left column:** the profile plate is the dimension picker; the specimen card sits under it, and the two stick together below the nav while the main column scrolls (only on screens at least 900px tall, so both stay whole; below that nothing sticks). Its rows link to `#evidence-mm`; the selected row is raised a tone step and its name carries the 2px ruby selection line (`aria-current`, wide screens only).
- **Specimen card, with photos** (src/lib/watch-photos.ts): front and back as square thumbnails (`object-fit: cover`, the 600px files as AVIF + JPEG); a single photo spans the card at 3:2. Never the hatched "unknown" pattern for a missing photo. Under each thumbnail a credit line: side, author, licence link, and "cropped" when the served file is cropped from the original. A thumbnail links to the 1200px file; with script it opens a native modal `<dialog>` with that file and the full credit (author, licence, "cropped and resized" or "resized", "Original" link). Esc, Close or a click outside closes it and focus returns to the thumbnail.
- **Specimen card, without photos: "Who makes it, at a glance".** Built only from the record's provenance: one row per maker and relationship (the brand first, "Not named" last), the maker linked, the relationship tag (§4.2 styles), and the parts on one line (cut with an ellipsis, the count kept). At most three rows, then "n more in the evidence"; every entry is in full in its panel. At its foot: "No licensed photo of this watch yet. Send one with a correction."
- **Main column:** first a short summary band (classification, its short description, and the right-of-reply note on the left; evidence grade, version as "3 · 17 Nov 2026", and methodology on the right), so the verdict and the picker share the first screen; then the selected dimension's panel. The panel's code ("MA 5") sits beside its name at the same size, the level line runs under both, and the body starts at the panel's own padding (no code-column indent on wide screens).
- **One panel per dimension** (EvidenceList.astro): the score and its level text, the rationale, "Who makes it" (component, maker or "Not named", relationship tag, years when dated), then supporting, conflicting and context claims.
- **Evidence folds:** supporting evidence and context start closed, as native `<details>` whose summary still says what they rest on ("Supporting evidence (3) · 2 primary, 1 secondary, last checked 17 Nov 2026"). Conflicting evidence is never folded ("Visible disputes"): it stays open with its gilt rule. Folds open in place without changing the selected dimension or the URL, browsers' find-in-page reaches text inside them, and printing opens them all.
- **Picking:** a row shows its panel with a 150ms fade (none under reduced motion), updates the URL hash with `history.replaceState`, and scrolls only when the panel's top is off screen. A URL with `#evidence-mm` selects that panel before first paint (an inline script hashed into the CSP).
- **Narrow screens (<1024px):** one column: header, profile (first, so its scores are on the first screen), summary, the photos as a compact two-up row of small thumbnails with their credits (each opens the same dialog), "Who makes it, at a glance" (records without photos), the evidence accordion, history, closing note. Tapping a profile row opens that dimension and scrolls to it; opening a panel by its heading updates the hash. "Open all" sits at the right of the h2 (phones only) and never rewrites the hash.
- **Without script** every panel shows, in order, and the profile rows are plain anchor links.
- **Drafts:** the draft's evidence is a plain accordion in the main column at every width, with no picker of its own.
- **Rationales** may cite claims by id for editors; the page drops a parenthesis made only of the record's claim ids, since the claims are shown in full below.
- **Seed records** (no claims yet): each dimension's panel reads "No evidence attached yet. This score comes from the v0.2 reference dataset." with a link to send evidence.
- **Confidence D:** no profile: the left column shows the hatched notice (§4.1) and a plain list of the seven dimension names (no bars, no scores) that picks panels the same way, and the summary band has no classification; phones show only the notice, since the accordion headings name the dimensions. Panels show no score: the heading carries the dimension code and name, and the level line reads "No published score" (never "MA 0" or "0 of 5"). Each panel still carries its rationale, "Who makes it" entries and evidence.
- **Compare versions:** a simple two-column view of the 7 rows for version N and version N−1, with changed rows marked by a gilt left rule, and the change note above.

### 5.4 Methodology

**Concept:** the handbook as a stable reference document, readable start to finish and linkable by section.

```
┌───────────────────────────────────────────────────────────────────┐
│ nav                                                               │
├──────────────┬────────────────────────────────────────────────────┤
│ Contents     │ Methodology                       Version [v0.2 ▾] │
│ (sticky)     │ Published October 2026. Changes need a version     │
│ Why FALK     │ bump; earlier profiles keep their original version.│
│ Rules        │                                                    │
│ Dimensions   │ Foundational rules                         (h2)    │
│  MA … PD     │ Model first                                (h3)    │
│ Provenance   │ Score an exact reference, generation or production │
│ Confidence   │ route whenever possible. (prose)                   │
│ Classific.   │ Unknown is not zero                                │
│ How to use   │ …  (rules are named, not numbered: not a sequence) │
│ Changelog    │                                                    │
│              │ Movement architecture (MA)                 (h2)    │
│              │ Who is responsible for the caliber's mechanical    │
│              │ architecture and engineering? (lead)               │
│              │  0  Stock third-party caliber                      │
│              │  1  Cosmetic/custom specification                  │
│              │  …  (numbered: the 0–5 levels ARE an ordinal scale)│
│              │  5  Deep proprietary caliber engineering…          │
│              │  each level shows its segment swatch (▮▮▯▯▯)       │
│              │ …                                                  │
│              │ How to use the FALK Index                  (h2)    │
│              │  1 Identify the exact watch…  (numbered: real      │
│              │  2 Build the provenance sheet…  sequence of steps) │
└──────────────┴────────────────────────────────────────────────────┘
```

- All text is rendered from `methodology/v0.2.yaml`, so the site and the data can't disagree.
- Each level row shows its swatch from the level ramp, which teaches the strip's visual language.
- Classifications are a definition list: name (h3), definition (prose), then "Records with this classification (n)" as a link to the Records page pre-filtered.
- **Mobile:** contents collapse into a "Jump to section" select at the top.

### 5.5 Brand

**Concept:** a directory page that collects records but never summarizes them into a brand verdict.

```
┌───────────────────────────────────────────────────────────────────┐
│ Christopher Ward                                (display)         │
│ Ownership: Independent   Country: United Kingdom                  │
│ Website: christopherward.com                       (dl, small)    │
│                                                                   │
│ FALK profiles describe individual watches. This page lists them;  │
│ it does not score the brand. (small, ink-2)                       │
├───────────────────────────────────────────────────────────────────┤
│ Records (2)                                        (h2)           │
│ The Twelve        [0][0][0][0][0][2][3]   Contract / Microbrand  A│
│ C1 Bel Canto      [3][1][0][0][1][3][5]   Design-led Établisseur A│
├───────────────────────────────────────────────────────────────────┤
│ Suppliers and partners named in these records      (h2)           │
│ Sellita (movement base)   linked organization pages               │
└───────────────────────────────────────────────────────────────────┘
```

(The Sellita entry is placeholder content for layout.)

- Records use the same row pattern as the Records page, with compact strips.
- The handbook's point about one brand covering several production routes (the Shapiro example) is made visible: when a brand's records differ, its compact strips stack directly, with no averaging.

### 5.6 Organization / supplier (Phase 4, F14)

This uses the same template as Brand, but leads with "Where this organization appears":

```
Kenissi                                       (display)
Movement manufacturer. Part-owned by the Rolex/Tudor group.
───────────────────────────────────────────────
Where Kenissi appears                          (h2)
Movement manufacturing
  Tudor Black Bay 58 (MT5402)       [In-group]
  …other brands                      [External specialist]
```

(The ownership line is placeholder layout copy; the real text comes from the organization record and its claims.)

Entries are grouped by dimension (area), and each shows the relationship tag, since the same supplier can be in-group for one brand and external for another.

### 5.7 Sources

```
Sources                                        (display)
Every claim on this site links to one of these. Primary sources come
from the manufacturer, workshop or a named supplier; secondary
sources corroborate them.                      (lead)

[All] [Primary] [Secondary]     (segmented control, ruby = selected)

Rolex                                          (h3, grouped by publisher)
  A unique approach to watchmaking            Primary source,
  rolex.com/watchmaking/a-unique-approach     manufacturer statement
  Archived copy   Cited by 2 records (Submariner 124060, …)
Caliber Corner
  calibercorner.com                           Secondary source,
                                              specialist reference
```

- Grouped by publisher, alphabetical, or "Most cited" first. A publisher with one source is a tight row, not a full section. "Archived copy" links to the Wayback snapshot.
- Search, tier and order live in the URL (`?q=&tier=&sort=`), so Back and shared links keep the view.
- Every source has an anchor, `/sources/#source-<id>`. Each claim on a record links to it ("Cited by N records", or "Source entry" when only that record cites it), and the entry is ringed in ruby when arrived at. A filter that would hide it is cleared.
- The lead links to Data, and Data's "sources" figure links back here.
- **Mobile:** single column. Each publisher folds to its name and source count, with a chevron, and tapping it opens that publisher's sources. A search or tier filter opens every publisher with a match; a link to one source opens its publisher. Without script every source shows. The tier and type move under the title. The search bar scrolls with the page rather than sticking.

### 5.8 Send a correction

**Concept:** brands, watchmakers and readers are invited to argue *with evidence*. The form asks for exactly that, and nothing else.

```
┌──────────────────────────────────────────┬────────────────────────┐
│ Send a correction               (display)│ How corrections work   │
│                                          │ (sunk plate, prose)    │
│ Which record?                            │ An editor checks every │
│ [ Search records…          ▾ ]           │ correction against its │
│ (pre-filled when opened from a record)   │ sources. Accepted      │
│                                          │ changes appear in the  │
│ Who are you?                             │ record's history with  │
│ ( ) The brand  ( ) The watchmaker        │ a change note.         │
│ ( ) A reader   ( ) Other                 │                        │
│                                          │ Brands and watchmakers │
│ What should change, and why?             │ have a right of reply; │
│ [                                     ]  │ if a claim is disputed │
│ [                                     ]  │ it stays visible.      │
│                                          │                        │
│ Evidence links                           │ We don't accept paid   │
│ [ https://…                           ]  │ changes of any kind.   │
│ Add another link                         │                        │
│                                          │                        │
│ Name (optional)   Email (optional)       │                        │
│ Your email is only used to reply.        │                        │
│ It's never published.                    │                        │
│                                          │                        │
│ [Send correction]                        │                        │
└──────────────────────────────────────────┴────────────────────────┘
```

- **Validation copy** (inline, under the field, ink text with a ruby icon, focus moved to the first error):
  - "Choose the record this correction is about."
  - "Describe what should change."
  - "Add at least one link to evidence. Corrections without sources can't be reviewed."
  - "This link isn't a full web address. Start it with https://."
- **Success:** replaces the form in place: "Correction sent. An editor will review it against the sources you linked. If you left an email, you'll hear back there." Link: "Back to the record".
- **Failure (network/service):** "Correction not sent. The form service didn't respond. Your text is still here; try again, or email corrections@… with the same details."
- **Mobile:** the policy panel moves *above* the form as a short collapsible "How corrections work".

### 5.9 About

A prose page in Source Serif at a 68ch measure. The head pairs the title, lead and an "On this page" row of jump links with the figures panel used on Sources and Data: records, sources (with the archived count), criteria and the methodology version, each linked to its page. Sections, in the order a first-time reader asks:

- What FALK is (a single full strip of a real record beside it, linking to that record)
- Who publishes it: Falk Watches, LLC, its address, and that it is a watch retailer that can benefit from how brands are perceived (no brands are named); no paid placement, no paid score changes, no sponsor weighting
- How the research is done: AI researches and drafts each record; FALK Index publishes each version by hand once every quoted excerpt has been checked automatically, word for word, against its source; claims link to sources and archived copies; scores follow the methodology's level text. This must stay true to how records are actually published.
- Corrections and right of reply: one section, one button. An editor checks every correction; a disputed score that stands gets the contradicting evidence beside it. Email and the forum as other routes.
- Licence and data (Q5), linking the dataset, the sources and the code

It has no photography. Every section has an id, so it can be linked to.

### 5.10 Data

```
Data                                           (display)
The full dataset is open. Use it, check it, build on it. (lead)

Full dataset
  Download JSON (all records, provenance, claims, sources)  1.2 MB
  Download CSV (one row per record; profile, classification, confidence)
  Built 13 Oct 2026 from commit 1f2310e (link to the repo commit)

Single records
  Every record has a JSON link in the actions at the top of its page:
  /records/jn-shapiro/resurgence.json

Licence
  Data: CC BY-SA 4.0. Code: MIT. (per Q5)

Schema
  Field-by-field description (rendered from the Zod schemas)
```

The CSV includes the seven dimension columns with `U` as an empty cell plus a `ma_unknown`-style flag. There's no total column. Under the CSV excerpt, a key names each column code (`ma` Movement architecture, …). The JSON button shows the file's size, measured from the same payload. A "Citing it" note gives the build date, commit, licence and URL. The figures panel's fourth count is the criteria per record; the licence is in its own note.

### 5.11 System states

| State | Design |
|---|---|
| **404** | "There's no record at this address. It may have been renamed when a reference was split into generations." Search field and "Browse all records". |
| **Search with no results** | "No records match 'xyz'. Search covers brand, model, reference and caliber." |
| **Loading** | None needed (static pages). The Records filters run client-side on the pre-rendered table, with no spinner. |
| **JavaScript off** | Records shows the full unfiltered table (server-rendered). Evidence accordions are `<details>` elements, so they still open. The correction form posts normally. |
| **Print** | Record pages print the full strip, summary, all evidence (opened), and the URL with version number. Nav and footer are hidden. |

### 5.12 Production archetypes (`/archetypes/`)

The middle layer: the home page introduces the vocabulary, this page teaches it, the methodology defines it. A header with a movement photograph, a note that archetypes are descriptions not rankings, then a contents list beside: a side-by-side table (each archetype's most common score per measure, as compact cells), one section per archetype (summary, what it generally means, where it meets its neighbours, the formal definition quoted from the methodology, the pattern strip, up to four examples, a real photograph where one of its records has one, "Browse N records"), the Independent Watchmaker descriptor with the records that carry it, and how archetypes are assigned.

---

## 6. Principles (checklist for every screen)

1. **The profile comes first, the classification last**, in reading order and in DOM order.
2. **No shape that implies a total.** No radar charts, stacked bars, or summary rows.
3. **One hue for scores.** Darker means more internal, never "better".
4. **U looks different from 0** (hatched instead of empty) and always says "Unknown" in text.
5. **Ruby is for action, gilt is for provisional or disputed.** Neither has any other use.
6. **Evidence is one click from any score**, and every claim shows its source, tier, and the date it was checked.
7. **Plain words.** Sentence case, no marketing adjectives, no all-caps labels, no middle-dot meta strings, no arrow suffixes.
8. **The quality floor:**
   - Lighthouse accessibility ≥ 95
   - Visible focus
   - 44px targets
   - Reduced motion respected
   - Works without JavaScript
   - No horizontal scroll at 320px

---

## 7. Implementation notes

- **Styling:** plain CSS with the custom properties above, in `src/styles/tokens.css`. Components are Astro components (`ProfileStrip.astro` with `size="full" | "compact"`, `ClaimEntry.astro`, `RelationshipTag.astro`, `ConfidenceMark.astro`, `ProvisionalBanner.astro`).
- **Fonts:** `archivo-variable.woff2` and `source-serif-4-variable.woff2`, self-hosted, `font-display: swap`. Preload Archivo only, since it's used above the fold.
- **The strip's numerals** use `font-variant-numeric: tabular-nums` and `font-variation-settings: "wdth" 62`.
- **The `--pattern-unknown` hatching** must keep a 3:1 contrast against the surface in both themes (WCAG non-text contrast). Check it in the CI Lighthouse run.
- **The one load animation** (home hero) is CSS-only (`@keyframes` with `animation-delay` per row), wrapped in `@media (prefers-reduced-motion: no-preference)`.
