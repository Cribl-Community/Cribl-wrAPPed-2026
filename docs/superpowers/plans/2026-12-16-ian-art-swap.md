# Ian Art Swap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the code-drawn Ian with the design team's 18 PNGs everywhere he appears, keeping him lively with whole-image motion and sparkles.

**Architecture:** A script turns the originals into WebP files in `src/assets/ian/`. A small art module maps each costume to its image URL, its motion and (lazily) an inline `data:` URL. `<Ian>` keeps its props but renders the image inside motion wrappers. The drumroll silhouette is a CSS mask of the archetype's inline image. The share card draws the inline image straight onto the canvas. The code rig (`src/art/costumes/`) is deleted.

**Tech Stack:** React 19, TypeScript, Vite 8 (`?inline` asset imports), CSS keyframes, Vitest + jsdom, `cwebp` (build machine only).

**Spec:** `docs/superpowers/specs/2026-12-16-ian-art-swap-design.md`. It amends `docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md`. Read both.

## Global Constraints

- Use the art **as delivered**. No editing, recoloring, cropping or retouching. The chest mark stays.
- Shipped art: `src/assets/ian/<costume-id>.webp`, 1000 px wide, alpha kept, **≤ 3 MB total**. Originals stay in `inspiration/design-team-2026-12-16/`.
- No new npm dependency. `cwebp` is used only by the asset script, and its output is committed.
- Opaque origin (sandbox has no `allow-same-origin`). The mask image and the share-card image must be `data:` URLs. A plain `<img>` may use the normal asset URL.
- No box, rectangle or white fringe behind Ian anywhere, including the share image.
- Labels stay the same, except plain Ian's: `'Ian the goat'` (was `'Ian the goat, waving hello'`).
- The drumroll silhouette shows the outline only. It uses the fixed violet `--ian-sil-fill`, with no costume color and no archetype name.
- Idle loops carry `.loop` (pause freezes them, reduced motion never starts them) and pause off-slide. Reduced motion: Ian still, no sparkles, no big moves.
- Ground costumes (`titan`, `bleating`) never move vertically: no hop, no bounce.
- Colors come from tokens (`src/styles/tokens.css`); no raw hex in `src/art`.
- Installed-mode checks wait until release from `main`. Do not run `npm run package` on this branch.
- Commit messages carry no Claude attribution (owner's global rule).

## Review Focus

1. **Share image without Ian.** If loading the inline image fails, the card must still render (Ian omitted), not throw. Test in Task 2.
2. **Cross-fade between two Ians.** Callout to callout, both `<Ian>`s are on screen at once, so nothing may depend on unique ids. Test in Task 3 (two Ians render, no duplicate ids).
3. **Pause while a big move is mid-flight.** Every animated Ian layer, sparkles included, must carry `.loop` or be a build that pause lets finish. Test in Task 3 (CSS check that every animated Ian selector is `.loop`-gated or the entrance).
4. **Reduced motion still shows Ian and the silhouette.** Hiding the sparkles must not hide the art or the mask. Test in Task 3 and Task 4 (the reduced-motion CSS hides only `.ian-sparkles`).
5. **A missing or renamed asset.** A design-team revision with a new filename must fail the build, not ship a broken image. Test in Task 1 (every costume has a file; the script fails on an unmapped or missing original).

---

### Task 1: Asset script, WebP art and the art module

**Files:**
- Create: `scripts/ian-art/build.mjs`, `src/assets/ian/*.webp` (18, generated), `src/art/costume.ts`, `src/art/ianArt.ts`, `src/art/ianArt.test.ts`
- Modify: `src/art/costumes/index.ts` (re-export `CALLOUT_NAMES`, `Costume`, `isCostume`, `ianLabel` from `../costume`; keep `COSTUMES`)

**Interfaces:**
- Produces, in `src/art/costume.ts`: `CALLOUT_NAMES: Record<CalloutId,string>`, `type Costume = CalloutId | RungId | 'plain'`, `COSTUME_IDS: readonly Costume[]`, `isCostume(v: unknown): v is Costume`, `ianLabel(c: Costume): string` (moved unchanged, except plain returns `'Ian the goat'`).
- Produces, in `src/art/ianArt.ts`:
  - `IAN_ART: Record<Costume, string>`: the asset URL, one explicit `import x from '../assets/ian/<id>.webp'` per costume.
  - `IAN_ASPECT = 4 / 5`
  - `type BigMove = 'hop' | 'dash' | 'lunge' | 'rise' | 'beat' | 'pop' | 'pulse'`
  - `IAN_MOTION: Record<Costume, { ground: boolean; move: BigMove }>`
  - `ianArtInline(c: RungId): Promise<string>`: a `data:image/webp;base64,…` URL, loaded through a per-id map of `() => import('../assets/ian/<id>.webp?inline')`, so the base64 isn't in the main bundle.

- [ ] **Step 1: Write the asset script** `scripts/ian-art/build.mjs`. It maps delivered names to ids: `Plain Ian→plain`, `Pipeline Pro→pipelinepro`, `Edge Ranger→edgeranger`, `Data Sleuth→datasleuth`, `Token Tamer→tokentamer`, `Telemetry Titan→titan`, `Packrat→packrat`, `Inquisitor→inquisitor`, `UI Nerd→uinerd`, `Inspector→inspector`, `Lord of the Edge→edgelord`, `Bleating→bleating`, `Speedy Searcher→speedy`, `Data Conductor→conductor`, `Data Hoarder→hoarder`, `AI Agent→aiagent`, `App Enthusiast→apps`, `Bot Buddy→botbuddy`. For each it runs `cwebp -q 82 -alpha_q 100 -resize 1000 1250 "<in>" -o src/assets/ian/<id>.webp`. It prints each size and the total. It exits non-zero if any mapped original is missing, if any PNG in the folder is unmapped, or if the total is over 3 MB. Run it with `node scripts/ian-art/build.mjs`, which should list 18 files with a total ≤ 3 MB. If the total is over, lower `-q` in steps of 4, not the size.

- [ ] **Step 2: Write the failing tests** in `src/art/ianArt.test.ts` (node environment):

```ts
it('every costume has a WebP in src/assets/ian, and nothing else is there', () => {
  const files = readdirSync('src/assets/ian').filter((f) => f.endsWith('.webp')).map((f) => f.replace('.webp', '')).sort();
  expect(files).toEqual([...COSTUME_IDS].sort());
});
it('the shipped art stays within 3 MB', () => {
  const total = COSTUME_IDS.reduce((n, id) => n + statSync(`src/assets/ian/${id}.webp`).size, 0);
  expect(total).toBeLessThanOrEqual(3 * 1024 * 1024);
});
it('IAN_ART and IAN_MOTION cover every costume', () => {
  for (const id of COSTUME_IDS) { expect(IAN_ART[id], id).toBeTruthy(); expect(IAN_MOTION[id], id).toBeDefined(); }
});
it('only Titan and Bleating Edge are ground art, and neither hops', () => {
  const ground = COSTUME_IDS.filter((id) => IAN_MOTION[id].ground).sort();
  expect(ground).toEqual(['bleating', 'titan']);
  for (const id of ground) expect(['hop', 'dash', 'rise']).not.toContain(IAN_MOTION[id].move);
});
it('big moves follow the spec table', () => {
  expect(IAN_MOTION.speedy.move).toBe('dash');
  expect(IAN_MOTION.bleating.move).toBe('lunge');
  expect(IAN_MOTION.edgelord.move).toBe('rise');
  expect(IAN_MOTION.conductor.move).toBe('beat');
  expect(IAN_MOTION.botbuddy.move).toBe('pop');
  expect(IAN_MOTION.aiagent.move).toBe('pop');
  expect(IAN_MOTION.titan.move).toBe('pulse');
  expect(IAN_MOTION.packrat.move).toBe('hop');
});
it('plain Ian is just "Ian the goat"', () => expect(ianLabel('plain')).toBe('Ian the goat'));
```

Also update the one existing expectation of `'Ian the goat, waving hello'` in `src/story/slides/slides.test.tsx:88` to `'Ian the goat'`.

- [ ] **Step 3: Run** `npx vitest run src/art/ianArt.test.ts`. Expected: FAIL (modules missing).

- [ ] **Step 4: Implement `src/art/costume.ts` and `src/art/ianArt.ts`** as listed in Interfaces. Point `costumes/index.ts` at `costume.ts` for the moved names. `isCostume` checks `COSTUME_IDS`.

- [ ] **Step 5: Run** `npm run check`. Expected: lint, `tsc -b` and all tests pass.

- [ ] **Step 6: Commit**

```bash
git add scripts/ian-art src/assets/ian src/art/costume.ts src/art/ianArt.ts src/art/ianArt.test.ts src/art/costumes/index.ts src/story/slides/slides.test.tsx
git commit -m "feat(art): design team's Ian art as WebP, with the costume art map"
```

---

### Task 2: The share card draws the archetype image

**Files:**
- Modify: `src/share/card.ts` (Ian section and `renderCard`), `src/share/ShareMenu.tsx`, `src/story/slides/Recap.tsx` (`share` prop), `src/App.tsx:72`
- Test: `src/share/card.test.ts`, `src/share/ShareMenu.test.tsx`

**Interfaces:**
- Consumes: `ianArtInline(c: RungId): Promise<string>`, `IAN_ASPECT` (Task 1).
- Produces: `renderCard(bg: HTMLCanvasElement | null, c: CardContent): Promise<HTMLCanvasElement>` (the `ian` parameter is gone; the rung comes from `c.archetype` through `RUNGS`, as `cardPalette` does). `ShareMenuProps = { content: CardContent }`. `RecapProps.share?: () => ReactNode`.

- [ ] **Step 1: Update the tests.** In `card.test.ts`, mock `../art/ianArt` so `ianArtInline` resolves `'data:image/webp;base64,AAAA'`. Remove the `ianSvg` helper and the `cleanIanClone` tests. Add or adjust:
  - `it('draws Ian from the archetype's inline image, never an SVG clone')`: the `drawImage` image's `src` starts with `data:image/webp`, and `ianArtInline` was called with the story's rung id.
  - `it('sizes Ian at 4:5 between 170 and 330 px wide')`: from `ianDraw(f)`, `w/h` is 0.8 (±0.01) and `170 ≤ w ≤ 330`, for the tallest-content case already in the file.
  - `it('still renders the card when Ian's image fails to load')`: `ianArtInline` rejects, `renderCard` resolves, and no `drawImage` call uses an `HTMLImageElement`.
  - In `ShareMenu.test.tsx`: `renderCard` is called with `(bg, content)`. Delete the "Ian has not mounted yet" test and the `NOT_READY` copy.

- [ ] **Step 2: Run** `npx vitest run src/share`. Expected: FAIL.

- [ ] **Step 3: Implement.** Delete `cleanIanClone`, `PAINT`, `FONT`, `IAN_PAD` and `cloneSeq`. `ianImage(id: RungId, w: number)` loads `ianArtInline(id)` into an `Image`, awaits `decode()` and returns `null` on any failure. Size Ian with `IAN_ASPECT`, keeping `IAN_MIN_W`/`IAN_MAX_W`. Drop `ian` from `ShareMenu` and `Recap` (remove the `spot` ref and its state). `App.tsx`: `share={() => <ShareMenu content={cardContent(story)} />}`.

- [ ] **Step 4: Run** `npm run check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/share src/story/slides/Recap.tsx src/App.tsx
git commit -m "feat(share): the card draws the archetype's inline image"
```

---

### Task 3: `<Ian>` renders the art, with entrance, idle, default big move and sparkles

**Files:**
- Rewrite: `src/art/Ian.tsx`, `src/art/ian.css`, `src/art/Ian.test.tsx`
- Delete: `src/art/costumes/` (whole folder)
- Modify: imports in `src/story/slides/Callout.tsx`, `Cover.tsx`, `slides.test.tsx` (`../../art/costume`); `src/story/motion/motion.css` (Ian tokens); `src/styles/tokens.css` (drop the rig paint tokens `--ian-fur` … `--ian-glass`; keep `--ian-sil-*`, `--ian-w`, `--ian-right`, `--ian-gap`); `src/story/slides/slides.css` (`--spark` per palette)

**Interfaces:**
- Consumes: `IAN_ART`, `IAN_MOTION`, `Costume`, `ianLabel` (Task 1).
- Produces: `Ian({ costume, label, className?, variant?: 'color' | 'silhouette', floaters?: ReactNode })`, the same props as today. DOM, which Task 4 and Task 6 rely on:

```
<div class="ian [ian-mono]" role="img" aria-label={label} data-costume={costume} data-move={move} [data-ground]>
  <div class="ian-sparkles" aria-hidden="true"> burst spans + drift spans (.loop) </div>   (color only)
  <div class="ian-idle loop"><div class="ian-big loop">
    <img class="ian-art" src={IAN_ART[costume]} alt="" draggable={false} />
  </div></div>
</div>
```

The entrance and exit stay on `.ian`, so the existing `ian.css` entrance and exit rules and their tests carry over. `.ian` gets `aspect-ratio: 4 / 5`.

- [ ] **Step 1: Rewrite `src/art/Ian.test.tsx`.** Delete every rig test (`fit`, `fit at the wave peak`, `word glyphs`, `Data Sleuth`, `Silhouette`, layer and prop tests, the paint-token test). Keep and adapt these tests: the label test, the entrance and exit timing tests, "no rectangle behind Ian", and "no raw hex colors in src/art". Add:
  - `it('renders the costume's image as one labelled picture')`: for every id in `COSTUME_IDS`, `getByRole('img', { name: ianLabel(id) })` has `data-costume` equal to the id, and contains an `img.ian-art` with `src === IAN_ART[id]` and `alt === ''`.
  - `it('two Ians on screen (the cross-fade) share no ids')`: render two, and no element has an `id` attribute.
  - `it('ground art never moves vertically')`: in `ian.css`, the keyframes used under `[data-ground]` (idle and `pulse`) contain no `translate` with a non-zero y.
  - `it('every Ian animation is the entrance or .loop-gated')`: each selector in `ian.css` with `animation:` other than `ian-in` targets `.ian-idle`, `.ian-big`, `.ian-tremble`, `.ian-q` or `.ian-spark-drift`, all of which carry `.loop`. The burst is a build that runs on `.arriving`/`.in`, like the entrance.
  - `it('reduced motion hides only the sparkles')`: the `[data-motion="reduced"]` rules set `display: none` on `.ian-sparkles` and on nothing else in `ian.css`.
  - `it('idle and big-move timings come from tokens')`: `--ian-idle` (1.6s–2s), `--ian-big-every` (5s–7s) and `--ian-burst` exist in `motion.css`.

- [ ] **Step 2: Run** `npx vitest run src/art src/story`. Expected: FAIL.

- [ ] **Step 3: Implement `Ian.tsx`** to the DOM above. `data-move` comes from `IAN_MOTION[costume].move`, and `data-ground` is present when `ground`. In `ian.css`:
  - Entrance: the existing `ian-in`, reshaped into a squash-and-stretch landing (scale y 0.85 / x 1.1 on touchdown, overshoot, settle).
  - Idle on `.ian-idle`: a bounce of about 10–14 px with sway and tilt at `--ian-idle`. With `[data-ground]`, a sway, tilt and gentle squash with no y translation.
  - Big move on `.ian-big`: `hop` (a hop with a wiggle) by default, and `pulse` for `[data-ground]`. Each cycle is `--ian-big-every` long and the move fills the last ~15%.
  - Sparkles: 6–8 burst spans that pop outward on `.arriving`/`.in` over `--ian-burst`, plus 3–4 `.ian-spark-drift.loop` spans. Their color is `var(--spark, var(--c-teal))`. Small star or dot shapes in CSS, never a box. Add `--spark` to `.s-callout-<palette>` (the palette's `--c-*`); the recap sets `--spark: var(--accent)`.
  - Recap: the springiest entrance and a bigger burst (`.s-recap .ian` overrides: more overshoot, burst spans travel about 1.5× farther), timed with the name reveal by setting `--ian-at` from `RECAP_STEPS.name` in `Recap.tsx`.
  - Reduced motion: `.ian-sparkles { display: none }`.
  - Remove the rig tokens from `motion.css` (`--ian-bob*`, `--ian-wave*`, `--ian-blink`, `--ian-float*` except `--ian-float-q`) and add `--ian-idle`, `--ian-big-every`, `--ian-burst`.
  - Delete `src/art/costumes/`. Until Task 4, `variant="silhouette"` renders `.ian.ian-mono` with no sparkles and the plain image under `filter: brightness(0)` inside `.ian-tremble.loop`, plus the existing glow. `Silhouette.tsx` keeps rendering plain Ian, with its "?" marks as `.ian-q.loop` HTML spans.

- [ ] **Step 4: Run** `npm run check`. Expected: PASS. Then `npm run dev` with `?mock=full` in the local browser. Expected: Ian appears on the cover, every callout and the recap, lands with a squash, bounces, does a big move every few seconds and sparkles pop in the slide's color. Reduced motion stops all of it, and the pause control freezes it mid-move.

- [ ] **Step 5: Commit**

```bash
git add -A src/art src/story src/styles
git commit -m "feat(art): Ian is the design team's art, with landing, bounce, big moves and sparkles"
```

---

### Task 4: The drumroll shows the archetype's silhouette

**Files:**
- Modify: `src/art/Silhouette.tsx`, `src/art/ian.css` (silhouette rules), `src/story/slides/Drumroll.tsx`, `src/App.tsx:71`
- Test: `src/story/slides/slides.test.tsx` (`Drumroll` block), `src/art/Ian.test.tsx`

**Interfaces:**
- Consumes: `ianArtInline(c: RungId)` (Task 1), the `.ian` DOM (Task 3).
- Produces: `Silhouette({ archetype: RungId, label?, className? })` and `Drumroll({ archetype }: { archetype: RungId })`. App: `<Drumroll archetype={story.archetype.rung.id} />`.

Silhouette DOM: `.ian.ian-mono[role=img][data-costume=<id>]`, containing `.ian-tremble.loop`, which holds `.ian-sil`. `.ian-sil` is an element filled with `--ian-sil-fill` and `mask-image: url(<data URL>)`, `mask-size: contain`, `mask-repeat: no-repeat`, `mask-position: center`. The existing drop-shadow glow stays on `.ian-mono`. Three `.ian-q.loop` "?" spans are HTML, `aria-hidden`, in `--c-violet-soft`. Until the data URL resolves, `.ian-sil` has no mask and is hidden (`visibility: hidden`), so a violet box never shows.

- [ ] **Step 1: Write the failing tests.** Replace `takes no props` with `it('takes only the archetype, never its name or color')`: `Drumroll` renders with `archetype: 'titan'`, and `// @ts-expect-error` on `<Drumroll story={story()} />`. Update `› drumroll contains no archetype name` to render each rung and assert:
  - `data-costume` equals the rung id;
  - `.ian-mono` is present;
  - no `img` element is inside it (the colors can't show);
  - the text contains no rung name.

Mock `ianArtInline` to resolve `'data:image/webp;base64,AAAA'`. After it resolves, `.ian-sil`'s inline `mask-image` (or `-webkit-mask-image`) contains that URL. Before it resolves, `.ian-sil` is `visibility: hidden`. Add a CSS test that the `[data-motion="reduced"]` rules leave `.ian-sil` visible.

- [ ] **Step 2: Run** `npx vitest run src/story/slides src/art`. Expected: FAIL.

- [ ] **Step 3: Implement** to the DOM and interfaces above. Set both `mask-image` and `-webkit-mask-image` inline from state filled by `ianArtInline`.

- [ ] **Step 4: Run** `npm run check`. Expected: PASS. Run `npm run dev` with `?mock=titan` and `?mock=full`. Expected: the drumroll shows a violet, glowing, trembling outline matching the recap's Ian (Titan's fountain included), with no costume colors.

- [ ] **Step 5: Commit**

```bash
git add src/art src/story/slides src/App.tsx
git commit -m "feat(drumroll): the silhouette is the user's own archetype"
```

---

### Task 5: Prove it in the live preview, and update the main design doc

**Files:**
- Modify: `docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md`, `docs/HANDOFF.md` (a line on the art pipeline)

- [ ] **Step 1: Live preview check (opaque origin).** Run `npm run dev` and use the ego-browser skill on `https://main-infallible-woger-fhvvwq3.cribl.cloud/apps/a/__local__` (the owner signs in). Attach to the `localhost:5173` iframe target as described in `CLAUDE.md`. Check:
  - every Ian image loads;
  - the drumroll mask shows the outline (computed `mask-image` is the data URL, and the element is visible);
  - on the recap, Share → Open image and Copy image both produce an image with Ian on it. If either fails with a tainted-canvas or security error, stop and report it. Don't swap techniques without the owner.

  Take screenshots of a callout, the drumroll and the share image for the owner.

- [ ] **Step 2: Update the main design doc**, following the art-swap spec's "Main doc updates":
  - **Art plan:** Ian is the design team's PNG art, built by `scripts/ian-art/build.mjs` from `inspiration/design-team-2026-12-16/`, which is an exception to the `inspiration/` import rule. Mark "no logo chest marks" as superseded (owner, 2026-12-16).
  - **Costume columns:** describe the delivered art (callout table and archetype costume table).
  - **Callouts intro:** replace "Ian bobs, waves his prop and blinks" with the landing, bounce, big moves and sparkles.
  - **Anti-goals line 43:** add the exception.
  - Keep the "Previously" history style the doc uses.

- [ ] **Step 3: Commit**

```bash
git add docs
git commit -m "docs(spec): Ian is the design team's art; motion and art plan updated"
```

---

### Task 6: Per-callout big moves

**Files:**
- Modify: `src/art/ian.css`, `src/art/Ian.test.tsx`

**Interfaces:**
- Consumes: `data-move` on `.ian` (Task 3), `IAN_MOTION` (Task 1).

- [ ] **Step 1: Write the failing test** `it('each big move has its own keyframes')`: for each of `dash`, `lunge`, `rise`, `beat`, `pop`, `ian.css` has a rule `.ian[data-move="<move>"] .ian-big` whose animation names a keyframes block `ian-big-<move>` that exists. `lunge`'s keyframes have no non-zero y translate (it's ground art).

- [ ] **Step 2: Run** `npx vitest run src/art`. Expected: FAIL.

- [ ] **Step 3: Implement the keyframes:**
  - `dash`: dart forward about 40 px and snap back, with two or three speed streaks drawn as sparkle spans for the duration.
  - `lunge`: forward lean and shake, with no y movement.
  - `rise`: a slow proud lift and pose.
  - `beat`: side-to-side sway in four beats.
  - `pop`: a quick lean in and a scale pop.

  All use the same `--ian-big-every` cycle with the move in its last ~15%.

- [ ] **Step 4: Run** `npm run check`, then check each move in `npm run dev`. Expected: PASS. Each move reads clearly and none clips outside the Ian zone.

- [ ] **Step 5: Commit**

```bash
git add src/art
git commit -m "feat(art): per-callout big moves"
```
