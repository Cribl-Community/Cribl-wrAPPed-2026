# Cribl Wrapped 2026: Motion brief

Draft, 2026-12-05, for owner review. The starting values come from the prototype the owner approved (`src/prototype/prototype.css`). The design doc governs what moves; this brief governs **how**, so every slide feels like part of one story. Timings are targets; the builder may tune them by about ±20%, but should change them everywhere at once, through shared tokens.

## Principles

1. **Arrive with energy, leave fast.** Builds are staggered and a little springy. Exits are quick, with no stagger, so the next slide never waits.
2. **One hero per slide.** The big number or title moves most. Everything else supports it, smaller and later.
3. **Motion means something.** Numbers roll because they are counts. Letters rise because they are being revealed. Nothing moves only to fill time.
4. **The background breathes; the foreground acts.** The shader and sheen drift slowly and endlessly. Foreground motion runs once per arrival, except Ian's idle loop.
5. **Every animation has a still version.** Under reduced motion or the pause control, each element shows its final state.

## Shared tokens

| Token | Value | Use |
|---|---|---|
| `ease-out` (main) | `cubic-bezier(.2, .8, .2, 1)` | Text reveals, number rolls, most entrances |
| `ease-letters` | `cubic-bezier(.2, .85, .25, 1)` | Letter-by-letter hero titles |
| `ease-spring` | `cubic-bezier(.2, .9, .3, 1.35)` | Ian's entrance, small overshoot |
| `ease-pop` | `cubic-bezier(.3, 1.5, .5, 1)` | The pop when a number lands |
| `ease-exit` | `cubic-bezier(.55, 0, .75, 0)` | All exits (accelerate away) |
| `dur-word` | 750 ms | One word rising into view |
| `dur-letter` | 850 ms | One letter of a hero title |
| `dur-number` | 1500 ms | Odometer roll |
| `dur-block` | 700–800 ms | A stat or block fading up |
| `dur-exit` | 380 ms | Any exit |
| `stagger-word` | 55 ms, after a 120 ms lead | Between words in a line |
| `stagger-letter` | 32 ms, after an 80 ms lead | Between letters in a hero title |
| `stagger-digit` | 110 ms, after a 150 ms lead | Between odometer digits |
| `build-budget` | about 2.5 s | The whole slide is settled by then |

## Recipes

| Element | Entrance | Notes |
|---|---|---|
| **Eyebrow / label** (Space Grotesk) | Fade and rise 16 px, `dur-block`, first in the order | Sets context before the hero |
| **Body line** | Word mask reveal: each word rises from 110% inside a clip, `dur-word`, `stagger-word` | Highlight words (teal "built", violet "moved", kumquat "tamed") reveal with their line, then sheen |
| **Hero title** (callout names, cover year) | Letter mask reveal: each letter rises from 115% with an 8° tilt, `dur-letter`, `stagger-letter` | Gradient sheen starts after the reveal |
| **Big number** | Odometer: each digit strip rolls to its value, `dur-number`, `stagger-digit`, then a single pop (1.14 → 0.97 → 1) | Scramble (random digits settling) is the alternative for short values like percents; pick one per slide, never both |
| **Stat grid** | Each stat fades up 16 px, `dur-block`, staggered about 80 ms | Numbers inside roll only if they're the slide's hero |
| **Lists** (Top 5, explore) | Each row slides in from −16 px, 500–600 ms, staggered about 70 ms | |
| **Product logos** | Official lockups; fade and scale from 0.9, staggered about 60 ms, used products first | Unused products stay dim (about 22%, grayscale) |
| **Ian** | Springs in: from 40 px lower, 0.8 scale, −6° tilt, 900 ms, `ease-spring` | Then the idle loop starts (below) |
| **Drumroll** | Eyebrow, then "Who were you this year?" letter reveal; Ian's glowing silhouette trembles (0.12 s shake) while "?" marks float (2.6 s, staggered) and the "Drumroll, please…" dots bounce | Reveals nothing; fixed violet palette |
| **Recap card (the reveal)** | "You were a…", the archetype name letter reveal while Ian springs in, "Level N" pops (about 1.1 s), then the trail (reached stops lit, the next stop pulsing faintly), bright spots, badges last | The share button appears only after the build |

**Order within a slide:** eyebrow → hero (title or number) → body line → supporting stats or lists → Ian or marks. The next step starts about 150–250 ms after the previous step begins, not after it ends.

## Idle loops (the only endless motion)

| Loop | Value |
|---|---|
| Shader drift | Slow; color shifts toward the slide's palette over about 1.2 s when the slide changes |
| Text sheen | 5–8 s linear, a full gradient pass; numbers 6 s, highlight words 5 s, titles 7–8 s |
| Ian bob | 3.2 s, 8 px up and down |
| Ian wave (prop arm) | 2.4 s, 7° |
| Ian blink | Every 4.6 s, about 100 ms |
| Floating props | 3.6 s, 14 px with 8°, offset per prop so they don't sync |

The **pause control** stops all of these. Reduced motion never starts them.

## Background visuals (owner, 2026-12-05)

Many stat slides get a simple background visual behind the big number. Ingested and Reduced set the style; the owner approved it as built in the prototype (`src/prototype/Backdrops.tsx`) after asking for it a bit quieter.

**Rules:**
- **No markings:** no axes, ticks, gridlines, labels, numbers or legends. It's decoration, hidden from assistive tech.
- **Real shapes, when it's a graph:** a graph's shape comes from the customer's real data (for example running totals of weekly volume), never an invented or idealized curve. A running total always climbs, so growth visuals go up and to the right honestly. Slides whose stats are counts rather than a series get an illustrative motif instead (for example hoofprints), which must not look like a chart.
- **Quiet:** it sits behind the text at about 60% opacity, in the lower part of the slide, fading in from the left and out at the right edge, clear of the slide dots. Lines are 3 px with a soft blur glow; fills are gradients that fade downward. The hero number and text always win; body text gets a soft dark shadow where a line passes behind it. **Gradient highlight words are the exception:** their letters are see-through, so a text-shadow shows through them as black (found 2026-12-05 on the AI slide). Give them a glyph-shaped `drop-shadow` filter instead.
- **Brand colors only:** the slide's palette, with white for a secondary line.
- **Motion:**
  - a single left-to-right wipe reveals line and fill together (2.2 s, `cubic-bezier(.45,.05,.25,1)`, after a 250 ms lead);
  - a glowing end dot lands as the wipe finishes, then pulses gently (2.4 s, to 1.25×);
  - once built, the whole visual drifts very slowly (9 s, 10 px);
  - it un-builds in 300 ms with the rest of the slide;
  - with reduced motion or the pause control, it shows finished and still.
- **Hidden when there's too little data** (fewer than 3 points).
- **Dots stay round:** markers are placed in HTML over the stretched SVG, not drawn inside it.

**Set so far:**

| Slide | Visual |
|---|---|
| Ingested | Running total of weekly data in: one cyan line with a fill under it and an end dot |
| Reduced | Running totals of data in (faint white line) and data out (cyan line); the violet band between them is the data saved; an end dot on each |
| Top 5 | The real top-5 source volumes (destinations if there are no sources) as five faint kumquat bars rising from the bottom right, biggest first, heights linear in bytes so small sources stay honest stubs. Bars rise one at a time (140 ms apart); the tallest gets the pulsing end dot. Hidden with fewer than 3 rows. **Data-driven** |
| Footprint | Ian's cloven hoofprints walking left to right along the bottom, alternating feet, toes facing the direction of travel. Older prints are fainter; prints step in one at a time (170 ms apart) with a small pop, and the last one glows and pulses. **Illustrative, not data-driven** (the footprint stats are counts, not a series) |
| What you built | A train of four meshing gears in the lime outline style, low on the right and running off the slide's edges. Gears pop in one at a time, then **turn slowly the whole time the slide is shown** (a 24-tooth gear turns once a minute; speeds follow tooth counts, neighbours turn opposite ways) and stop when it leaves. Illustrative |
| AI assistant | A friendly outline robot (lime, teal antenna) low on the right with a chat bubble. It pops up, then while the slide is shown it bobs (3.2 s), blinks (4.6 s), waves (2.4 s), and three dots "type" in the bubble. Still under reduced motion. Illustrative |
| Still to explore | An outline rocket (kumquat, cyan flame) low on the right, tilted toward the top right. It lifts in from below, then while the slide is shown it hovers (3.6 s), the flame flickers, exhaust puffs drift away and faint star streaks pass by. Still under reduced motion. Illustrative |
| Search & Lake | Four rows of faint dashes (log lines) along the bottom; a cyan magnifying glass glides slowly back and forth over them (16 s across and back, gentle bob). Inside the lens the lines are 1.6× bigger and brighter, and a few hidden ones light up in kumquat ("found it"). Moves only while the slide is shown; still under reduced motion. Illustrative |

## Exits and returns

- A slide un-builds when it is under about 8% visible: everything drops out together in `dur-exit` with `ease-exit`, with no stagger.
- **Exits are their own animation, never "switch the entrance off".** Turning off an element's entrance animation makes it jump straight to its hidden state, which reads as a pop (found 2026-12-05: Ian vanished in one frame between callout pages, leaving a gap before the next Ian arrived). Ian now has an exit animation: about 420 ms, lifting 30 px, scaling to 0.92, a slight tilt and fading out. It uses `ease-out` (a fast start), so he clears quickly; only when the next slide also shows Ian does it use the slow-start `ease-exit`, so the page scroll carries him off while the incoming Ian fades in and the two cross-fade with no gap (rulings R35, R37; `src/art/ian.css`).
- Coming back to a slide replays its full build.
- A build starts when about 25% of the slide is visible, while the page is still moving, so it feels instant.

## Reduced motion and pause

| Element | Reduced motion | Pause control |
|---|---|---|
| Text reveals, stats, lists | Shown in final state, no movement (a 150 ms fade is acceptable) | Builds still run; only loops stop |
| Numbers | Final value, no roll or scramble | Unaffected (they run once) |
| Sheen | Static gradient | Frozen |
| Shader | Single still frame | Frozen |
| Ian | Still, no entrance or idle loop | Idle loop frozen |
| Page moves | Jump, no smooth scroll | Unaffected |

## Don'ts

- Don't stack two hero animations on one slide (for example a rolling number and a letter-reveal title fighting for attention).
- Don't use bounce on exits or on text; spring is for Ian and the number pop only.
- Don't animate layout properties (width, height, top, left); use transform and opacity only.
- Don't keep a slide's build running longer than `build-budget`; a fast scroller should never land on a half-built slide for long.
- Don't let screen readers read split letters or rolling digits (see the design doc's accessibility section).
