# Project Boki site redesign (live at / and /hunters/)

## Concept

The site is dressed in Glass's UI pack, "Project Arcanepunk, direction III Hard Light" (12-05). Everything below is lifted from her pack (`gate1/d3_*.html`, `fx_page.js`, `assets/`), not redrawn from a description. The Hunter art is the 12-05 splash picks and bust cutouts in `img/` (the owner asked at 08:02Z for the redesign to be built around the new splashes), shown whole and never darkened; her chrome sits beside them.

## Page map

| Page | Path | Built after her page |
|---|---|---|
| Home | `/` | Lobby: eyebrow + blackletter mark top left, the PLAY bar (here the sign-up), key hints, art on the right |
| Hunters | `/hunters/` | Roster grid: 15 cards, slanted art with a pink edge, diamond portrait, name slab wipes on at hover |
| Hunter | `/hunters/<id>/` | Roster: name in the acid slab, role in pink italic, KIT list with key caps, art in the wedge, A/D style hints (arrow keys and Esc work) |
| Bokidex | `/bokidex/` (live page, untouched) | Linked from the nav, the Boki wall button and the footer |

Home, top to bottom: hero, tick band, 01 Roster stage + diamond rail, gameplay footage, 02 heist on her bone paper sheet, 03 Boki wall on diamonds, 04 the two pillar pictures, 05 closed beta over the aurora, 06 FAQ as her settings rows beside Bubblisk, footer.

Roster stage size: one CSS variable, `--hz` (top of `css/glass/site.css`), zooms every Hunter picture, its light and its effects together from the top-right corner (heads and raised weapons never leave the frame; the legs and the empty left of the splash are what get cropped). 1.15 = bigger (shipped), 1.3 = biggest (Grimble's cape reaches the name slab, Sable's blade leaves the bottom edge). On PC the picture area is the window height under the bar (capped at 66vw) and runs behind the text column; on a phone `--hz` adds to the taller picture box instead of scaling (the splash already fills the width). Change the one value, rebuild, bump `V` in build.py.

On a PC window (900 px and up) the Hunter rail lies over the bottom of that stage on a soft dark fade (`.roster .rail-row` in `css/glass/site.css`, sizes from `--dia` and `--railh`), so the big picture and the rail are on screen together at 1920x1080 and 1366x768; the name block keeps clear of it (`padding-bottom: var(--railh)`). Phones keep the rail under the buttons.

## Tokens (from her `:root`)

| Token | Value | Use |
|---|---|---|
| `--bone` | `#F1E9DC` | Text, frames, key caps |
| `--acid` | `#E8FF2A` | Slabs, buttons, the chosen row, unread diamonds |
| `--ink` / `--night` / `--pen` | `#090A1E` / `#0C0616` / `#14122B` | Grounds, text on acid and paper |
| `--pink` | `#FF2A78` | Art edge line, role word |
| `--blue-2` / `--violet` | `#1B2063` / `#34104F` | Brush strokes behind titles, diamond grounds |
| `#4B4874` | her mono colour | Hidden Boki diamonds |

## Type (Google Fonts, her four)

| Role | Font |
|---|---|
| Page and section titles, lockup | Grenze Gotisch 800, filled with her bone paint texture (`background-clip:text`) |
| Names, menu, buttons, steps, FAQ questions | Big Shoulders Display 700 / 900, uppercase |
| Eyebrows, key caps, labels, body | Barlow Condensed 500 / 600 (eyebrows at .6em letter-spacing) |
| Role lines, taglines, kit lines, captions | Cormorant Garamond italic 600 |

## Components

- **Slab** (`.slab .bd`): acid through her `brush3` mask, her paint texture multiplied in at 50%. Names, the sign-up bar, the tick band, the current nav tab, the open FAQ row, step 2 of the heist.
- **Ink stroke**: `brush1` / `brush5` masks in deep blue behind every section title and the footer.
- **Key cap** (`.cap`): 1.5px bone border, Barlow caps. Kit keys, hint rows, inside buttons (ENTER on submit, since Enter does submit).
- **Button**: acid parallelogram (her APPLY / BUY), ink variant for the submit inside the acid bar, ghost = bone hairline box.
- **Diamond portrait** (`.dia`): bone frame, bust cutout clipped to a diamond (her party seats and store list); acid frame and an acid diamond mark on the chosen one.
- **Wedge**: the art frame with a slanted left edge and an 8px pink line (her roster spotlight). Text is checked never to cross it from 920 to 2560 px wide.
- **Grounds**: ink + her violet paint (blue-shifted on roster pages) + her dust layer in screen mode; the heist sits on her bone paper.

## Motion (her `fx_page.js` rules)

Spatial moves, hard edges, no cross-fades, 120 to 520 ms, `cubic-bezier(.16,1,.3,1)`. Rows slide in 30 px from the left with a 34 to 60 ms stagger, slabs wipe on with a clip, the art slides 48 px on arrival and on a stage swap. `prefers-reduced-motion` turns all of it off.

## Assets

`css/glass/ui/` holds her files, resized and saved as WebP: `brush1`, `brush3`, `brush5`, `dust`, `paint_b` (bone paint), `paint_v` (violet paint), `paper`. Everything else is the live site's own art: Hunter splashes, bust diamonds and kit text come from `assets/img/hunters/h/` (content-hashed) and `assets/hunters.json`; names and roles from the roster table in `assets/site.js`.

## Live content

The home page's content that is edited by hand lives in `tools/glass-site/live/`, verbatim from the pre-restyle `index.html`: `head.html` (meta, Open Graph, JSON-LD, preloads, inline head script; `<!--CSS-->` marks the stylesheet slot), `hero-picture.html`, `trailer-media.html`, `pillars.html`, `join-bg.html`, `bubblisk.html`, `faq-qa.html` (FAQ text, pricing included) and `symbols.html` (icon sprite). **Edit those, then rebuild. `index.html` and `hunters/` are generated: hand edits to them are lost.**

## Sign-up, analytics, top bar

Untouched. Pages load `/assets/signup.min.js` (sign-up, consent, PostHog, UTM, invite and claim links) and `/assets/topbar.js`, with the same ids (`hero-su`, `nav-su`, `join-su`, `consent`, `nav-join`, `join`). Only the CSS for those classes is new. `assets/style.css` and `assets/site.js` are not loaded here; the other pages still use them.

State classes set by `signup.min.js` need matching rules in `css/glass/site.css`: `html.su-signed` hides the egg offer line and the FAQ "Join the beta" button (as the live page does).

Join section layout: from 1100px the art sits on the right with a soft left edge and the form keeps a narrow left column; below 1100px the art sits above the form. Keep text off the Hunter and the deer.

## Building

```
python3 tools/glass-site/build.py   # writes index.html and hunters/
tools/minify/run.sh                 # content-hashed art names and ?v= on the .min files
```

Bump `V` in `build.py` when `css/glass/site.css` or `js/glass/site.js` changes. A new Hunter needs a focal x in `FOCAL`.

## Not carried over from the old home page

- Bubblisk's WebGL warp (tap still pops and regrows him).
- The trailer's dip-to-black at the loop point (it would be a cross-fade).

## Left out of her pack on purpose

- Her account corner (name, currency, ping, level diamond): the site has no account.
- Her isles, spires and halftone portraits: game-world art, not ours.
