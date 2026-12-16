# Ian art swap: the design team's PNGs replace the code-drawn rig

Date: 2026-12-16. Status: approved by the owner, 2026-12-16. Amends `2026-12-04-cribl-wrapped-design.md` (the main design doc); where they differ, this doc wins for Ian's art and motion.

## Intent

The Cribl design team delivered finished art for Ian: 18 PNGs in `inspiration/design-team-2026-12-16/`, one per callout (12), one per archetype (5) and a plain Ian. They don't follow the starter kit or the code-drawn rig; the owner wants them used **as delivered**, replacing the code-drawn Ian everywhere he appears. Ian must keep **energy** (owner): the swap must not leave him a static sticker.

## Goals

- Every place Ian appears uses the design team's art: the cover (plain), the 12 callout pages, the drumroll (silhouette of the user's archetype, already decided in the main doc, 2026-12-16), the closing recap (archetype) and the share card.
- Ian feels at least as lively as today's rig, using motion of the whole image plus effects around him.
- The app stays light: the shipped art totals about 3 MB or less.
- Swapping in a revised PNG later is a file replacement, not a code change.

## Non-goals

- Blinking, waving props or any motion of Ian's parts (that needs layered art; see Later).
- Editing, recoloring, cropping or retouching the art.
- Changing slide layout, copy, rules or which slides show Ian.

## Anti-goals (failure even if it works)

- Ian sitting still on a callout page after he lands.
- A box, halo rectangle or white fringe behind Ian on any slide or the share image.
- The drumroll silhouette showing the costume's colors or details.
- A share image that fails or comes out without Ian because the browser refused to draw the PNG.
- Motion that ignores reduced motion or the pause control.

## Constraints

- **Opaque origin.** The iframe sandbox has no `allow-same-origin` (APP_DEFINITION.md), so the page's origin is `null` and every asset URL is cross-origin to it. A plain `<img>` displays fine. But **CSS `mask-image` fetches its image in CORS mode, and drawing a cross-origin image onto a `<canvas>` taints it**, so `toBlob` fails. Today's share card works only because Ian is an SVG turned into a `data:` URL. Whatever the silhouette and the share card use must be proven in the live preview, which runs in the same sandboxed iframe on the real Leader (the author's call). Installed mode is checked at release, from `main`, per the release process; no throwaway packages from this branch. Today's share card already draws a `data:` SVG onto a canvas in installed mode, so `data:` images are the first choice.
- Ian's spot is 4:5 (`viewBox 0 0 400 500`) and up to 500 CSS px wide (`--ian-w`); the art is also 4:5, so layout is unchanged. `Pipeline Pro` and `Plain Ian` are 2500×3125, the rest 1200×1500; same shape.
- All art has transparent backgrounds (checked).
- The delivered art is a **full-body goat seen from the side**, not the front-facing waving bust the main doc describes. Some images have extras painted in: Bleating has a ground shadow and "BAAAA" lettering, Telemetry Titan stands on a fountain, and App Enthusiast and Inspector have shadows and Data Sleuth a magnifying glass on the floor (the last three found in the live-preview check, 2026-12-16). Edge Ranger also has a shadow under his boots, and was the one image delivered on a **solid white background**; with the owner's approval (2026-12-16) the background was removed by script. The edited copy is `inspiration/design-team-2026-12-16/edits/Edge Ranger.png`, the original is unchanged, and the asset script uses an edit in `edits/` in place of its original (see the README there). The asset script and a test fail if any shipped image has a non-transparent corner.
- Motion follows the existing system (`motion.css`, `ian.css`): idle loops carry `.loop` (pause freezes them, reduced motion never starts them), loops pause off-slide, the incoming Ian cross-fades with the outgoing one.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Animate the whole image, plus effects around him: a squash-and-stretch landing, a continuous bounce and sway, a periodic "big move", sparkle bursts | No blinking or waving; works with any image, today, and survives art revisions |
| B | Cut each PNG into parts (head, prop, body) and animate the parts | Brings back blink and wave, but 18 images cut by hand, fragile at outlines and baked-in extras, redone on every revision |
| C | Ask the design team for animation-ready files (layered SVG, Lottie) | Best result, but depends on their time; can't be built today |

**Picked: A (owner, 2026-12-16).** C stays open as a later upgrade: the slides won't care where the motion comes from.

## Decided

### Art in the app (the author's calls)

- Originals stay in `inspiration/design-team-2026-12-16/`, committed, as the source of truth. The main doc's rule "never import from `inspiration/`" gets this folder as an exception, the same way as the official logos: a script derives the shipped files from it.
- A repeatable script (`scripts/ian-art/build.mjs` or similar) writes `src/assets/ian/<costume-id>.webp`: 1000 px wide (2× the largest display size), WebP via `cwebp` (installed on the build machine; no new npm dependency), alpha kept. File names use the app's costume ids (`packrat`, `bleating`, `titan`, `plain`…), mapped from the delivered names (`Packrat.png`, `Bleating.png`, `Telemetry Titan.png`, `Plain Ian.png`…). The generated files are committed, so a build doesn't need `cwebp`.
- The code rig goes: `src/art/costumes/` (archetypes, callouts, parts, paint) and the SVG body in `Ian.tsx`. `ianLabel`, `CALLOUT_NAMES`, the `Costume` type and `isCostume` stay (moved if their file goes). The `Costume → image` map is a full record, so a missing image fails `tsc`, as the costume map does today.
- `<Ian costume label variant>` keeps its props, so `Cover`, `Callout` and `Recap` barely change. It renders the image (one accessible image with the label, as today).
- **Labels** stay as they are, except plain Ian's: "Ian the goat, waving hello" describes a wave the new art doesn't have, so it becomes "Ian the goat" (the author's call).

### The drumroll silhouette

- Made from the archetype's own image, including anything painted into it (Titan's fountain is part of his outline), filled with the fixed violet (`--ian-sil-fill`), with today's glowing edges, tremble and floating "?" marks. Drumroll takes the archetype (its no-props rule and test change on purpose).
- Because of the opaque origin, the mask image must be one the browser will use without CORS, for example a `data:` URL of the image (Vite `?inline`, loaded only for the five archetypes), or a filter-based fill on a plain `<img>` (for example `brightness(0)` plus a violet tint). The builder picks one and proves it in the live preview and in installed mode.

### Motion (approach A)

All of it is whole-image motion (translate, rotate, scale, squash) on wrappers around the image, plus separate effect layers. Timings and sizes are tokens in `motion.css`, like today's.

- **Entrance:** springs in with a squash-and-stretch landing (squashes on touchdown, overshoots, settles). Keeps today's cross-fade timing from the click.
- **Idle, always on while the slide shows:** a bounce with a little sway and tilt, faster and bigger than today's bob (about a 1.6–2 s cycle).
- **Big move, every few seconds (about 5–7 s):** a short, larger action. A default (a hop with a wiggle) for everyone; each callout may get its own. Proposed, the owner may change:

| Ian | Big move |
|---|---|
| Speedy Searcher | dashes forward and snaps back, speed streaks |
| Bleating Edge | lunges forward and shakes, no vertical leap (ground shadow) |
| Lord of the Edge | a proud rise and pose |
| Data Conductor | sways side to side, on the beat |
| Bot Buddy, AI Agent | a quick lean in and pop |
| Telemetry Titan (recap) | a glow pulse with a slight swell, no hop (fountain) |
| App Enthusiast, Inspector, Data Sleuth, Edge Ranger | a glow pulse in place, no hop (ground art) |
| All others | default hop and wiggle |

- **Art with a ground element (the author's call):** Telemetry Titan (fountain), Bleating Edge (ground shadow), App Enthusiast, Inspector and Edge Ranger (shadows) and Data Sleuth (magnifying glass on the floor) never hop or bounce up and down, so the painted fountain, shadows and floor objects stay put visually. App Enthusiast, Inspector and Data Sleuth were added to this group in the live-preview check, and Edge Ranger with his background fix (2026-12-16); their big move is a pulse in place. Their idle is a sway, tilt and gentle squash; their big moves stay in place. Each image's allowed motion lives in one per-costume table next to the image map.
- **Sparkles:** a burst in the slide's palette colors pops when he lands. A few sparkles keep drifting around him while the slide shows. They're drawn as separate light shapes behind and around him, never a box.
- **Drumroll:** tremble, glow and "?" marks as today (no bounce, no big move, no sparkles: suspense, not party).
- **Recap:** the springiest entrance and a bigger burst, timed with the name reveal; then idle and big moves like a callout.
- **Cover:** plain Ian, entrance, idle and the default big move.
- **Reduced motion:** Ian still, no sparkles, no big moves. **Pause:** everything freezes (`.loop`).

### Share card

- Draws the recap's archetype image directly, not a clone of an SVG. It must use an image the canvas may read (a `data:` URL, as above), so `toBlob` works. No sparkles on the card.
- Size rules on the card (Ian between 170 and 330 px wide) stay.

### Main doc updates (part of this work)

- **Art plan:** the code rig becomes the design team's PNG art; the "no logo chest marks" line is superseded (the delivered art has a chest mark, kept as delivered, owner 2026-12-16); the `inspiration/` rule gains the exception above.
- **Callout table and archetype costume table:** the costume column describes the delivered art (for example AI Agent: trench coat and sunglasses; Telemetry Titan: cape and fountain).
- **Callouts intro:** "Ian bobs, waves his prop and blinks" becomes the motion above.

## Left to the builder

- The silhouette and share-card technique under the opaque origin (above), proven in both modes.
- Exact keyframes, easings and amplitudes, within the feel above; check them on the live preview.
- Sparkle shapes and counts (lightweight CSS or SVG; no new library).
- Build order (the author's call): the default idle and big move for every Ian first, then the per-callout big moves as their own later tasks, each checked on the live preview.
- Test updates: the rig tests in `Ian.test.tsx` give way to tests that every costume has an image, labels are unchanged (plain Ian's as above), the drumroll shows the right archetype's silhouette and no color, reduced motion and pause stop all loops.

## Later

- Approach C: if the design team supplies layered files, blink and wave can return without touching the slides.
