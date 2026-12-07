# Ian starter kit

This kit is today's code-drawn Ian, split into the layers the app animates. Draw over it, keep the
file names, and send the folder back. Your art drops into the existing animation, which stays as it is.

## What's here

| Path | What it is |
|---|---|
| `contact-sheet.png` | All 18 costumes at a glance |
| `template/guides.png` / `.svg` | The canvas, with the arm pivot and the hoof marked over a faint Ian |
| `costumes/<id>/*.png` | One transparent PNG per layer, 1200 × 1500 px. **Replace these.** |
| `costumes/<id>/_reference.png` | All layers flattened together, for reference only |
| `costumes/<id>/svg/*.svg` | The same layers as editable vectors (they open in Figma or Illustrator) |
| `preview.html` | Open it in Chrome to see a costume's PNGs animated the way the app animates them |
| `manifest.json` | Each costume's layers, floater delays and pivot points. The build script fills this in. |

## The rules

1. **One canvas for every layer: 1200 × 1500 px, with a transparent background.** Export every
   layer at the full canvas size and don't crop anything, so the layers stack in place.
2. **Keep the pose.** Ian is a front-facing bust with the arm on the right side of the canvas raised and
   waving. The bottom edge stays at the bottom of the canvas.
3. **Keep every part inside the canvas,** including props and floaters.
4. **Keep the eyes in roughly the same place.** The blink squashes the eyes around their own
   center. If you move them a lot, tell us and we'll re-measure.
5. **No logos on Ian or his costumes.** He's always happy.

## The layers (back to front)

| Layer | What goes on it | How it moves |
|---|---|---|
| `float-1`, `float-2`, … | One floating prop per file (gears, `?` marks, sparkles). These sit **behind** Ian. | Each drifts up 14 px and tilts ±4° on a 3.6 s loop, with a stagger |
| `back` | Anything behind his body, such as a cape. Only some costumes have one. | Bobs with the bust |
| `body` | Ian himself (body, horns, ears, head, face, beard) plus the costume's jacket, straps or armor. **Leave the eyes off.** | The whole bust bobs 8 px on a 3.2 s loop |
| `eyes` | The eyes only | Blinks: squashes to 10% height for about 100 ms every 4.6 s |
| `head` | Hats, glasses, headbands. Anything that has to sit **over** the eyes goes here. | Bobs with the bust |
| `arm` | The raised arm, its sleeve, the hoof **and** the prop it holds, together | Waves: rotates 7° around the **arm pivot at (822, 1146) px** (274, 382 in the 400 × 500 grid) on a 2.4 s loop |

The hoof is at (1002, 786) px. Draw held props around it.

If a costume doesn't need a layer (`back`, `head` or a floater), leave that file out. To add a floater,
add `float-N.png`.

There's no separate silhouette art. The drumroll's violet silhouette is made from `plain` automatically.

## The 18 costumes

| id | Costume |
|---|---|
| `plain` | Plain Ian (the cover; also the source of the drumroll silhouette) |
| `pipelinepro` | Pipeline Pro (archetype, Stream) |
| `edgeranger` | Edge Ranger (archetype, Edge) |
| `datasleuth` | Data Sleuth (archetype, Search) |
| `tokentamer` | Token Tamer (archetype, AI) |
| `titan` | Telemetry Titan (archetype, Detect) |
| `packrat` | Pack Rat (callout) |
| `inquisitor` | Inquisitor (callout) |
| `uinerd` | UI Nerd (callout) |
| `inspector` | Inspector (callout) |
| `edgelord` | Lord of the Edge (callout) |
| `bleating` | Bleating Edge (callout) |
| `speedy` | Speedy Searcher (callout) |
| `conductor` | Data Conductor (callout) |
| `hoarder` | Data Hoarder (callout) |
| `aiagent` | AI Agent (callout) |
| `apps` | App Enthusiast (callout) |
| `botbuddy` | Bot Buddy (callout) |

## Checking your work

Overwrite a costume's PNGs in `costumes/<id>/`, then open `preview.html` in Chrome and pick the
costume. Tick **Show pivots and frame** to see the arm pivot, the blink center and each floater's
center. The floater and eye centers come from the starter art. If you move a floater a long way,
its tilt center will be off in the preview; we'll re-measure when we wire your art in.

## Sending it back

Send the `costumes/` folder with your PNGs, using the same names, plus your source file (Figma,
PSD or Procreate) with matching layer names.
