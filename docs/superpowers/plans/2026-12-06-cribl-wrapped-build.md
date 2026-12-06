# Cribl Wrapped 2026 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the dark, paged "Cribl Wrapped 2026" scroll story as a frontend-only Cribl app: real workspace stats, computed in the browser and cached in KV, rendered as animated slides ending in a shareable 1080×1080 archetype recap.

**Architecture:** Phase A is pure, test-driven TypeScript. An injected API client feeds per-area readers, which return one `WrappedStats` object where every stat is explicitly known, with its window, or failed. Pure rule modules (products, callouts, nudges, explore, archetype) and a pure cache policy sit on top. Phase B is the React story: a pure `buildStory()` model decides which slides exist, and the components, shader, Ian art and share card render it. Phase B is checked by hand in the live preview. There is no backend.

**Tech Stack:** React 19, TypeScript 7 (`tsc -b`), Vite 8, Vitest 5 (+ jsdom, @testing-library/react, axe-core), OGL (WebGL), plain CSS with motion tokens, `@fontsource/*` fonts, 2D canvas for the share card. Node 26.

**Spec:** `docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md` (the authority). Also read `docs/MOTION_BRIEF.md` (how things move), `docs/POLICIES_PLAN.md` (API paths), `APP_DEFINITION.md` (probe evidence) and `AGENTS.md` (platform rules). The old prototype moves to `reference/prototype/` in Task 1. It is reference only: port ideas and approved visuals from it, never its shortcuts (see "Where the build differs from the prototype").

## Global Constraints

- App id `cribl_2026_wrapped`, lowercase, everywhere. Display name "Cribl Wrapped 2026".
- **Read-only toward Cribl.** Use GET, plus the read-only `POST /system/metrics/query` and `GET /m/default_search/search/query`. Never PUT, PATCH or DELETE Cribl config. The only writes are the app's own KV keys `stats/v{STATS_VERSION}` and `stats/refreshing`. Never DELETE a KV key.
- Persist only to the app KV store: no localStorage, sessionStorage, IndexedDB or cookies. KV bodies are plain-text JSON sent with `content-type: text/plain`.
- Every Cribl API path called must be in `config/policies.yml`, with both the collection path and the `.../*` item path. `config/proxies.yml` stays empty: no external `fetch()`.
- **Unknown is never zero.** A failed read (403, error, timeout, truncated or deadline) makes the stat `{ ok: false }`, which hides it and anything that depends on it. A stat summed across groups is unknown if any group's read failed.
- **Negative claims need coverage.** Explore items, nudges, archetype entry bars and "next stop" may use a windowed "none" only when the window covers 7 or more days and the result was complete.
- **Year pinned:** 2026-01-01T00:00:00Z ≤ t < 2027-01-01T00:00:00Z. From 2027-01-01T00:00Z the app never refreshes or saves.
- No workspace, org or person name, email, query text or callout evidence on the share card or in the cache record. The workspace name appears only on the cover, read from `CRIBL_API_URL` at render time.
- Dark only: no theme switcher, and no reaction to `CRIBL_APP_LAYOUT`. No Capra components for the visuals.
- Brand colors are from `inspiration/brand/colors.md`: Coal Lump `#020E1B`, Obscurity `#002432`, Teal `#00CCCC`, Cyan `#00FFFF`, Violet `#5955FF`, Kumquat `#FF6600`, Lime `#DDFF87`. Never use red on nudges or explore.
- Logos are the official files only, copied from `inspiration/brand` and `inspiration/svg` into `src/assets/logos/`, plus the Guard icon `PROTECT.SECURITY.svg` and `Cribl-Insights-Mark-cropped.png`. No other `inspiration/` art is imported or traced.
- `npm run check` = `oxlint --deny-warnings && tsc -b && vitest run`. It must pass at the end of every task.
- No `enum` and no parameter properties (`erasableSyntaxOnly`). Use string unions.
- Tests never call a live Cribl. Fixtures are allowlisted, renamed copies of real responses (Task 4).
- Inject `fetch`, base URL, `now` and `sleep` into all data code. No `window` access under `src/data`, `src/rules` or `src/cache`, so that code could later run in a backend.
- **A successful reply in an unexpected shape is a failed read, never an empty list.** Count only from validated envelopes.
- **Three-valued logic** for every rule over `Stat`s: a known `false` decides an AND, a known `true` decides an OR, and otherwise any unknown input makes the result unknown.
- Fixture files hold only the fields the code reads, with ids renamed consistently. Raw captures never enter the repo.

## Where the build differs from the prototype

An implementer who reads `reference/prototype/data.ts` will copy it. Do not copy these behaviors:

| Prototype | Build |
|---|---|
| `year = new Date().getFullYear()`, rows `>= start` | `YEAR = 2026`, rows in `[YEAR_START, YEAR_END)` |
| Searches by people counts every type | Only `stats.type` `standard` or `dashboard`; no app id |
| Lake polling 60 × 1.5 s, no row-limit check, no coverage | 120 s deadline, 2 s polling; row count ≥ limit means unknown; coverage from `min(_time)` |
| Module-global rate limiter | One limiter per client instance |
| `undefined` means unknown | `Stat<T>` union with `window.days` |
| "A present 30-day value counts as full coverage" (archetype) | Entry bars and next stop use `confirmed()` (7+ days) |
| `activePacks` Lake search, `dataset-providers` read, per-row "reasons" | Dropped: unused by the spec |
| Lakehouse engines from `local_search/engines` | Kept, and the path is added to policies (`POLICIES_PLAN.md` dropped it in error; slide 7 shows the count) |
| Lakehouse dataset ids stripped to `[A-Za-z0-9_]` before matching | Ids kept as they are, escaped for KQL and regex, matched as whole names |
| AI conversations fall back to the per-assistant sum | One global `dcount(sessionId)`; if that query fails, conversations are unknown |
| Reduced shown when `> 0` | Shown only when it rounds to 1% or more (`>= 0.5`), so "0%" never appears |
| Trail shows Stream unless Stream is known unused | Trail shows Stream only when Stream is known in use (spec) |
| CSS keyframes keyed off an `.in` class, hand-written wheel handler | Kept as the mechanism (owner approved the feel). The navigation logic moves into a pure, tested `pager.ts` |

## Decisions this plan makes (owner may override)

- **Motion without GSAP: needs the owner's OK before Task 17.** The spec names GSAP (ScrollTrigger, SplitText, Observer) and Lenis. The approved prototype's feel comes from CSS animations plus IntersectionObserver, so this plan keeps that and skips GSAP and Lenis, which also removes the GSAP licensing release gate. All motion goes through `src/story/motion/`, so GSAP can be added there later. If the owner agrees, update the spec's Visual system and Architecture lines in the same commit as Task 17. If not, Task 17–18 use GSAP behind the same `motion/` helpers.
- **Monitoring fallback for Top 5 only.** If the Lake activity search fails, Top 5 falls back to `POST /system/metrics/query` labeled "recently (last 24 hours)". Active source and destination counts stay unknown, because a 1-day window isn't "30 days".
- **Whole-load deadline is 150 s; the refresh lock lasts 4 minutes.** The lock outlives the deadline plus the save, so a second visit doesn't start a duplicate refresh while the first is still saving. A read still running at the deadline is cancelled and fails as `deadline`.
- **The refresh lock is best-effort.** The KV API has no conditional write (`PUT /kvstore/{key}` takes no version or `If-Match`), so two tabs can both refresh. The save step re-reads the cache and applies the publish rule to that fresh copy, so the worse of two concurrent results never replaces the better one.
- **Nudge vs explore duplicates use an explicit map** (owner to confirm): UI Nerd ↔ Search, Data Hoarder ↔ Lake. Pack Rat and Bot Buddy never duplicate an explore item (Bot Buddy is about the assistant, not the Stream AI product).
- **A workspace with no Stream or Edge config groups** hides the Stream-only stats (pipelines, routes, collectors, Stream packs, lookups, Data Hoarder, Guard) as unknown, not 0, so no Stream nudges or "0 pipelines" appear for a Search-only customer.
- **Release gates stay release gates** (dark-only exception, automatic KV overwrite). The cache key is built in one place (`cache/record.ts`) so the spec's dated-snapshot fallback stays a small change.
- `STATS_VERSION = 1` is a code constant, not the `package.json` version, which `npm run package` bumps.

## Review Focus

1. **A workspace with no Stream groups at all** (Search-only, or every group is Edge). Expect no crash; "What you built" is hidden or partial; the trail starts at Search; Stream is unused on Products. Test: `loadStats › search-only workspace` (Task 10) and `archetype › trail starts at Search when Stream unused` (Task 12).
2. **50+ groups hitting the whole-load deadline.** Expect the summed stats to be unknown, never a lower number, and `loadStats` to return on time even when requests never answer. Test: `client › in-flight request rejects at deadline` (Task 3) and `loadStats › deadline mid-groups makes summed stats unknown` (Task 10).
3. **The KV record is garbage, from an old version or another year.** Expect it treated as missing (loading screen, live compute), never a crash or old numbers. Test: `parseRecord › rejects bad JSON, wrong version, wrong year, missing stats` (Task 13).
4. **A search that looks finished but isn't complete.** Expect a real 0 only from a `completed` job with every match kept and no warnings; a failed job, a capped result, a warning or a never-finished job gives unknown. Test: `runSearch › complete empty result is []`, `› failed job`, `› capped below limit`, `› never finished times out` (Task 3).
5. **Two tabs refreshing at once.** Expect the saved cache to be the healthier result, never the worse one written last. Test: `boot › two concurrent refreshes keep the healthier record` (Task 13).
6. **License rows starting mid-year or on UTC day boundaries.** Expect a row at exactly `YEAR_END` excluded, a row at exactly `YEAR_START` included, and the window labeled with real days when rows start after Jan 1. Test: `computeUsage › boundaries` and `› mid-year start labels real window` (Task 5).

---

## File structure

```
reference/prototype/          old prototype (moved, ignored by tsc and oxlint)
src/
  main.tsx                    imports fonts and global CSS, renders <App/>
  App.tsx                     boot state → Loading | NotEnough | Story
  config.ts                   YEAR, YEAR_START, YEAR_END, STATS_VERSION, APP_ID, limits, DAY
  data/
    types.ts                  Stat<T>, Coverage, WrappedStats, helpers ok/fail/confirmed
    format.ts                 formatBytes, formatTokens, formatWindow, workspaceFromApiUrl
    client.ts                 createClient: limiter, 429 retry, deadline, ApiError
    lake.ts                   runSearch, coverageDays, activityRange
    queries.ts                every KQL string, as named builders
    usage.ts                  license rows → usage stat
    footprint.ts              groups + node counts
    groupConfig.ts            per-group reads → GroupConfig (sums, enabled maps, hoarder, guard)
    activity.ts               Lake activity rows × GroupConfig → active counts, Top 5, AI sources
    packs.ts                  packSource()
    searchConfig.ts           Search/Lake config stats, commits
    logs.ts                   cribl_logs-derived stats (searches, apps, AI use, Detect, Lakehouse searched)
    load.ts                   loadStats orchestrator + progress
    dev/mockStats.ts          DEV-only mock (dynamic import)
  rules/
    logic.ts                  three-valued and/or over Stat<boolean>
    products.ts  callouts.ts  nudges.ts  explore.ts  archetype.ts
    availability.ts           visibleStatSlides(stats)
  cache/
    kv.ts  record.ts  policy.ts  boot.ts
  env.d.ts                    global CRIBL_API_URL declaration
  story/
    model.ts                  buildStory()
    pager.ts                  paged-navigation state machine
    Shell.tsx  Controls.tsx  useBuild.ts  useMotionPrefs.ts
    Loading.tsx  NotEnough.tsx
    motion/  Words.tsx Chars.tsx Odometer.tsx Scramble.tsx motion.css
    slides/  one component per slide
    backdrops/ GrowthGraph SavedGraph RankBars HoofTrail GearTrain Magnifier Robot Rocket
  bg/      shader.ts  Background.tsx
  art/     Ian.tsx  costumes/  Silhouette.tsx  icons.tsx
  share/   card.ts  ShareMenu.tsx
  assets/logos/
  styles/  tokens.css  base.css
test/fixtures/                allowlisted, renamed real responses (*.json, *.ndjson)
test/helpers/                 fixture loader, fakeCribl, testStats (Node-only; checked by tsconfig.test.json)
scripts/build-fixtures.mjs    raw capture (outside the repo) → test/fixtures
```

Tests are co-located as `*.test.ts(x)`. UI tests start with `// @vitest-environment jsdom`. `tsconfig.app.json` excludes `src/**/*.test.*`; `tsconfig.test.json` type-checks tests and `test/helpers` with Node and Vitest types.

---

# Phase A: data, rules and cache (test-driven)

### Task 1: Tooling and cleanup

**Status:** the baseline commit `10765a1` is on `main` and work happens on `build/wrapped`. `.gitignore` already excludes `build/`, `openapi.json`, `.claude/settings.local.json` and `.env*`.

**Files:**
- Modify: `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `.oxlintrc.json`, `src/main.tsx`, `vite.config.ts` (only if a backend plugin import breaks)
- Create: `vitest.config.ts`, `tsconfig.test.json`, `src/env.d.ts`, `src/config.ts`, `src/config.test.ts`
- Move: `src/prototype/` → `reference/prototype/`
- Delete: `config/backend.yml`, `config/schedules.yml`, `backend/`, `tsconfig.backend.json`, `src/App.tsx`, `src/App.css`

**Interfaces:**
- Produces: `npm test`, `npm run check`. `src/env.d.ts` declares `interface Window { CRIBL_API_URL: string; CRIBL_BASE_PATH: string }`. `src/config.ts` exports:
  - `APP_ID = 'cribl_2026_wrapped'`, `YEAR = 2026`
  - `YEAR_START = Date.UTC(2026,0,1)`, `YEAR_END = Date.UTC(2027,0,1)`, `DAY = 86_400_000`
  - `STATS_VERSION = 1`, `MAX_IN_FLIGHT = 6`, `LOAD_DEADLINE_MS = 150_000`
  - `SEARCH_DEADLINE_MS = 120_000`, `SEARCH_POLL_MS = 2_000`, `SEARCH_LIMIT = 1000`
  - `MIN_COVERAGE_DAYS = 7`, `FULL_COVERAGE_DAYS = 29`, `FRESH_MS = 24*3600_000`, `STALE_NOTE_MS = 2*DAY`, `LOCK_MS = 240_000`

- [ ] **Step 1: Move the prototype and remove the backend.** Move with `git mv src/prototype reference/prototype`. Remove the backend exactly as `AGENTS.md` "If your app is frontend-only" says, including dropping `tsconfig.backend.json` from `tsconfig.json` `references`. Keep `apps build` in the `build` script. The spec's "tsc -b (frontend and backend)" now means the app, node and test configs.
- [ ] **Step 2: Install test tooling.** Run `npm i -D vitest jsdom @testing-library/react @testing-library/dom axe-core`. Check that `npm ls vite` satisfies vitest's peer range (`^8`). Add the scripts `"test": "vitest run"` and `"check": "oxlint --deny-warnings && tsc -b && vitest run"`. In `.oxlintrc.json` add `"ignorePatterns": ["reference/**", "dist/**", "build/**"]`.
- [ ] **Step 3: Split the TypeScript projects.**
  - `tsconfig.app.json`: add `"exclude": ["src/**/*.test.ts", "src/**/*.test.tsx"]`.
  - New `tsconfig.test.json`: same compiler options as the app config, `types: ["vite/client", "node"]`, `include: ["src/**/*.test.ts", "src/**/*.test.tsx", "src/env.d.ts", "test/helpers/**/*.ts"]`, `noEmit`, its own `tsBuildInfoFile`. Add it to the root `references`.
  - `tsconfig.node.json`: add `vitest.config.ts` to `include`.
  - `vitest.config.ts`: `environment: 'node'`, `include: ['src/**/*.test.{ts,tsx}']`, using `@vitejs/plugin-react`. Tests import `describe/it/expect` explicitly (no globals).
- [ ] **Step 4: Write the failing test** `src/config.test.ts › year bounds are UTC 2026`: assert `YEAR_START === 1767225600000` and `YEAR_END === 1798761600000`, and that `LOCK_MS > LOAD_DEADLINE_MS + 30_000`.
- [ ] **Step 5: Run** `npx vitest run src/config.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 6: Create `src/config.ts` and `src/env.d.ts`.** Make `src/main.tsx` render a placeholder `<main>Cribl Wrapped 2026</main>` (replaced in Task 16).
- [ ] **Step 7: Prove the test config catches errors.** Temporarily add `const x: number = 'a'` to `src/config.test.ts`; `npx tsc -b` must fail. Remove it.
- [ ] **Step 8: Run** `npm run check`. Expected: lint, types and 1 test pass. Then `npm run build` succeeds.
- [ ] **Step 9: Commit** `chore: vitest, check script, frontend-only, prototype to reference/`

### Task 2: Stat types and formatting

**Files:** Create `src/data/types.ts`, `src/data/format.ts`, `src/data/format.test.ts`, `src/data/types.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export interface Coverage { days: number }             // real coverage, ≤ 30 for Lake stats, ≤ 365 for year. Not named Window: that would hide the DOM type
  export type Stat<T> = { ok: true; value: T; window?: Coverage } | { ok: false; reason: string };  // reason is a short code ('403', 'deadline', 'truncated'…), never a URL or host
  export const ok: <T>(value: T, window?: Coverage) => Stat<T>;
  export const fail: (reason: string) => Stat<never>;
  export const val: <T>(s: Stat<T>) => T | undefined;
  export const confirmed: (s: Stat<unknown>) => boolean;  // ok && (!window || window.days >= MIN_COVERAGE_DAYS)
  export type PackSource = 'dispensary' | 'file' | 'built' | 'preinstalled';
  export interface TopItem { id: string; bytes: number }
  export interface Usage { inBytes: number; outBytes: number; firstDay: number; busiestDay: { t: number; inBytes: number }; weeks: { inBytes: number; outBytes: number }[] }
  export interface AiUse { conversations: number; requests: number; tokens: number; assistants: string[] }
  export interface WrappedStats {
    year: 2026;
    usage: Stat<Usage>;                       // window.days = number of 2026 rows
    streamGroups: Stat<number>; edgeFleets: Stat<number>; streamWorkers: Stat<number>; edgeNodes: Stat<number>;
    searchGroup: Stat<boolean>; streamAiGroup: Stat<boolean>; aiEnabled: Stat<boolean>; insights: Stat<boolean>;
    activeSources: Stat<number>; activeDestinations: Stat<number>;          // windowed
    pipelines: Stat<number>; routes: Stat<number>; collectors: Stat<number>;
    packs: Stat<{ total: number; bySource: Record<PackSource, number> }>;
    lookups: Stat<number>; commits: Stat<number>;
    top: Stat<{ sources: TopItem[]; destinations: TopItem[]; recent: boolean; failedSide?: 'sources'|'destinations' }>; // windowed unless recent
    hoarder: Stat<boolean>; guard: Stat<boolean>; detect: Stat<boolean>;   // detect unknown = fail
    aiSources: Stat<string[]>; appsOpened: Stat<string[]>;                  // windowed; appsOpened excludes this app and __dev__*
    searchesRun: Stat<number>; lakehouseSearched: Stat<string[]>; aiUse: Stat<AiUse>; // windowed
    engines: Stat<number>; dashboards: Stat<number>; alerts: Stat<number>; notebooks: Stat<number>;
    savedSearches: Stat<number>; searchDatasets: Stat<number>; lakeDatasets: Stat<number>; lakehouses: Stat<number>;
  }
  export const STAT_KEYS: (keyof Omit<WrappedStats,'year'>)[];
  export const availableCount: (s: WrappedStats) => number;   // count of ok stats
  export const allFailed: (s: WrappedStats) => boolean;
  ```
- Produces (`format.ts`):
  - `formatBytes(n): { value: string; unit: string }`: decimal units B…PB; 1 decimal below 100, else 0
  - `formatTokens(n): string`: `945K`, `1.2M`
  - `formatWindow(w?: Coverage): string | undefined`: undefined if no window or days ≥ 30, else `"${days} days"`
  - `workspaceFromApiUrl(url: string): string | undefined`

- [ ] **Step 1: Write failing tests**
  - `formatBytes(2_100_000_000_000)` → `{value:'2.1',unit:'TB'}`; `formatBytes(0)` → `{value:'0.0',unit:'B'}`; `formatBytes(150e9)` → `{value:'150',unit:'GB'}`
  - `formatTokens(945_000)` → `'945K'`; `formatTokens(1_200_000)` → `'1.2M'`; `formatTokens(12)` → `'12'`
  - `formatWindow({days:12})` → `'12 days'`; `formatWindow({days:30})` → `undefined`
  - `fail` reasons: `reasonOf(new ApiError(403,'/x'))` → `'403'`; `reasonOf(new LakeError('truncated'))` → `'truncated'` (add `reasonOf(e: unknown): string` to `types.ts`; anything else → `'error'`)
  - `workspaceFromApiUrl('https://main-infallible-woger-fhvvwq3.cribl.cloud/api/v1')` → `'main'`; `'https://localhost:9000/api/v1'` → `undefined`; `'not a url'` → `undefined`
  - `confirmed(ok(0,{days:7}))` true; `confirmed(ok(0,{days:6}))` false; `confirmed(ok(3))` true; `confirmed(fail('403'))` false
  - `allFailed` on a stats object built with every key `fail('x')` → true; `availableCount` counts ok keys
- [ ] **Step 2: Run** `npx vitest run src/data`. Expected: FAIL.
- [ ] **Step 3: Implement** both files. Add a test helper `test/helpers/testStats.ts` exporting `failedStats(): WrappedStats` (every key failed) and `withStats(patch: Partial<WrappedStats>): WrappedStats`. Every later rules test builds inputs with these.
- [ ] **Step 4: Run** `npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(data): Stat types and formatting`

### Task 3: API client, Lake search runner and queries

**Files:** Create `src/data/client.ts`, `src/data/client.test.ts`, `src/data/lake.ts`, `src/data/lake.test.ts`, `src/data/queries.ts`, `src/data/queries.test.ts`

**Interfaces:**
- Produces (`client.ts`):
  ```ts
  export class ApiError extends Error { status: number; path: string }  // 0 = deadline/network; assign fields in the constructor (no parameter properties)
  export class ShapeError extends Error { path: string }                // a 2xx reply in an unexpected shape
  export interface ClientDeps { fetch: typeof fetch; baseUrl: string; now: () => number; sleep: (ms: number) => Promise<void>;
    random?: () => number; maxInFlight?: number; deadlineAt?: number }
  export interface ApiClient {
    getJson<T = unknown>(path: string): Promise<T>; getText(path: string): Promise<string>;
    postJson<T = unknown>(path: string, body: unknown): Promise<T>; putText(path: string, body: string): Promise<void>;
    readonly deadline: Promise<never> | undefined;   // rejects with ApiError(0,'deadline') at deadlineAt
  }
  export function createClient(d: ClientDeps): ApiClient;
  export function items<T = unknown>(j: unknown, path: string): T[];   // j.items must be an array, else throws ShapeError
  export function count(j: unknown, path: string): number;            // items(j).length
  ```
  Behavior:
  - At most `maxInFlight` (default `MAX_IN_FLIGHT`) requests in flight, **per client**.
  - A 429 is retried up to 4 times, waiting `Retry-After` seconds if present, else `800·2^attempt + random()·400` ms.
  - A non-OK status throws `ApiError(status, path)`.
  - **Deadline (when `deadlineAt` is set):** one `AbortController` per client, aborted by a timer (`sleep(deadlineAt - now())`). Every queued call, in-flight `fetch`, body read and retry wait races that signal and rejects with `ApiError(0, path)` at the deadline. An aborted call releases its limiter slot. A call started after the deadline rejects without fetching.
  - **The KV client is created with no `deadlineAt`** (Task 13), so saving the cache after a slow load still works.
- Produces (`lake.ts`):
  ```ts
  export interface Range { earliest: number; latest: number }  // epoch ms
  export class LakeError extends Error { kind: 'no-job' | 'failed' | 'incomplete' | 'timeout' | 'truncated' }
  export function activityRange(now: number): Range | undefined; // latest=min(now,YEAR_END); earliest=max(YEAR_START, latest-30·DAY); undefined if earliest>=latest
  export interface SearchOpts { now: () => number; sleep: (ms:number)=>Promise<void>; limit?: number; deadlineMs?: number; pollMs?: number }
  export function runSearch(c: ApiClient, query: string, range: Range, o: SearchOpts): Promise<Record<string, unknown>[]>;
  export function coverageDays(c: ApiClient, dataset: 'cribl_logs' | 'cribl_metrics', range: Range, o: SearchOpts): Promise<number>;
  ```
  `runSearch`:
  1. `GET /m/default_search/search/query?query=…&earliest=<sec>&latest=<sec>&limit=<limit>`, with times in epoch seconds. Read the job id from `job.id`; throw `no-job` if there is none.
  2. **Always** fetch `GET /m/default_search/search/jobs/{id}/results?limit=<limit>&offset=0` at least once, then every `pollMs` until the header's `isFinished` is true. Never take rows from the start reply.
  3. Parse NDJSON: line 1 is the header (`SearchJobResults` in `openapi.json`), the rest are rows.
  4. Accept the result only if **all** hold, otherwise throw:
     - `header.job.status === 'completed'` (else `failed`);
     - `header.persistedEventCount === header.totalEventCount` and `warnings` is empty or absent (else `incomplete`);
     - row count `< limit` (else `truncated`).
  5. Throw `timeout` once `deadlineMs` passes without `isFinished`.

  `coverageDays` keeps the common case cheap:
  1. Run `queries.coverage(dataset)` over just the first 2 days of the range. If it returns a row, coverage is full: `round((range.latest - earliest)/DAY)`.
  2. Otherwise run it over the whole range; no row → 0.
  3. Round to whole days; `≥ FULL_COVERAGE_DAYS` reports 30.
- Produces (`queries.ts`): one exported function per query, each returning a KQL string. Start from the prototype's strings and apply these changes:
  - `activity(kind: 'input'|'output')`: the prototype `lakeActivity` query, unchanged.
  - `searchesByPeople()`: `dataset="cribl_logs" channel=="SearchAuditLogger" message=="search finished" | extend app=tostring(stats.appId), t=tostring(stats.type) | where isempty(app) and (t=="standard" or t=="dashboard") | summarize n=count()`
  - `appsOpened()`, `aiByAssistant()`, `aiConversations()`, `detect()`: the prototype strings.
  - `lakehouseSearched(ids: string[])`: one `countif` per dataset, `d<i>=countif(q matches regex @"<pattern>")`. The pattern is `dataset[^|]*(^|[^A-Za-z0-9_-])<escaped id>($|[^A-Za-z0-9_-])`, where `<escaped id>` escapes regex metacharacters, then doubles `"` for the KQL verbatim string. Ids are never altered otherwise.
  - `coverage(dataset)`: `dataset="<dataset>" | summarize earliest=min(_time)`

- [ ] **Step 1: Write failing client tests** with a fake `fetch` (a queue of `Response`s or never-resolving promises) and a fake clock where `sleep` advances `now`:
  - `limits in-flight to 6`: start 10 `getJson`; while the fake fetch is held, its call count is 6
  - `retries 429 honoring Retry-After`: replies 429 (`retry-after: 2`) then 200; `sleep` called with 2000; result returned
  - `gives up after 4 retries`: 5× 429 → throws `ApiError` with status 429
  - `throws ApiError on 403 with path`
  - `in-flight request rejects at deadline`: fetch never resolves; at `deadlineAt` the call rejects with status 0 and the fetch's `signal.aborted` is true
  - `queued calls reject at deadline and release slots`: 8 calls with 6 hung; all 8 reject at the deadline
  - `started after deadline never fetches`
  - `putText sends text/plain`: the method is PUT, `content-type: text/plain`, and the body is the string unchanged
  - `items › throws ShapeError when items is missing or not an array; returns [] for items: []`
- [ ] **Step 2: Write failing Lake and query tests**:
  - `activityRange(Date.UTC(2026,11,6))` → `{earliest: Date.UTC(2026,10,6), latest: Date.UTC(2026,11,6)}`
  - `activityRange(Date.UTC(2027,1,1))` → latest `YEAR_END`, earliest `YEAR_END - 30·DAY`
  - `activityRange(Date.UTC(2026,0,10))` → earliest `YEAR_START`
  - `runSearch › complete empty result is []`: start reply plus a results reply with a completed header, counts 0/0 and no rows → `[]`
  - `runSearch › always fetches results even when the start reply says finished`
  - `runSearch › polls until finished and parses NDJSON rows`
  - `runSearch › failed job` (`status: 'failed'`) → kind `failed`
  - `runSearch › capped below limit` (`persistedEventCount 50, totalEventCount 900`, 50 rows, limit 1000) → kind `incomplete`
  - `runSearch › truncation warning` → kind `incomplete`
  - `runSearch › rows at limit are truncated`: `limit: 3` with 3 rows → kind `truncated`
  - `runSearch › never finished times out`: throws kind `timeout` after 120 s of fake time
  - `runSearch › sends epoch seconds`: range from `activityRange(Date.UTC(2026,11,6))` → the URL has `earliest=1793923200` and `latest=1796515200`
  - `coverageDays › data in the first 2 days is full coverage (30)`; `› 12 days of history` → 12; `› no rows` → 0
  - `queries.lakehouseSearched › keeps ids intact`: for `['a-b']` the pattern contains `a\-b` (escaped) and not `ab`
  - `› whole-name matching` (run the generated pattern as a JS `RegExp` against sample query text): `main` matches `dataset="main"` and `dataset=main | limit 5`, but not `dataset="main_logs"` or `dataset="main-2"`; `a.b` doesn't match `axb`; an id containing `"` produces a doubled `""` in the KQL string
- [ ] **Step 3: Run** `npx vitest run src/data/client.test.ts src/data/lake.test.ts src/data/queries.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement** the three files.
- [ ] **Step 5: Run** `npm run check`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(data): client with hard deadline, Lake runner with completeness and coverage, queries`

### Task 4: Capture and build fixtures (owner signed in to live preview)

**Files:** Create `scripts/build-fixtures.mjs`, `test/fixtures/*`, `test/helpers/fixtures.ts`, `src/data/fixtures.test.ts`

**Interfaces:**
- Produces: `fixture(name: string): unknown` and `fixtureText(name: string): string` in `test/helpers/fixtures.ts` (read from `test/fixtures/`). Fixture files:
  - `licenses-usage.json`, `master-groups.json`, `stream-ai-groups.json`
  - `summary-workers-worker.json`, `summary-workers-edge.json`
  - `group-inputs.json`, `group-outputs.json`, `group-pipelines.json`, `group-routes.json`, `group-jobs.json`, `group-packs.json`, `group-lookups.json`
  - `pack-inputs.json`, `pack-outputs.json`
  - `search-datasets.json`, `search-dashboards.json`, `search-saved.json`, `search-notebooks.json`, `search-engines.json`, `search-packs.json`, `search-lookups.json`
  - `lake-datasets.json`, `lakehouses.json`, `version-count.json`, `settings-insights.json`, `ai-disabled.json`, `metrics-query-top.json`
  - Lake: `search-start.json` (a start reply, including one for a query that finishes at once), and results NDJSON for each query: `lake-activity-input`, `lake-activity-output`, `lake-searches`, `lake-apps`, `lake-ai-assistant`, `lake-ai-conversations`, `lake-detect`, `lake-lakehouse`, `lake-coverage-logs`
  - `lake-failed-job.ndjson` (a query with a syntax error) and `lake-capped.ndjson` (a raw-row query over a busy dataset with `limit=50`, so `persistedEventCount < totalEventCount`)
  - `kv-missing.json`: status and body of `GET /kvstore/stats/v0-missing`

- [ ] **Step 1: Start the live preview.** Run `npm run dev`; the owner signs in at the preview URL in `CLAUDE.md`. The policies are still the broad probe set, so every path above is readable.
- [ ] **Step 2: Capture raw replies outside the repo**, into `~/wrapped-raw/` (never under the project folder). Use the ego-browser skill and attach to the `localhost:5173` iframe as `CLAUDE.md` "Probing from an agent" describes. `fetch` each path, and run each `queries.ts` string through `runSearch`'s calls, saving every reply. **Also record in the commit message:**
  - whether `earliest`/`latest` accept epoch seconds;
  - the `_time` unit in rows (seconds or ms);
  - how long the 2-day coverage query takes;
  - what a KV GET of a missing key returns (404, or an empty 200).

  If epoch seconds are rejected, switch `runSearch` to the accepted form and update its test.
- [ ] **Step 3: Write `scripts/build-fixtures.mjs`** (Node, no deps), reading `~/wrapped-raw/` and writing `test/fixtures/`. It works from an **allowlist**, not a blocklist:
  - **Keep only the fields the readers use:**
    - `items`, `id`, `type`, `disabled`, `source`, `author` (only when it equals `Cribl, Inc.`), `provider`, `engine`, `engineDeleted`, `managedBy`, `lib`, `provisioned`, `isSearch`;
    - `connections[].output/pipeline`, `routes[].output/pipeline/disabled/name`, `conf.functions[].id/disabled`;
    - `schedule.notifications.disabled/items` (items replaced by `[{}]` placeholders of the same length);
    - `startTime`, `inBytes`, `outBytes`, `count`, `insights.enabled`, `disabled`;
    - search headers: `isFinished`, `offset`, `limit`, `persistedEventCount`, `totalEventCount`, `warnings`, `job.id`, `job.status`;
    - Lake rows: only the columns each query's `summarize` produces.

    Everything else is dropped, including any `query`, `user`, `owner`, `createdBy`, `updatedBy`, `userId`, `sessionId`, `title`, `name` and `description`.
  - **Rename identifiers consistently across all files**, with one map for the whole run:
    - group ids → `group_N`; input, output, pipeline, pack, dataset, route ids → `input_N`, `output_N`, `pipeline_N`, `pack_N`, `dataset_N`, `route_N`;
    - in Lake rows, rewrite `<type>:<id>` and `<type>:<pack>.<id>` through the same map so activity still joins to config;
    - kept as they are: `type` values, Cribl built-in names the rules test for (`default`, `devnull`, `cribl`, `criblmetrics`, `passthru`, `default_search`, the built-in providers and Lake datasets, `_flowlogs` suffixes, `sec_ocsf_` prefix), app ids `__cribl_security`, `ai-observability`, `ai-infrastructure` and this app's ids; other app ids → `app_N`;
    - AI channel slugs are kept only if they're in the known assistant map, else `agent:assistant_N`.
  - Write the map to `~/wrapped-raw/id-map.json` (outside the repo) so the owner can check it.
- [ ] **Step 4: Write the test** `src/data/fixtures.test.ts › fixtures hold only allowlisted fields and renamed ids`. Walk every fixture and assert:
  - every object key is in the allowlist above;
  - every `id` / `worker_group` / Lake name value is either a built-in from the kept list or matches `^(group|input|output|pipeline|pack|dataset|route|app|assistant)_\d+$` (with `<type>:` / `agent:` prefixes allowed);
  - no string contains `@`, `cribl.cloud` or whitespace-separated free text longer than 40 characters.
- [ ] **Step 5: Run** `node scripts/build-fixtures.mjs && npx vitest run src/data/fixtures.test.ts`. Expected: PASS. Then the owner skims `test/fixtures/` before the commit.
- [ ] **Step 6: Commit** `test: allowlisted, renamed live fixtures`

### Task 5: Usage (year volume) and footprint

**Files:** Create `src/data/usage.ts`, `src/data/usage.test.ts`, `src/data/footprint.ts`, `src/data/footprint.test.ts`

**Interfaces:**
- Produces:
  - `computeUsage(rows: { startTime: number; inBytes?: number; outBytes?: number }[]): Stat<Usage>`: keep rows in `[YEAR_START, YEAR_END)`. `fail('no 2026 rows')` if there are none; `window.days` = rows kept. Weeks are indexed `floor((t - YEAR_START)/7·DAY)`, with gaps filled with zeros.
  - `reductionPercent(u: Usage): number`: `(1 - out/in)·100`, or 0 when `in` is 0. Callers hide it at ≤ 0.
  - `readFootprint(c: ApiClient): Promise<Footprint>`, where `Footprint = { groups: Group[]; streamGroups; edgeFleets; streamWorkers; edgeNodes; searchGroup; streamAiGroup: Stat<…> }` and `Group = { id: string; type: 'stream'|'edge'|'stream_ai'|'search'|string; isSearch?: boolean }`.
    - It reads `/master/groups` and `/products/stream-ai/groups`, keeping only `type==='stream_ai' && provisioned!==false` and merging without duplicate ids.
    - It reads `/master/summary/workers?filterExp=` with `info.cribl.distMode=="worker"` and `=="managed-edge"` (`items(j)[0]` must be a number, else fail).
    - `configGroups(f)` returns the groups with type stream, edge or stream_ai.
    - Stream AI groups are excluded from `streamGroups`.

- [ ] **Step 1: Write failing tests**
  - `computeUsage › boundaries`: rows at `YEAR_START` (kept), `YEAR_END - DAY` (kept), `YEAR_END` (dropped), `YEAR_START - DAY` (dropped) → 2 days
  - `› sums, busiest day in UTC`: the busiest is the highest `inBytes`; its `t` equals that row's `startTime`
  - `› mid-year start labels real window`: rows from Jun 1 only → `window.days` = row count, `firstDay` = Jun 1
  - `› none in 2026 fails`
  - `reductionPercent`: in 100, out 30 → 70; in 0 → 0; out > in → negative
  - `readFootprint` with fixtures: matches the fixture counts by hand
  - `› a stream_ai group from the product path counts as streamAiGroup true and not as a Stream group`
  - `› node counts filter by distMode`: the request URLs carry `info.cribl.distMode=="worker"` and `=="managed-edge"` (URL-encoded)
  - `› summary 403 makes only that count fail`
  - `› summary reply that isn't a number fails (ShapeError), not 0`
  - `› groups 403 fails every group-derived stat`
- [ ] **Step 2: Run** `npx vitest run src/data/usage.test.ts src/data/footprint.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(data): 2026 usage and footprint`

### Task 6: Per-group config

**Files:** Create `src/data/packs.ts`, `src/data/packs.test.ts`, `src/data/groupConfig.ts`, `src/data/groupConfig.test.ts`

**Interfaces:**
- Consumes: `Group`, `configGroups` (Task 5).
- Produces:
  - `packSource(p: { source?: string; author?: string }): PackSource | 'inherited'`, using the prototype rule:
    - `group:` → inherited;
    - packs.cribl.io, marketplace.cribl.io or github → dispensary;
    - `.crbl` → file;
    - author `Cribl, Inc.` → preinstalled;
    - otherwise built.
  - `readGroupConfig(c: ApiClient, groups: Group[]): Promise<GroupConfig>`:
    ```ts
    export interface GroupConfig {
      inputs: Map<string, { disabled: boolean }> | undefined;   // key "<group>|<type>:<id>"; pack items "<group>|<type>:<pack>.<id>"; undefined if any group/pack read failed
      outputs: Map<string, { disabled: boolean }> | undefined;
      pipelines: Stat<number>; routes: Stat<number>; collectors: Stat<number>;
      packs: Stat<{ total: number; bySource: Record<PackSource, number> }>;   // Stream/Edge only; Search packs added in Task 8
      lookups: Stat<number>; hoarder: Stat<boolean>; guard: Stat<boolean>;
    }
    ```
    The rules, from the spec and the prototype:
    - Pipelines exclude ids starting `pack:`.
    - Routes = the sum of `routes.length`.
    - A pack-scoped item is disabled if the item or its pack is disabled.
    - Guard = an enabled pipeline function with `id==='sensitive_data_scanner'` and not disabled.
    - Hoarder = either of:
      - an enabled input `connections[]` entry to a storage output (`s3, azure_blob, google_cloud_storage, cribl_lake, minio, exabeam, data_lake`) with no pipeline or `passthru`;
      - an enabled route with `pipeline==='passthru'` into a storage output.
    - Any group's read failing for an area makes that area `fail`.
    - Inherited packs are skipped.
    - **No config groups at all** (Search-only): every field is `fail('no stream groups')` and `inputs`/`outputs` are undefined.
    - Each list is read with `items()` (Task 3), so a malformed 2xx reply fails the area.

- [ ] **Step 1: Write failing tests** (fixtures, plus small inline objects for edge cases)
  - `packSource` for each of the five outcomes
  - `› pack items key as type:<pack>.<id> and a disabled pack disables them`
  - `› partial group failure makes summed stat unknown, not lower`: two groups, the second's pipelines read is 403 → `pipelines.ok === false`
  - `› malformed 200 fails the area`: pipelines reply `{}` → `pipelines.ok === false`
  - `› no config groups hides Stream-only stats`
  - `› inherited group copies skipped; same pack in two groups counts twice`
  - `› guard true only for enabled sensitive_data_scanner`
  - `› hoarder via QuickConnect, via passthru route, not via a real pipeline, not when input disabled`
  - `› fixture totals` match hand counts
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run** `npm run check`: PASS.
- [ ] **Step 5: Commit** `feat(data): per-group config, packs, Guard, Data Hoarder`

### Task 7: Activity (active sources and destinations, Top 5, AI sources)

**Files:** Create `src/data/activity.ts`, `src/data/activity.test.ts`

**Interfaces:**
- Consumes: `GroupConfig.inputs/outputs` (Task 6); activity rows from `queries.activity` (Task 3).
- Produces:
  - `mergeActivity(rows): { name: string; group: string; bytes: number }[]`: strips `:tcp`/`:udp` from the name and sums by `group|name`.
  - `classifyActivity(kind: 'input'|'output', rows, cfg: Map|undefined, window: Coverage): { active: Stat<number>; top: TopItem[] | undefined; counted: string[] | undefined }`. A row counts if all of these hold:
    - it has a group;
    - its config entry exists and isn't disabled;
    - it's not output `devnull`, not input `datagen`, and not input `collection`.

    `cfg` undefined → active is fail. `top` is the counted rows, top 5 by bytes.
  - `aiSourcesFrom(counted: string[]): string[]`: keeps the types `anthropic_compliance, anthropic_enterprise_analytics, openai, openai_compliance_logs, bedrock_s3`.
  - `topFromMetrics(kind, json, cfg: Map|undefined): TopItem[] | undefined`: the Monitoring fallback. It applies the same counted rules as `classifyActivity` when `cfg` is known; with `cfg` undefined it returns undefined.
  - Top 5 is one stat with two lists: `top.value.sources` / `.destinations` are each `TopItem[]`, and a side whose read failed is `[]` with `failedSide: 'sources'|'destinations'` set on the value. The slide shows only the side that worked; the stat fails only when both fail.

- [ ] **Step 1: Write failing tests**
  - `› counts only with data and still enabled`
  - `› devnull and datagen never count`
  - `› syslog :tcp/:udp merge into their source`
  - `› collector runs, rows with no group and deleted items do not count`
  - `› config unknown makes active unknown`
  - `› top 5 sorted by bytes, counted only`
  - `› AI sources by type`
  - `topFromMetrics` with `metrics-query-top.json`: devnull and disabled items dropped
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(data): 30-day activity rules`

### Task 8: Search and Lake config, commits

**Files:** Create `src/data/searchConfig.ts`, `src/data/searchConfig.test.ts`

**Interfaces:**
- Produces `readSearchConfig(c: ApiClient): Promise<SearchConfig>`. Every field is a `Stat`:
  - `dashboards`, `notebooks`, `engines`, `lookups`;
  - `savedSearches`: `lib !== 'cribl'`;
  - `alerts`: `schedule.notifications.disabled !== true` and `notifications.items.length > 0`;
  - `searchDatasets`: skip:
    - providers `cribl_edge, cribl_leader, cribl_meta, cribl_s3sample_provider`;
    - ids or providers ending `_flowlogs`;
    - anything with `managedBy`;
    - `cribl_lake` datasets matching `^(cribl_(logs|metrics)|default_(events|logs|metrics|spans))$`;
  - `searchPacks: Stat<{ total; bySource }>`, using `packSource` and skipping inherited;
  - `lakehouseDatasetIds: Stat<string[]>`: `provider==='lakehouse' && engine && !engineDeleted`;
  - `hasSecOcsf: Stat<boolean>`;
  - `lakeDatasets`: `/products/lake/lakes/default/datasets`, minus the same built-in regex;
  - `lakehouses`: `/products/lake/lakes/default/lakehouses`;
  - `commits`: `/version/count` `items[0].count` (must be a number, else fail).
  - Every list goes through `items()`, so a malformed 2xx reply fails that stat.
- Also `mergePacks(a, b): Stat<…>`: fails if either fails, otherwise sums totals and bySource.

- [ ] **Step 1: Write failing tests**
  - `› datasets skip built-ins and samples`
  - `› lake datasets skip the six built-ins`
  - `› alerts need targets and not turned off`
  - `› saved excludes cribl library`
  - `› lakehouse ids exclude deleted engines`
  - `› mergePacks unknown if either unknown`
  - `› malformed 200 is a failed read, not 0` (dashboards reply `{}`)
  - `› fixture counts`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(data): Search and Lake config`

### Task 9: Log-derived stats

**Files:** Create `src/data/logs.ts`, `src/data/logs.test.ts`

**Interfaces:**
- Consumes: `runSearch`, `coverageDays`, `queries` (Task 3); `lakehouseDatasetIds`, `hasSecOcsf` (Task 8).
- Produces pure parsers (the orchestrator in Task 10 calls them on `runSearch` results):
  - `parseSearches(rows, w: Coverage): Stat<number>`
  - `parseApps(rows, w): Stat<string[]>`: drops empty ids, `APP_ID`, and anything starting `__dev__`; dedupes.
  - `parseAiUse(byAssistant, conversations, w): Stat<AiUse>`:
    - `conversations` is the global `dcount` row. If that query failed, the whole stat fails (no fallback to the per-assistant sum, which double-counts);
    - `requests` and `tokens` are sums over the per-assistant rows;
    - `assistants` maps `agent:<slug>` with `{copilot_editor:'AI chat','pipeline-generator-agent':'Pipeline builder','kql-agent':'Search query helper',get_recommended_schemas:'Schema recommender'}`, falling back to the slug.
  - `parseDetect(rows: Stat<rows>, secOcsf: Stat<boolean>): Stat<boolean>`:
    - off if any message includes `Cribl Detect is not enabled`;
    - on if a message starts with `detection alerts: run` or `detection alerts: pass`, or equals `signal notifications: run complete`;
    - else on if `secOcsf` is true;
    - else `fail('unknown')`.
  - `parseLakehouseSearched(rows, ids, w): Stat<string[]>`; returns the original ids whose `d<i>` count is > 0. When ids is empty → `ok([])` with **no window** and no search (nothing to search can't be short of coverage).
  - Every parser treats a missing expected column (for example no `n` in the one summary row) as a `ShapeError` → fail, not 0. Zero rows from a complete `count()` summary is a real 0.

- [ ] **Step 1: Write failing tests**, using NDJSON fixtures and inline rows:
  - `› searches exclude apps and scheduled types`: assert on the query string from `queries.searchesByPeople()`, which contains `t=="standard"`, and parse the fixture
  - `› apps exclude this app and dev builds`: ids `cribl_2026_wrapped`, `__dev__cribl_2026_wrapped`, `__dev__other`, `__cribl_security`, `ai-observability` → `['__cribl_security','ai-observability']`
  - `› Bot Buddy counts a conversation once across assistants`: byAssistant rows 2+2 conversations, global dcount 3 → 3
  - `› conversations unknown when the global dcount fails`
  - `› AI totals and assistant names`: requests and tokens summed; `agent:kql-agent` → `Search query helper`; `agent:assistant_1` → `assistant_1`
  - `› detect on, off, unknown, sec_ocsf fallback`
  - `› lakehouse searched returns original ids`: ids `['a-b','main']`, row `{d0:1,d1:0}` → `['a-b']`
  - `› no lakehouse datasets → ok([]) with no window`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(data): log-derived stats`

### Task 10: `loadStats` orchestrator

**Files:** Create `src/data/load.ts`, `src/data/load.test.ts`, `test/helpers/fakeCribl.ts` (a fake `fetch` that routes paths to fixtures, with overrides per path: status, body, or never-resolve; it records every request path for Task 14)

**Interfaces:**
- Consumes: Tasks 3, 5–9.
- Produces:
  ```ts
  export type StepId = 'usage' | 'footprint' | 'config' | 'activity' | 'search' | 'products';
  export interface Progress { step: StepId; done: StepId[]; detail?: string }
  export interface LoadDeps { fetch: typeof fetch; baseUrl: string; now: () => number; sleep: (ms:number)=>Promise<void> }
  export function loadStats(d: LoadDeps, onProgress?: (p: Progress) => void): Promise<WrappedStats>;
  ```
  Order:
  1. Create the client with `deadlineAt = now() + LOAD_DEADLINE_MS`. Compute `activityRange(now())`; if undefined, every windowed stat fails.
  2. Start the Lake work first, in parallel and not awaited:
     - both activity queries;
     - the five log queries;
     - `coverageDays` for `cribl_metrics` and `cribl_logs`.

     Each windowed stat's `window.days` = that dataset's coverage, capped at 30. **Coverage under 1 day makes the stat `fail('no coverage')`**, never `ok(0)`. Detect uses the last day (`latest - DAY` to `latest`) and has no window.
  3. Read `/m/default_search/search/datasets` next and start the Lakehouse-searched query as soon as the ids are known, so it isn't left with the end of the deadline.
  4. Then usage, footprint, group config, the rest of search config, `/system/settings/insights` (`items[0].insights.enabled`, must be boolean) and `/ai/settings/disabled` (`aiEnabled = ok(disabled === false)` only when `disabled` is a boolean; anything else fails).
  5. Await the activity searches and classify.
  6. Top 5 falls back to Monitoring (`POST /system/metrics/query`, the body from the prototype `topBy`) only if the activity search failed; then `window` is omitted and `recent: true`.
  7. Packs = `mergePacks(group, search)`. Lookups = group + search lookups, failing if either fails.

  Progress details:
  - footprint: `"<N> found so far"` (formatted ingest);
  - config: `"<N> worker groups and fleets"`;
  - activity: `"<S> sources and <D> destinations to check"`.

  It never throws: every failure lands in a `Stat`. **It returns by the deadline:** `loadStats` races everything against `client.deadline`; at the deadline every unfinished stat becomes `fail('deadline')`, the result is sealed, and anything that settles later is ignored (no progress calls, no mutation of the returned object).

- [ ] **Step 1: Write failing tests** (fake Cribl with fixtures; fake `sleep` advances fake `now`):
  - `› full fixture load`: snapshot of `availableCount`, plus specific values hand-checked against fixtures
  - `› a 403 on one stat hides only that stat`: `/m/default_search/search/notebooks` → 403; `notebooks.ok` false, every other stat as in the full load
  - `› 403 on every read`: `allFailed(result)` true
  - `› Lake search failure falls back to recent Top 5 with recent:true and no window`
  - `› deadline mid-groups makes summed stats unknown`: group reads for 2 of 12 groups never resolve; `loadStats` resolves at 150 s fake time with `pipelines.ok` false (not a lower number)
  - `› nothing changes after the deadline`: a hung read resolves after the deadline; the returned object and the progress log are unchanged
  - `› search-only workspace`: groups = one search group; no crash; `streamGroups` = `ok(0)`; `pipelines.ok`, `packs.ok` and `hoarder.ok` are false (`'no stream groups'`)
  - `› coverage under 1 day fails windowed stats`
  - `› AI settings reply without a boolean disabled fails aiEnabled`
  - `› progress steps arrive in order`
  - `› short Lake coverage sets window.days`: coverage 12 days → `searchesRun.window.days === 12`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(data): loadStats orchestrator`

### Task 11: Products, callouts, nudges, explore

**Files:** Create `src/rules/products.ts`, `callouts.ts`, `nudges.ts`, `explore.ts`, with a `.test.ts` for each.

**Interfaces:**
- Produces:
  ```ts
  export type ProductName = 'Stream'|'Edge'|'Search'|'Lake'|'Insights'|'Stream AI'|'Guard'|'Detect';
  export function products(s: WrappedStats): { name: ProductName; used: Stat<boolean> }[]; // all 8, fixed order
  export type CalloutId = 'packrat'|'inquisitor'|'uinerd'|'inspector'|'edgelord'|'bleating'|'speedy'|'conductor'|'hoarder'|'aiagent'|'apps'|'botbuddy';
  export interface Callout { id: CalloutId; name: string; line: string }      // no evidence field
  export function callouts(s: WrappedStats): Callout[];                       // spec table order
  export interface Nudge { id: 'packrat'|'botbuddy'|'hoarder'|'uinerd'; slide: 'built'|'products'|'search'; text: string; href: string }
  export function nudges(s: WrappedStats, explore: ExploreItem[]): Nudge[];
  export interface ExploreItem { id: 'search'|'edge'|'lake'|'apps'|'guard'|'detect'|'streamai'; name: string; line: string; docs: string; learn: string; windowDays?: number }
  export function explore(s: WrappedStats): ExploreItem[];                    // spec order, max 7
  ```
  **Logic.** `rules/logic.ts` exports `and(...xs: Stat<boolean>[]): Stat<boolean>` and `or(...)` with three-valued rules (a known `false` decides `and`, a known `true` decides `or`, otherwise any failed input fails the result), plus `gte(s: Stat<number>, n): Stat<boolean>` and `isZero(s)`. Every product, callout, nudge and explore rule is written with these. Callouts earn only on a known `true`.

  **Products "in use".**
  - Stream: `streamGroups > 0`.
  - Edge: `edgeNodes > 0`.
  - Search: `searchGroup` and (`searchesRun ≥ 1` or `dashboards ≥ 1`).
  - Lake: `lakeDatasets > 0` or `lakehouses > 0` or `lakehouseSearched.length > 0`.
  - Insights: `insights`.
  - Stream AI: `and(aiEnabled, streamAiGroup)`, so AI turned off means not used even if the group read failed. Assistant use never counts.
  - Guard: `guard`.
  - Detect: `detect`.

  **Callout thresholds.** These are exact; test each at the threshold and one below.

  | Callout | Earned when |
  |---|---|
  | Pack Rat | packs.total ≥ 10 |
  | Inquisitor | searchesRun ≥ 30 |
  | UI Nerd | dashboards ≥ 6 |
  | Inspector | notebooks ≥ 5 |
  | Lord of the Edge | edgeNodes ≥ 11 |
  | Bleating Edge | detect true, or Stream AI used true |
  | Speedy Searcher | lakehouseSearched ≥ 1 |
  | Data Conductor | activeDestinations ≥ 4 |
  | Data Hoarder | hoarder true |
  | AI Agent | aiSources ≥ 1, or appsOpened ∩ {`ai-observability`,`ai-infrastructure`} |
  | App Enthusiast | appsOpened.length ≥ 3 |
  | Bot Buddy | aiUse.conversations ≥ 5 |

  Names are from the spec table. Copy the `line` text from `reference/prototype/data.ts` `callouts()`.

  **Nudges.** Each needs its inputs `confirmed`.

  | Nudge | Shown when | Slide | Text | Link |
  |---|---|---|---|---|
  | Pack Rat | packs.total === 0 | built | "No packs yet? Browse the Packs Dispensary" | `https://marketplace.cribl.io/` |
  | Bot Buddy | aiEnabled true and conversations === 0 | products | "Your AI assistant is on. Say hi to it" | `https://docs.cribl.io/stream-ai/` |
  | Data Hoarder | hoarder false | built | "Want a full-fidelity copy? Send a source straight to storage" | `https://docs.cribl.io/lake/` |
  | UI Nerd | dashboards === 0 and searchesRun ≥ 1 | search | "Turn a favorite search into a dashboard" | `https://docs.cribl.io/search/` |

  The nudge copy is proposed; the owner may edit it. **Duplicates use an explicit map:** the UI Nerd nudge is dropped when the Search explore item shows, and the Data Hoarder nudge when the Lake explore item shows. Pack Rat and Bot Buddy are never dropped. A Search-only workspace gets no Pack Rat or Data Hoarder nudge, because those stats are unknown there (Task 6).

  **Explore.** The spec's 7 rules, in this order: search, edge, lake, apps, guard, detect, streamai. Each needs every input `confirmed`.
  - Search: searchesRun === 0 and dashboards === 0.
  - Edge: edgeNodes === 0.
  - Lake: lakeDatasets === 0, lakehouses === 0 and lakehouseSearched empty.
  - Apps: appsOpened empty.
  - Guard: guard false.
  - Detect: detect false.
  - Stream AI: Stream AI used false.

  `windowDays` is the smallest window among the item's inputs, for the "last N days" label. Docs and Learn more URLs are from the spec table; the slide shows Docs only (owner), and `learn` is kept for the release rule on broken Docs links. Copy the `line` text from the prototype `explore()`.

- [ ] **Step 1: Write failing tests**
  - `products › Stream AI only from a Stream AI group (assistant use alone does not count)`
  - `products › Edge in use and Edge explore never both apply` (property: for edgeNodes in `[ok(0), ok(1), fail]`)
  - `callouts › <each of 12> at threshold and just below`
  - `callouts › a failed read never earns`
  - `nudges › <each of 4> at 0`, `› failed read never nudges`, `› UI Nerd dropped with Search item; Data Hoarder dropped with Lake item; Bot Buddy kept with Stream AI item`
  - `logic › and/or three-valued truth table`
  - `products › Stream AI not used when AI is off even if group read failed`
  - `explore › <each of 7> shows on confirmed none`, `› hidden on failed read`, `› hidden on 6-day coverage`, `› shown on 7-day coverage with windowDays 7`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(rules): products, callouts, nudges, explore`

### Task 12: Archetype, level, bright spots, trail

**Files:** Create `src/rules/archetype.ts`, `src/rules/archetype.test.ts`

**Interfaces:**
- Consumes: `products()` (Task 11) for whether Stream is used.
- Produces:
  ```ts
  export type RungId = 'pipelinepro'|'edgeranger'|'datasleuth'|'tokentamer'|'titan';
  export interface Rung { id: RungId; name: string; stop: string; line: string }
  export const RUNGS: Rung[];   // names, stops (Stream, Edge, Search, AI, Detect), lines from reference/prototype/archetype.ts
  export type StatKey = 'ingested'|'reduced'|'destinations'|'pipelines'|'packs'|'edgeNodes'|'edgeFleets'|'searches'|'dashboards'|'alerts'|'aiConversations'|'aiSources'|'apps'|'notebooks';
  export interface BrightSpot { key: StatKey; value: string; unit?: string; label: string; window?: string }
  export interface ArchetypeResult { rung: Rung; level?: number; trail: { stop: string; state: 'reached'|'next' }[];
    next?: Rung | 'done'; brightSpots: BrightSpot[] }
  export function computeArchetype(s: WrappedStats): ArchetypeResult;
  ```
  - Bars and rung stats are the spec's tables, the same as the prototype's `BARS` and `RUNG_STATS`.
  - The level algorithm is the prototype's (best rounded average as rungs are added in order, a shared stat counted once, a rung with 4+ stats drops its weakest step, floor 1, no level when every read value is 0).
  - **Entry bars and next stop use `confirmed()` values only.** An unconfirmed input makes that part of the bar `undefined`, never false.
  - Steps and bright spots use any `ok` value with its real window. The window label is `formatWindow`, or `"30 days"` for 30-day stats at full coverage.
  - Reduced is a candidate only when it rounds to at least 1% (`>= 0.5`), matching how it's shown. `apps` is `appsOpened.length` (already excludes this app).
  - The trail shows the Stream stop only when Stream is known in use (`used` is `ok(true)`).

- [ ] **Step 1: Write failing tests**
  - `› Stream + Search, no Edge is a Data Sleuth with Edge absent from trail`
  - `› Stream + Edge is an Edge Ranger`
  - `› each entry bar at threshold` (Edge 1 node; Sleuth 10 searches or 1 dashboard; Tamer 1 conversation, 1 AI source or 1 app; Titan Detect on plus 1 notebook or 10 searches)
  - `› Titan needs Detect on; Detect unknown never counts`
  - `› 6-day coverage cannot promote` (searches 500 with window 6 → not a Sleuth)
  - `› level averages every rung reached and drops weakest of 4+`
  - `› opening one app never lowers the level` (the same stats ± one app → level ≥ before)
  - `› failed reads left out, never 0`
  - `› every value 0: Pipeline Pro, no level, no bright spots, no next`
  - `› bright spots: step 3+ ranked by value ÷ step-3 bar, then fill by value ÷ step-1 bar, max 3, never 0 or failed, Reduced never ≤ 0`
  - `› bright spot window label shows real short window`
  - `› next stop hidden when rung above unconfirmed; Titan gets 'done'`
  - `› trail starts at Search when Stream unused`, `› and when Stream use is unknown`
  - `› reduced 0.4% is never a bright spot`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(rules): archetype ladder, level, bright spots`

### Task 13: Cache record, policy and boot

**Files:** Create `src/rules/availability.ts` (+ test), `src/cache/kv.ts`, `src/cache/record.ts`, `src/cache/policy.ts`, `src/cache/boot.ts`, with a test for each.

**Interfaces:**
- Produces:
  ```ts
  // rules/availability.ts (in rules/, so cache/ stays free of UI code)
  export type StatSlideId = 'ingested'|'reduced'|'top'|'hoofprint'|'built'|'search'|'ai'|'products';
  export function visibleStatSlides(s: WrappedStats): StatSlideId[];
  ```
  A slide is visible when:
  - ingested: usage ok;
  - reduced: usage ok and `reductionPercent >= 0.5` (it would show as at least 1%);
  - top: top ok with ≥ 1 row on a side that didn't fail;
  - hoofprint: any of the four footprint counts ok;
  - built: any of activeSources, activeDestinations, pipelines, routes, collectors, packs, lookups, commits ok;
  - search: any of searchesRun, engines, dashboards, alerts, notebooks, savedSearches, searchDatasets, lakeDatasets ok;
  - ai: aiUse ok and conversations > 0;
  - products: any product `used` ok.
  ```ts
  // cache/kv.ts
  export function createKv(c: ApiClient): { get(key: string): Promise<string | undefined>; put(key: string, text: string): Promise<void> };
  //   c is a client created WITHOUT deadlineAt. Paths '/kvstore/' + key. A missing key (the shape recorded in Task 4: 404 or empty 200) → undefined; other errors throw
  // cache/record.ts
  export interface CacheRecord { version: typeof STATS_VERSION; year: 2026; computedAt: number; stats: WrappedStats }
  export const CACHE_KEY = `stats/v${STATS_VERSION}`, LOCK_KEY = 'stats/refreshing';   // the only place keys are built
  export function serialize(r: CacheRecord): string;
  export function parseRecord(text: string | undefined): CacheRecord | undefined;   // undefined on bad JSON, wrong version/year, or any STAT_KEYS entry missing or not a valid Stat
  export interface Lock { startedAt: number; finishedAt?: number }
  export function parseLock(text: string | undefined): Lock | undefined;
  // cache/policy.ts
  export const frozen: (now: number) => boolean;   // now >= YEAR_END
  export type BootPlan =
    | { kind: 'show'; record: CacheRecord; refresh: boolean }
    | { kind: 'compute'; save: boolean }
    | { kind: 'wait' };
  export function planBoot(a: { record?: CacheRecord; lock?: Lock; now: number }): BootPlan;
  export function shouldPublish(next: WrappedStats, current: CacheRecord | undefined, now: number): boolean;
  export function staleDays(r: CacheRecord, now: number): number | undefined;  // whole days when age > STALE_NOTE_MS
  // cache/boot.ts
  export type BootState =
    | { phase: 'loading'; progress?: Progress; slow: boolean }
    | { phase: 'ready'; stats: WrappedStats; staleDays?: number };
  export interface BootDeps extends LoadDeps { load?: typeof loadStats }   // injectable for tests
  export function boot(d: BootDeps, on: (s: BootState) => void): Promise<void>;
  export function bootOnce(d: BootDeps, on: (s: BootState) => void): void;   // module-level memo: one run per page, latest listener wins (StrictMode)
  ```
  `planBoot` rules:
  - A lock is active when it has no `finishedAt` and `now - startedAt < LOCK_MS`.
  - With a record: `show`, with `refresh = !frozen(now) && age ≥ FRESH_MS && !activeLock`.
  - No record, frozen: `compute`, `save:false`.
  - No record, active lock: `wait`.
  - Otherwise: `compute`, `save:true`.

  `shouldPublish`:
  - `!frozen(now)`, where `now` is the time of the save, not of the boot;
  - `next` holds no stat computed from a range ending after `YEAR_END` (guaranteed by `activityRange`; assert it);
  - `visibleStatSlides(next).length ≥ 3`;
  - and either no current record, or `availableCount(next) ≥ availableCount(current.stats)`, or `now - current.computedAt > 2·DAY`.

  **Save step (shared by both refresh paths):** re-read `CACHE_KEY` immediately before writing and call `shouldPublish(next, freshlyRead, now())`. Write only if it passes. Then write the lock `{startedAt, finishedAt}`. The lock is best-effort (no conditional writes exist), so this re-read is what keeps two concurrent refreshes from replacing a healthier record with a worse one.

  `boot` flow:
  - A KV read error is treated as no record. Plan, then:
  - **show**: emit `ready` (with `staleDays`).
  - **show with refresh**: also put the lock `{startedAt}`, call `load`, then the save step. The screen never changes.
  - **compute**: emit `loading` with progress, and set `slow:true` after 20 s. Put the lock only when `save` is true. Load, run the save step if `save`, and emit `ready`.
  - **wait**: emit `loading`. Every 5 s re-read **both** the record and the lock: show the record as soon as one parses; switch to compute once the lock is no longer active.
  - KV write errors are swallowed; the story still shows.
  - Never DELETE.

- [ ] **Step 1: Write failing tests**
  - `visibleStatSlides › reduced hidden below 0.5%`, `› ai hidden at 0 conversations`
  - `record › round-trip keeps version, year, computedAt`
  - `parseRecord › rejects bad JSON, wrong version, wrong year, missing stats, a stat that isn't a valid Stat`
  - `record › contains no workspace or org name`: run a full fixture load with `baseUrl` `https://main-acme1234.cribl.cloud/api/v1` **and** one with every read failing; the serialized records contain no `main-`, `acme1234`, `cribl.cloud`, `http` or `@`
  - `planBoot › fresh under 24h shows without refresh`
  - `planBoot › stale shows and refreshes`
  - `planBoot › missing computes and saves`
  - `planBoot › refresh in progress under 4 min not duplicated` (with a record: `refresh:false`; without one: `wait`)
  - `planBoot › after Dec 31 2026 nothing refreshed or saved`
  - `shouldPublish › worse result never replaces a healthier cache under 2 days old`, `› allowed when the cache is over 2 days old`, `› needs 3 stat slides`, `› never after freeze`
  - `boot › failed KV read treated as no cache` (KV GET 500 → loading, then ready)
  - `boot › stale cache: screen does not change mid-visit` (only one `ready` emitted; the record PUT happens after)
  - `boot › all reads failing never saves` (no PUT to `stats/v1`)
  - `boot › two concurrent refreshes keep the healthier record`: two `boot` runs share one fake KV and both see an idle lock; run A's load is healthier but finishes first, run B's is worse and finishes second → the stored record is A's
  - `boot › refresh that crosses the year boundary does not save`: boot at 2026-12-31T23:59Z with a stale record; the fake clock passes `YEAR_END` during the load → no PUT to `stats/v1`
  - `boot › wait path shows a record as soon as it appears`, `› and computes once the lock expires`
  - `boot › saves after a load that hit the deadline` (the KV client has no deadline)
  - `boot › slow note after 20s`
  - `bootOnce › runs one load under double mount`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(cache): KV record, boot plan, best-effort lock, publish rule`

### Task 14: Trim `policies.yml`

**Files:** Modify `config/policies.yml`. Create `src/data/policies.test.ts`.

**Interfaces:**
- Consumes: the request log from `test/helpers/fakeCribl.ts` (Task 10).

- [ ] **Step 1: Write the failing test** `policies › declares every path the data layer calls`.
  - Run `boot` (full load), plus a load where the Lake activity search fails (so the Monitoring fallback runs), against `fakeCribl`, recording every method and path (query string dropped).
  - Parse `config/policies.yml` with a small reader (`object:` and `actions:` lines only).
  - **Matching:** split both into `/` segments. A policy segment `:name` or `*` matches exactly one real segment; any other segment must be equal; segment counts must be equal. The method must be in `actions` (or `actions` is `['*']`). KV paths (`/kvstore/...`) are exempt.
  - Assert every recorded request matches at least one entry.
  - Also assert the reverse: every policy entry matches at least one recorded request, or is the item path paired with a collection that does. This catches unused grants.
- [ ] **Step 2: Run.** Expected: the first assertion passes against the broad file and the reverse one fails. Replace the file with `POLICIES_PLAN.md`'s "Keep" table (collection and item paths), plus `/m/default_search/search/local_search/engines` and `/m/*/search/local_search/engines/*`. Drop every "Drop" row. Keep the read-only comment header. Re-run: PASS.
- [ ] **Step 3: Run** `npm run check`. Expected: PASS. (The live check that nothing returns 403 happens in Task 16, once the app runs end to end.)
- [ ] **Step 4: Commit** `chore(policies): trim to the paths the app uses`

### Task 15: Dev-only mock data

**Files:** Create `src/data/dev/mockStats.ts`, `src/data/dev/mockStats.test.ts`

**Interfaces:**
- Produces `mockStats(kind: 'full'|'sparse'|'failed'|'titan'): WrappedStats`, used by Phase B to view every slide state.
- Every mock object includes the marker string `"__WRAPPED_DEV_MOCK__"` in a `reason` of one failed stat.
- It is loaded only via `if (import.meta.env.DEV && new URLSearchParams(location.search).has('mock')) await import('./data/dev/mockStats')` in `App.tsx` (Task 16).

- [ ] **Step 1: Write the failing test** `› full mock has every slide and ≥ 3 callouts`, `› failed mock is allFailed`.
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Verify exclusion.** Run `npm run build && ! grep -r "__WRAPPED_DEV_MOCK__" dist`. Expected: exit 0 (marker absent).
- [ ] **Step 6: Commit** `feat(dev): mock stats, excluded from production`

---

# Phase B: the story (checked by hand in the live preview)

Every Phase B task ends with a **live check**. Run `npm run dev` with the owner signed in, plus `?mock=full|sparse|failed|titan` in plain `vite` dev. Check these:
- normal motion;
- `prefers-reduced-motion` (DevTools rendering emulation);
- the pause control;
- keyboard only.

Follow `docs/MOTION_BRIEF.md` for every timing; put its tokens in `src/story/motion/motion.css` as CSS custom properties and use only those.

### Task 16: App shell, story model, loading and not-enough screens

**Files:**
- Create: `src/App.tsx`, `src/App.test.tsx`
- Create: `src/story/model.ts`, `src/story/model.test.ts`
- Create: `src/story/Loading.tsx`, `src/story/NotEnough.tsx`
- Create: `src/styles/tokens.css`, `src/styles/base.css`
- Modify: `src/main.tsx`, `index.html`

**Interfaces:**
- Consumes: `bootOnce`, `BootState` (Task 13); rules (Tasks 11–12).
- Produces:
  ```ts
  export type SlideSpec =
    | { id: 'cover' } | { id: StatSlideId } |   // StatSlideId from rules/availability (Task 13) { id: `callout-${CalloutId}`; callout: Callout }
    | { id: 'explore'; items: ExploreItem[] } | { id: 'drumroll' } | { id: 'recap' };
  export type Story = { kind: 'not-enough'; permissionsNote: boolean }
    | { kind: 'story'; slides: SlideSpec[]; archetype: ArchetypeResult; callouts: Callout[]; nudges: Nudge[]; stats: WrappedStats; staleDays?: number };
  export function buildStory(stats: WrappedStats, staleDays?: number): Story;
  ```
  - Order: cover, then the visible stat slides in spec order, then the callouts, then explore (only if it has items), then drumroll, then recap.
  - The story is `not-enough` when fewer than 3 stat slides are visible; `permissionsNote` = `allFailed`.
- Loading copy:
  - title "Wrapping your 2026";
  - a progress bar (`done.length / 6`);
  - a checklist of the 6 steps with their details;
  - rotating lines every 3 s: "Counting every event…", "Herding the goats…", "Measuring your pipelines…", "Checking what you built…", "Asking the Lake what it remembers…";
  - when `slow`: "The first visit takes a minute or two while we add up your year. After that we save a snapshot, so it opens instantly."
- NotEnough copy: "Not enough data yet" / "Come back once this workspace has a little more history." With `permissionsNote`: "We couldn't read this workspace's data. An admin can check the app's **Permissions** settings tab."
- `main.tsx` imports `@fontsource/wix-madefor-display/700.css`, `/800.css`, `@fontsource/wix-madefor-text/400.css`, `/600.css`, `@fontsource/space-grotesk/500.css`, `/600.css`, `@fontsource/source-code-pro/500.css` (install all four packages), plus `styles/*.css`. `index.html` sets `<meta name="color-scheme" content="dark">` and `html{background:#020E1B}` inline for first paint.

- [ ] **Step 1: Write failing tests**
  - `buildStory › fewer than 3 stat slides is not-enough`
  - `› all failed adds permissions note`
  - `› slide order`
  - `› no explore slide when nothing to explore`
  - `App › shows loading then the story` (jsdom; fake fetch with fixtures; first heading "Wrapping your 2026", then the cover heading)
  - `App › 403 everywhere shows not-enough with Permissions note`
  - `App › wrong-version cache shows loading then live result`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check (owner signed in).**
  - Install the trimmed `policies.yml` (Task 14) and watch the `POST /api/v1/apps` reinstall response for validation errors.
  - Load with no cache key (fresh install; never delete it): the checklist runs and finishes. Record the load time.
  - In the network panel, **no Cribl call returns 403** and none is undeclared.
  - A reload shows the story instantly from the cache.
- [ ] **Step 6: Commit** `feat(story): app shell, story model, loading and not-enough`

### Task 17: Paged navigation, builds, controls, focus

**Before starting:** the owner has OK'd "Motion without GSAP" (see Decisions), or this task and Task 18 use GSAP behind the same interfaces.

**Files:** Create `src/story/pager.ts` (+ test), `src/story/Shell.tsx`, `src/story/Controls.tsx`, `src/story/useBuild.ts`, `src/story/useMotionPrefs.ts`, `src/story/Shell.test.tsx`. If the owner OK'd no GSAP, modify the spec's Visual system and Architecture lines to match.

**Interfaces:**
- Produces:
  ```ts
  export interface Pager { wheel(deltaY: number, deltaMode: number, t: number): -1 | 0 | 1;
    touch(dy: number, t: number): -1 | 0 | 1; key(key: string, t: number, focusOnControl: boolean): -1 | 0 | 1 | 'first' | 'last' | null; }
  export function createPager(o?: { threshold?: 60; quietMs?: 220; lockMs?: 750 }): Pager;
  export function useMotionPrefs(): { reduced: boolean; paused: boolean; togglePause(): void };
  ```
  - The Shell renders `SlideSpec[]` as `<section tabIndex={-1} aria-labelledby=…>`.
  - It sets `data-motion="full|reduced|paused"` on the root.
  - `useBuild` uses IntersectionObserver thresholds `[0.08, 0.25, 0.6]`: add `.in` at ≥ 0.25, remove at < 0.08, and set active at > 0.55.
  - Moves call `scrollIntoView({behavior: reduced ? 'auto' : 'smooth'})`, then focus the arriving section.
  - Inner scrollers keep the wheel until they reach an edge (port `innerCanScroll` from the prototype).
  - Controls are always visible: progress dots, ↑/↓, and Pause motion (`aria-pressed`). A CSS `scroll-snap` safety net is fine.
  - When `story.staleDays` is set, show a small "Updated N days ago" note beside the controls.

- [ ] **Step 1: Write failing tests**
  - `pager › small nudge does nothing` (59 px)
  - `› one gesture one slide` (60 px then momentum within 220 ms → 0)
  - `› new gesture after quiet moves again only after 750 ms gap`
  - `› deltaMode 1 lines scaled ×16`
  - `› touch over 50px moves`
  - `› Space and PageDown ignored when a button has focus`
  - `› Home/End`
  - `Shell › arriving slide receives focus`
  - `Shell › pause button toggles data-motion`
  - `Shell › stale note shows "Updated 3 days ago"`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check.** Trackpad flick moves exactly one slide; keyboard and touch work; reduced motion jumps.
- [ ] **Step 6: Commit** `feat(story): paged navigation, builds, controls`

### Task 18: Motion primitives

**Files:** Create `src/story/motion/{Words,Chars,Odometer,Scramble}.tsx`, `motion.css`, `motion.test.tsx`

**Interfaces:**
- Produces:
  - `<Words text hl?: {w: string; c: 'teal'|'violet'|'kumquat'|'cyan'|'lime'}[] />`
  - `<Chars text gradient? />`
  - `<Odometer text />`
  - `<Scramble value suffix? />`

  Each renders `aria-label={finalText}` on the parent and `aria-hidden` on the split parts. Animation is pure CSS keyed off `.in` on the slide and `data-motion` on the root, using the brief's tokens and recipes, with sheen on gradient text. Reduced motion shows the final state; pause stops only the loops. Highlight words use `filter: drop-shadow`, not `text-shadow`.

- [ ] **Step 1: Write failing tests** `› exposes final value to assistive tech, hides split parts` for each primitive.
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check** against the brief's timings, in all three motion modes. Check that gradient and colored text meets WCAG AA against both the darkest and the brightest point of the glow behind it; where it doesn't, use the solid fallback color.
- [ ] **Step 6: Commit** `feat(motion): text and number primitives`

### Task 19: Shader background

**Files:** Create `src/bg/shader.ts`, `src/bg/Background.tsx`. Modify `src/story/Shell.tsx`.

**Interfaces:**
- Produces:
  - `startShader(canvas, o: { still: boolean }): { setPalette(p: Palette): void; freeze(on: boolean): void; snapshot(): HTMLCanvasElement; destroy(): void } | null`, using OGL (`npm i ogl`);
  - `Palette = 'teal'|'violet'|'cyan'|'lime'|'kumquat'`, with the color pairs from the prototype `P` table;
  - `<Background palette paused reduced />`, which falls back to the CSS radial blobs plus an `feTurbulence` grain SVG when the shader returns null.

  Port the prototype's fragment shader. Cap DPR at 1.5. Palette changes ease over 1.2 s. `still` renders one frame. `snapshot()` renders one frame and copies it to a 2D canvas in the same call (or the context uses `preserveDrawingBuffer: true`), so the copy is never blank.

- [ ] **Step 1: Run** `npm run check`. Expected: PASS (no unit test: visual).
- [ ] **Step 2: Live check:**
  - colors shift per slide;
  - the frame is still under reduced motion and frozen on pause;
  - forcing `startShader` to return null shows the CSS fallback;
  - a typical laptop holds ~60 fps.
- [ ] **Step 3: Commit** `feat(bg): OGL shader with CSS fallback`

### Task 20: Cover and stat slides 2–5 with backdrops

**Files:** Create `src/story/slides/{Cover,Ingested,Reduced,Top,Hoofprint}.tsx`, `src/story/backdrops/{GrowthGraph,SavedGraph,RankBars,HoofTrail}.tsx`, `src/story/slides/slides.test.tsx`

**Interfaces:**
- Consumes: `Story` (Task 16), motion primitives (Task 18), `formatBytes`, `formatWindow`.
- Produces: one component per slide, `(props: { story: Extract<Story,{kind:'story'}> })`, each with palette and content per the spec table:
  - **Cover:** "Your 2026 in the *{workspace}* workspace", with the workspace from `workspaceFromApiUrl(window.CRIBL_API_URL)` and the line omitted when undefined. A huge multi-color year. Ian is added here in Task 22.
  - **Top:** the window label is "last 30 days", `formatWindow`, or "recently (last 24 hours)". A side in `failedSide` is not shown.
  - **Backdrops:** port the prototype `Backdrops.tsx` pieces as the brief's "Background visuals" describes. Graphs are hidden with fewer than 3 points.

  Each slide omits any stat that isn't ok.

- [ ] **Step 1: Write failing tests**
  - `› a failed stat is omitted, not 0`: Hoofprint with `edgeNodes` failed has no "Edge nodes" text
  - `› Reduced never renders 0%`
  - `› Top labels the recent fallback`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check** with real data and `?mock=sparse`.
- [ ] **Step 6: Commit** `feat(slides): cover, ingested, reduced, top 5, hoofprint`

### Task 21: Stat slides 6–9, nudges and official logos

**Files:**
- Create: `src/story/slides/{Built,Search,Ai,Products}.tsx`, `src/story/Nudge.tsx`
- Create: `src/story/backdrops/{GearTrain,Magnifier,Robot}.tsx`
- Create: `src/assets/logos/*`, `src/art/icons.tsx`
- Modify: `src/story/slides/slides.test.tsx`

**Interfaces:**
- Consumes: `nudges` from `Story`, `products()`.
- Each stat on Built and Search is name + sub-label, in the spec's order and wording (spec table rows 6–7).
  - The Packs sub-label is "from Dispensary / Uploaded / Built / Preinstalled", listing only the non-zero sources with counts.
- AI slide:
  - conversations is the extra-large number;
  - then "…and the assistant did {formatTokens} tokens of work for you";
  - then Requests and Assistants used, named in the sub-label.
- Products shows the 8 logos, used first and bright, unused dim (22%, grayscale); a failed product is not shown. Below them: "{N} of 8 Cribl products are working for you".
- Logos are copied (not edited) from the official files: `Cribl-Stream-Logo-2C-White.svg`, `Cribl-Edge-Logo-2C-White.svg`, `Cribl-Search-Logo-2C-White.svg`, `Cribl-Lake-Logo-2C-White.svg`, `Cribl_Detect_Logo_2C_White.svg`, `Cribl_StreamAI_Logo_2C_White.svg`, `Cribl-Insights-Mark-cropped.png`, `PROTECT.SECURITY.svg`. Insights and Guard show their name beside the mark.
- `<Nudge>` is a small Kumquat note with an `<a target="_blank" rel="noopener">`, never red.
- **Stat icons** (spec Art plan): `src/art/icons.tsx` exports one new line icon per stat on Hoofprint, Built and Search, drawn fresh in the style of the Cribl icon set (`inspiration/Icons/` as reference only). They are decorative (`aria-hidden`). Add them to the Hoofprint slide too.

- [ ] **Step 1: Write failing tests**
  - `› Products N of 8 counts only used`
  - `› nudge renders on its slide with link`
  - `› AI slide hidden at 0 conversations` (via `buildStory`)
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check.** Then `diff` each `src/assets/logos/*` file against its `inspiration/` original. Expected: identical.
- [ ] **Step 6: Commit** `feat(slides): built, search & lake, AI, products, nudges`

### Task 22: Ian rig, archetype costumes, silhouette and the cover

**Files:** Create `src/art/Ian.tsx`, `src/art/costumes/archetypes.tsx`, `src/art/costumes/index.ts`, `src/art/Silhouette.tsx`, `src/art/Ian.test.tsx`. Modify `src/story/slides/Cover.tsx`.

**Interfaces:**
- Produces:
  - `type Costume = CalloutId | RungId | 'plain'`
  - `COSTUMES: Partial<Record<Costume, FC>>` in `costumes/index.ts` (this task fills `plain` and the 5 rungs; Task 23 adds the 12 callouts)
  - `<Ian costume label />`: `role="img"` with `aria-label`; floaters `aria-hidden`
  - `<Silhouette />`: plain Ian as a glowing silhouette, for the drumroll

  The art follows the spec's Art plan:
  - white fur with a dark-teal outline;
  - two-tone teal horns;
  - teal inner ears and beard;
  - a happy, blinking face;
  - a waving prop arm;
  - no logos.

  Use the prototype `Ian.tsx` and `inspiration/ian/` as visual reference only. Each costume is a separate layer on the shared rig. The 5 archetype costumes are from the spec's table. Idle loops follow the brief. Ian has his own exit animation (420 ms), not "entrance off". Add plain Ian to the Cover (built in Task 20).

- [ ] **Step 1: Write the failing test** `› every RungId has a costume`, `› Ian exposes its label and hides floaters`.
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check:** the cover and each archetype costume (temporary `?costume=` dev switch in `App.tsx`, DEV only); still under reduced motion, frozen on pause; no rectangle behind Ian.
- [ ] **Step 6: Commit** `feat(art): Ian rig, archetype costumes, silhouette`

### Task 23: Callout costumes and callout pages

**Files:** Create `src/art/costumes/callouts.tsx`, `src/story/slides/Callout.tsx`. Modify `src/art/costumes/index.ts`, `src/art/Ian.test.tsx`.

**Interfaces:**
- Consumes: `<Ian>`, `COSTUMES` (Task 22); `Callout` (Task 11).
- The 12 callout costumes are from the spec's Callouts table, one layer each.
- The callout page shows the name in huge gradient `<Chars>`, the `line`, and Ian in that costume. Outgoing and incoming Ian cross-fade with no gap.

- [ ] **Step 1: Write the failing test** `› every CalloutId has a costume`.
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check** with `?mock=full`: every callout page, Ian cross-fading between them with no gap, all three motion modes.
- [ ] **Step 6: Commit** `feat(art): callout costumes and pages`

### Task 24: Still to explore, drumroll, recap

**Files:** Create `src/story/slides/{Explore,Drumroll,Recap}.tsx`, `src/story/backdrops/Rocket.tsx`, `src/story/Trail.tsx`. Modify `src/story/slides/slides.test.tsx`.

**Interfaces:**
- Consumes: `ArchetypeResult` (Task 12), `ExploreItem` (Task 11), `<Ian>` / `<Silhouette>` (Task 22), callout names (Task 11).
- **Explore:** each item shows its name, line and a "Docs" link (new tab). When `windowDays < 30` it adds "(last N days)". A rocket backdrop. Never red.
- **Drumroll:** the spec's copy and sequence, with the fixed violet palette. It never renders archetype data: the component takes no props.
- **Recap:** "You were a…", the name letter reveal, Ian in the archetype costume, "Level N" (no "of 5"), the rung `line`, the trail, up to 3 bright spots, and callout badges (names only; the row is hidden when there are none).
  - The next-stop line is "Next stop: {name}", or "You've walked the whole trail" for `done`.
  - When there's no level and no bright spots: "Your journey starts here".
  - The Share button appears after the build.

- [ ] **Step 1: Write failing tests**
  - `› drumroll contains no archetype name`
  - `› recap shows "Level 4", never "of 5"`
  - `› badges hidden when no callouts`
  - `› every value 0 shows "Your journey starts here" and no 0`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check** with `?mock=titan` and real data.
- [ ] **Step 6: Commit** `feat(slides): explore, drumroll, recap`

### Task 25: Share card and share menu

**Files:** Create `src/share/card.ts`, `src/share/card.test.ts`, `src/share/ShareMenu.tsx`

**Interfaces:**
- Consumes: `ArchetypeResult`, `Callout[]`, `Background.snapshot()`.
- Produces:
  ```ts
  export interface CardContent { title: 'MY 2026 IN CRIBL'; archetype: string; level?: number; trail: ArchetypeResult['trail'];
    nextText?: string; brightSpots: BrightSpot[]; badges: string[] }
  export function cardContent(story: Extract<Story,{kind:'story'}>): CardContent;   // pure; no names
  export function renderCard(bg: HTMLCanvasElement | null, c: CardContent, ian: SVGSVGElement): Promise<HTMLCanvasElement>; // 1080×1080
  ```
  - `renderCard` awaits `document.fonts.load` for each family and weight it uses before drawing. It follows the spec's layout, with a white-to-accent gradient on the numbers and Ian rasterized from his SVG.
  - Download and Open use JPEG at 0.92; Copy uses PNG via `ClipboardItem`.
  - `ShareMenu` offers Download, Copy image and Open image. A blocked download can't be detected inside the sandboxed iframe, so after Download it always shows, inline: "Nothing downloaded? Downloads can be blocked here. Try Copy image or Open image." Copy and Open report their own errors inline.

- [ ] **Step 1: Write the failing test** `cardContent › never includes workspace, org or person names`. Set `window.CRIBL_API_URL` to `https://zebrawks-acme1234.cribl.cloud/api/v1` and render the Cover to confirm "zebrawks" is on screen. Then build `cardContent(story)` from the same fixture stats with callouts earned; `JSON.stringify` of it must not contain `zebrawks`, `acme1234`, `cribl.cloud` or `@`, and `badges` must equal the callout names only.
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check.** All three options in the live preview; the image matches the on-screen recap; no gray box behind Ian; JPEG ≈ 0.5 MB.
- [ ] **Step 6: Commit** `feat(share): 1080 recap card with download, copy, open`

### Task 26: Accessibility pass, README and release checklist

**Files:**
- Create: `src/a11y.test.tsx`
- Modify: `README.md`
- Create: `docs/RELEASE_CHECKLIST.md`

- [ ] **Step 1: Write the failing test** `a11y › no axe violations on every slide`. Render the Shell with `mockStats('full')` and `('sparse')`, add `.in` to every section, run `axe.run(container)`, and expect `violations` to equal `[]`. Color contrast is skipped in jsdom.
- [ ] **Step 2–4:** Run, fix the violations, then `npm run check` (PASS).
- [ ] **Step 5: README** (Marketplace overview, Markdown only):
  - what the app shows;
  - that it is read-only;
  - **Search cost:** about 1–2 minutes of the customer's Search compute on the first visit, then usually once a day, only when someone opens the app (two people opening it at the same moment can each trigger one);
  - activity windows of about 30 days (the Lake retention);
  - the share image contains no names.
- [ ] **Step 6: `docs/RELEASE_CHECKLIST.md`.** Copy the spec's release gates as checkboxes, plus:
  - keyboard-only and screen-reader walk-through of the whole story;
  - download re-test after the first real deploy;
  - performance on a typical laptop;
  - GSAP licensing (or "not used" if the owner OK'd CSS-only motion);
  - **Search permission scope:** the app's grant on `/m/default_search/search/query` and `/m/*/search/jobs/*` can't be limited to the app's own queries, so anyone the app is shared with could run other searches through it from the browser console. Confirm this is acceptable for an admin-only app, and follow up on the platform-team question about backend dataset access (a yes moves the searches to a backend);
  - nudge copy and the nudge ↔ explore duplicate map confirmed by the owner.
- [ ] **Step 7: Live check.** Keyboard-only through the whole story; VoiceOver reads final numbers, not digits.
- [ ] **Step 8: Commit** `chore: a11y tests, README, release checklist`
