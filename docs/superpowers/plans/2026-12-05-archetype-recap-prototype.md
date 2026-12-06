# Archetype reveal and closing recap (prototype) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the archetype ladder, level, bright spots, reveal slide and redesigned recap (screen and share card) to the throwaway prototype.

**Architecture:** One pure module, `src/prototype/archetype.ts`, turns `WrappedStats` into an `ArchetypeResult`. `Prototype.tsx` renders the reveal slide and the recap from it; `share.ts` draws the same content on the 1080×1080 card; `Ian.tsx` gains five archetype costumes.

**Tech Stack:** React 19, TypeScript, Vite, plain CSS, 2D canvas. Node 26 (native type stripping) runs a scratch check script; the prototype has no test runner.

**Spec:** `docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md`, section "Archetype reveal and closing recap (owner, 2026-12-05)".

## Global Constraints

- Prototype only: no new dependencies, no test framework, not a git repo (no commits). Type check `npx tsc -b`, lint `npm run lint`.
- Never show fabricated numbers; a failed read is `undefined` and is left out, never 0.
- No workspace, org or person names on the share card.
- Never make anyone feel bad: no "of 5", no failed or skipped stops shown, invitations only.
- Placeholder bars and entry bars exactly as the spec's tables (made up; tuned later).
- Prototype simplification: Lake coverage isn't tracked in the prototype, so a present 30-day value counts as full coverage. The real build applies the 7-day/complete-result rule.

## Review Focus

1. A heavy Stream + Search customer with no Edge must be a Data Sleuth with Edge absent from the trail (check script case `sleuth-no-edge`).
2. Opening one app must not lower the level (case `token-keeps-level`).
3. Detect "unknown" must never make a Telemetry Titan (case `detect-unknown`).
4. A workspace where every read failed must not show a level, a bright spot or a 0 (case `all-failed`).
5. Reduced at 0% or below never becomes a bright spot (case `reduced-zero`).

---

### Task 1: Archetype logic

**Files:**
- Create: `src/prototype/archetype.ts`
- Check: `/private/tmp/claude-502/s/281726358291/scratchpad/archetype_check.ts` (run with `node`)

**Interfaces:**
- Produces:
  ```ts
  export type RungId = 'pipelinepro' | 'edgeranger' | 'datasleuth' | 'tokentamer' | 'titan';
  export interface Rung { id: RungId; name: string; stop: string; line: string }   // stop: 'Stream' | 'Edge' | 'Search' | 'AI' | 'Detect'
  export const RUNGS: Rung[];                                                       // ladder order
  export interface BrightSpot { key: string; label: string; value: string; unit?: string; window?: string }
  export interface ArchetypeResult {
    rung: Rung; level?: number;
    trail: { stop: string; state: 'reached' | 'next' }[];
    next?: Rung | 'done';                 // undefined = hidden
    brightSpots: BrightSpot[];            // 0–3
  }
  export function computeArchetype(s: WrappedStats): ArchetypeResult;
  ```
- Stat sources (from `WrappedStats`): ingested `usage.inBytes`; reduced % from `usage`; active destinations `built.activeDestinations`; pipelines `built.pipelines`; packs `built.packs`; Edge nodes `footprint.edgeNodes`; Edge fleets `footprint.edge`; searches `searchesRun`; dashboards `search.dashboards`; alerts `search.alerts`; AI conversations `aiUse.conversations`; AI sources `aiSources.length`; apps `appsOpened` minus `cribl_2026_wrapped`; notebooks `notebooks`; Detect `detect === 'on'`; Stream in use = `products` Stream `used`.

- [ ] **Step 1: Write the check script** with fixtures built as partial `WrappedStats` and these assertions:
  - `pipeline-floor`: only `usage.inBytes = 40e9` → rung `pipelinepro`, level 1, next = Edge Ranger.
  - `all-zero`: every value 0 → `pipelinepro`, level undefined, next undefined, brightSpots `[]`.
  - `all-failed`: empty stats → level undefined, brightSpots `[]`.
  - `edge-ranger`: Stream + `edgeNodes: 12` → `edgeranger`; trail `Stream, Edge (reached), Search (next)`.
  - `sleuth-no-edge`: 50 TB in, 2,000 searches, 10 dashboards, `edgeNodes: 0` → `datasleuth`; trail has no `Edge`; next = Token Tamer.
  - `token-keeps-level`: `sleuth-no-edge` plus `appsOpened: ['x']` → `tokentamer` and level ≥ the `sleuth-no-edge` level.
  - `detect-unknown`: `sleuth-no-edge` plus `detect: 'unknown'`, `notebooks: 5` → not `titan`.
  - `titan`: `detect: 'on'`, `notebooks: 3` → `titan`, next = `'done'`.
  - `reduced-zero`: out ≥ in → no bright spot with key `reduced`.
  - `bright-fallback`: small values below every step-3 bar → 3 bright spots, none 0.
  - `search-only`: no Stream in use, 100 searches → trail starts at `Search`.

- [ ] **Step 2: Run it to see it fail**
  Run: `node /private/tmp/claude-502/s/281726358291/scratchpad/archetype_check.ts`
  Expected: fails to import `computeArchetype`.

- [ ] **Step 3: Implement `computeArchetype` in `src/prototype/archetype.ts`** (type-only import of `WrappedStats`, so Node can strip it).
  - Bars and entry bars copied from the spec tables. Rung stats: Pipeline Pro (ingested, destinations, pipelines, packs, reduced); Edge Ranger (edgeNodes, edgeFleets, ingested); Data Sleuth (searches, dashboards, alerts); Token Tamer (aiConversations, aiSources, apps); Titan (notebooks, searches).
  - Level algorithm (spec 1A, owner chose "every rung reached"):
    ```
    reached = rungs whose entry bar is met (Pipeline Pro always)
    counted = set()
    steps = []
    for rung in reached:
      rs = [step(stat) for stat in rung.stats if value(stat) defined and stat not in counted]
      counted += those stats
      if len(rung.stats) >= 4 and len(rs) >= 2: drop min(rs)
      steps += rs
    if no steps or every value read is 0: level = undefined
    else level = max(1, round(mean(steps)))
    ```
  - Next stop: the next rung after the archetype in `RUNGS`; `'done'` for Titan; undefined when the next rung's entry inputs are all undefined, or when every value is 0.
  - Trail: reached rungs in ladder order (Stream only when Stream in use), then the next stop.
  - Bright spots: candidates with value > 0 (reduced > 0.5%); first those at step ≥ 3 ranked by value ÷ step-3 bar, then fill by value ÷ step-1 bar; max 3. Display bytes with `formatBytes`-style units (inline helper; no import from `data.ts`), percent as `NN` + `%`, counts with `toLocaleString()`. Window `'30 days'` for 30-day stats.

- [ ] **Step 4: Run the check** — Expected: `all N checks passed`.

### Task 2: Ian's archetype costumes

**Files:** Modify `src/prototype/Ian.tsx`

**Interfaces:** `Costume` gains `'pipelinepro' | 'edgeranger' | 'datasleuth' | 'tokentamer' | 'titan'` (same ids as `RungId`).

- [ ] **Step 1:** Add the costumes from the spec: Pipeline Pro hard hat + wrench; Edge Ranger ranger hat + compass; Data Sleuth deerstalker + magnifying glass (violet check, distinct from Inspector's brown hat); Token Tamer lion-tamer jacket + glowing tokens; Telemetry Titan shoulder armor + cape with a radar dish.
- [ ] **Step 2:** `npx tsc -b` passes.

### Task 3: Reveal slide and on-screen recap

**Files:** Modify `src/prototype/Prototype.tsx`, `src/prototype/prototype.css`

**Interfaces:** Consumes `computeArchetype`, `RUNGS`, `Ian`.

- [ ] **Step 1:** Add the `reveal` slide after `explore`: eyebrow "This year, you were a…", the archetype name with the letter reveal, Ian in the archetype costume, then "Level N" with the number pop, then the rung's `line`.
- [ ] **Step 2:** Replace the `closing` slide body: "My 2026 in Cribl", archetype + level, the trail (reached ● filled, next ○ faint with "Next stop: …" or "You've walked the whole trail"), up to 3 bright spots, then callout badges (hidden when none). No "of 5".
- [ ] **Step 3:** Screenshot both slides in the live preview (`aishot.mjs` pattern) and check: no gaps, no zeros, readable over the glow, reduced motion shows the final state.

### Task 4: Share card

**Files:** Modify `src/prototype/share.ts` (`CardContent.recap`, `drawRecap`)

- [ ] **Step 1:** Change `recap` to `{ archetype: string; level?: number; trail: {stop, state}[]; next?: string; spots: BrightSpot[]; badges }` and draw the spec's card layout at 1080×1080: eyebrow, archetype + level, trail line, bright spots row, badges row.
- [ ] **Step 2:** Render the card via the Open image control and check the layout by eye; no workspace name anywhere.

### Task 5: Docs and verification

- [ ] **Step 1:** Update `docs/MOTION_BRIEF.md` (reveal recipe), `docs/STATS_INVENTORY.md` (archetype inputs) and memory.
- [ ] **Step 2:** `npx tsc -b`, `npm run lint`, the check script — all pass.
