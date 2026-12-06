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
- Tests never call a live Cribl. Fixtures are scrubbed copies of real responses.
- Inject `fetch`, base URL, `now` and `sleep` into all data code. No `window` access under `src/data`, `src/rules` or `src/cache`, so that code could later run in a backend.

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
| CSS keyframes keyed off an `.in` class, hand-written wheel handler | Kept as the mechanism (owner approved the feel). The navigation logic moves into a pure, tested `pager.ts` |

## Decisions this plan makes (owner may override)

- **Motion without GSAP.** The approved prototype's feel comes from CSS animations plus IntersectionObserver, so the build keeps that and skips GSAP and Lenis. This removes the GSAP licensing release gate. All motion goes through `src/story/motion/`, so GSAP can be added there later.
- **Monitoring fallback for Top 5 only.** If the Lake activity search fails, Top 5 falls back to `POST /system/metrics/query` labeled "recently (last 24 hours)". Active source and destination counts stay unknown, because a 1-day window isn't "30 days".
- **Whole-load deadline is 180 s.** That matches the 3-minute refresh lock. A read still running at the deadline fails as `deadline`.
- `STATS_VERSION = 1` is a code constant, not the `package.json` version, which `npm run package` bumps.

## Review Focus

1. **A workspace with no Stream groups at all** (Search-only, or every group is Edge). Expect no crash; "What you built" is hidden or partial; the trail starts at Search; Stream is unused on Products. Test: `loadStats › search-only workspace` (Task 10) and `archetype › trail starts at Search when Stream unused` (Task 12).
2. **50+ groups hitting the whole-load deadline.** Expect the summed stats to be unknown, never a lower number. Test: `loadStats › deadline mid-groups makes summed stats unknown` (Task 10).
3. **The KV record is garbage, from an old version or another year.** Expect it treated as missing (loading screen, live compute), never a crash or old numbers. Test: `parseRecord › rejects bad JSON, wrong version, wrong year, missing stats` (Task 13).
4. **An NDJSON reply that is header-only and finished, vs. one that never finishes.** Expect a finished empty result to give a real 0; a never-finished one gives unknown at the deadline. Test: `runSearch › header-only finished is empty` and `› never finished times out` (Task 3).
5. **License rows starting mid-year or on UTC day boundaries.** Expect a row at exactly `YEAR_END` excluded, a row at exactly `YEAR_START` included, and the window labeled with real days when rows start after Jan 1. Test: `computeUsage › boundaries` and `› mid-year start labels real window` (Task 5).

---

## File structure

```
reference/prototype/          old prototype (moved, ignored by tsc and oxlint)
src/
  main.tsx                    imports fonts and global CSS, renders <App/>
  App.tsx                     boot state → Loading | NotEnough | Story
  config.ts                   YEAR, YEAR_START, YEAR_END, STATS_VERSION, APP_ID, limits, DAY
  data/
    types.ts                  Stat<T>, Window, WrappedStats, helpers ok/fail/confirmed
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
    products.ts  callouts.ts  nudges.ts  explore.ts  archetype.ts
  cache/
    kv.ts  record.ts  policy.ts  boot.ts
  story/
    availability.ts           visibleStatSlides(stats)
    model.ts                  buildStory()
    pager.ts                  paged-navigation state machine
    Shell.tsx  Controls.tsx  useBuild.ts  useMotionPrefs.ts
    Loading.tsx  NotEnough.tsx
    motion/  Words.tsx Chars.tsx Odometer.tsx Scramble.tsx motion.css
    slides/  one component per slide
    backdrops/ GrowthGraph SavedGraph RankBars HoofTrail GearTrain Magnifier Robot Rocket
  bg/      shader.ts  Background.tsx
  art/     Ian.tsx  costumes.tsx  Silhouette.tsx
  share/   card.ts  ShareMenu.tsx
  assets/logos/
  styles/  tokens.css  base.css
test/fixtures/                scrubbed real responses (*.json, *.ndjson)
scripts/scrub-fixtures.mjs
```

Tests are co-located as `*.test.ts(x)`. UI tests start with `// @vitest-environment jsdom`.

---

# Phase A: data, rules and cache (test-driven)

### Task 1: Baseline, tooling and cleanup

**Files:**
- Modify: `.gitignore`, `package.json`, `tsconfig.json`, `tsconfig.node.json`, `.oxlintrc.json`, `src/main.tsx`, `vite.config.ts` (only if a backend plugin import breaks)
- Create: `vitest.config.ts`, `src/config.ts`, `src/config.test.ts`
- Move: `src/prototype/` → `reference/prototype/`
- Delete: `config/backend.yml`, `config/schedules.yml`, `backend/`, `tsconfig.backend.json`, `src/App.tsx`, `src/App.css`

**Interfaces:**
- Produces: `npm test`, `npm run check`. `src/config.ts` exports:
  - `APP_ID = 'cribl_2026_wrapped'`, `YEAR = 2026`
  - `YEAR_START = Date.UTC(2026,0,1)`, `YEAR_END = Date.UTC(2027,0,1)`, `DAY = 86_400_000`
  - `STATS_VERSION = 1`, `MAX_IN_FLIGHT = 6`, `LOAD_DEADLINE_MS = 180_000`
  - `SEARCH_DEADLINE_MS = 120_000`, `SEARCH_POLL_MS = 2_000`, `SEARCH_LIMIT = 1000`
  - `MIN_COVERAGE_DAYS = 7`, `FRESH_MS = 24*3600_000`, `STALE_NOTE_MS = 2*DAY`, `LOCK_MS = 180_000`

- [ ] **Step 1: Ask the owner before the first commit.** The repo has no commits. `.gitignore` already excludes `build/`, `openapi.json`, `.claude/settings.local.json` and `.env*` (added 2026-12-06). With approval, commit everything else on `main` as "chore: baseline before build", then `git switch -c build/wrapped`.
- [ ] **Step 2: Move the prototype and remove the backend.** Move with `git mv src/prototype reference/prototype`. Remove the backend exactly as `AGENTS.md` "If your app is frontend-only" says, including dropping `tsconfig.backend.json` from `tsconfig.json` `references`. Keep `apps build` in the `build` script. The spec's "tsc -b (frontend and backend)" now means app and node configs only.
- [ ] **Step 3: Install test tooling.** Run `npm i -D vitest jsdom @testing-library/react @testing-library/dom axe-core`. Check that `npm ls vite` satisfies vitest's peer range (`^8`). Add the scripts `"test": "vitest run"` and `"check": "oxlint --deny-warnings && tsc -b && vitest run"`. In `.oxlintrc.json` add `"ignorePatterns": ["reference/**", "dist/**", "build/**"]`. Add `vitest.config.ts` to `tsconfig.node.json` `include`. Set `vitest.config.ts` to `environment: 'node'` and `include: ['src/**/*.test.{ts,tsx}']`, using `@vitejs/plugin-react`.
- [ ] **Step 4: Write the failing test** `src/config.test.ts › year bounds are UTC 2026`: assert `YEAR_START === 1767225600000` and `YEAR_END === 1798761600000`.
- [ ] **Step 5: Run** `npx vitest run src/config.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 6: Create `src/config.ts`** with the constants above. Make `src/main.tsx` render a placeholder `<main>Cribl Wrapped 2026</main>` (replaced in Task 16).
- [ ] **Step 7: Run** `npm run check`. Expected: lint, types and 1 test pass. Then `npm run build` succeeds.
- [ ] **Step 8: Commit** (if approved): `chore: vitest, check script, frontend-only, prototype to reference/`

### Task 2: Stat types and formatting

**Files:** Create `src/data/types.ts`, `src/data/format.ts`, `src/data/format.test.ts`, `src/data/types.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export interface Window { days: number }               // real coverage, ≤ 30 for Lake stats, ≤ 365 for year
  export type Stat<T> = { ok: true; value: T; window?: Window } | { ok: false; reason: string };
  export const ok: <T>(value: T, window?: Window) => Stat<T>;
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
    top: Stat<{ sources: TopItem[]; destinations: TopItem[]; recent: boolean }>; // windowed unless recent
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
  - `formatWindow(w?: Window): string | undefined`: undefined if no window or days ≥ 30, else `"${days} days"`
  - `workspaceFromApiUrl(url: string): string | undefined`

- [ ] **Step 1: Write failing tests**
  - `formatBytes(2_100_000_000_000)` → `{value:'2.1',unit:'TB'}`; `formatBytes(0)` → `{value:'0.0',unit:'B'}`; `formatBytes(150e9)` → `{value:'150',unit:'GB'}`
  - `formatTokens(945_000)` → `'945K'`; `formatTokens(1_200_000)` → `'1.2M'`; `formatTokens(12)` → `'12'`
  - `formatWindow({days:12})` → `'12 days'`; `formatWindow({days:30})` → `undefined`
  - `workspaceFromApiUrl('https://main-infallible-woger-fhvvwq3.cribl.cloud/api/v1')` → `'main'`; `'https://localhost:9000/api/v1'` → `undefined`; `'not a url'` → `undefined`
  - `confirmed(ok(0,{days:7}))` true; `confirmed(ok(0,{days:6}))` false; `confirmed(ok(3))` true; `confirmed(fail('403'))` false
  - `allFailed` on a stats object built with every key `fail('x')` → true; `availableCount` counts ok keys
- [ ] **Step 2: Run** `npx vitest run src/data`. Expected: FAIL.
- [ ] **Step 3: Implement** both files. Add a test helper `src/data/testStats.ts` exporting `failedStats(): WrappedStats` (every key failed) and `withStats(patch: Partial<WrappedStats>): WrappedStats`. Every later rules test builds inputs with these.
- [ ] **Step 4: Run** `npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(data): Stat types and formatting`

### Task 3: API client, Lake search runner and queries

**Files:** Create `src/data/client.ts`, `src/data/client.test.ts`, `src/data/lake.ts`, `src/data/lake.test.ts`, `src/data/queries.ts`

**Interfaces:**
- Produces (`client.ts`):
  ```ts
  export class ApiError extends Error { status: number; path: string }  // 0 = deadline/network; assign fields in the constructor (no parameter properties)
  export interface ClientDeps { fetch: typeof fetch; baseUrl: string; now: () => number; sleep: (ms: number) => Promise<void>;
    random?: () => number; maxInFlight?: number; deadlineAt?: number }
  export interface ApiClient {
    getJson<T = unknown>(path: string): Promise<T>; getText(path: string): Promise<string>;
    postJson<T = unknown>(path: string, body: unknown): Promise<T>; putText(path: string, body: string): Promise<void>;
  }
  export function createClient(d: ClientDeps): ApiClient;
  export const items: <T = any>(j: unknown) => T[];   // j.items if an array, else []
  ```
  Behavior: at most `maxInFlight` (default `MAX_IN_FLIGHT`) requests in flight, per client. A 429 is retried up to 4 times, waiting `Retry-After` seconds if present, else `800·2^attempt + random()·400` ms. A non-OK status throws `ApiError(status, path)`. A call started at or after `deadlineAt` throws `ApiError(0, path)` without fetching.
- Produces (`lake.ts`):
  ```ts
  export interface Range { earliest: number; latest: number }  // epoch ms
  export class LakeError extends Error { kind: 'no-job' | 'timeout' | 'truncated' }
  export function activityRange(now: number): Range | undefined; // latest=min(now,YEAR_END); earliest=max(YEAR_START, latest-30·DAY); undefined if earliest>=latest
  export function runSearch(c: ApiClient, query: string, range: Range,
    o: { now: () => number; sleep: (ms:number)=>Promise<void>; limit?: number; deadlineMs?: number; pollMs?: number }): Promise<Record<string, unknown>[]>;
  export function coverageDays(c: ApiClient, dataset: 'cribl_logs' | 'cribl_metrics', range: Range, o: …same o): Promise<number>;
  ```
  `runSearch` makes this call:
  `GET /m/default_search/search/query?query=…&earliest=<sec>&latest=<sec>&limit=<limit>`, with times in epoch seconds. Then:
  - read the job from `job.id`; throw `no-job` if there is none;
  - if the first reply isn't `isFinished`, poll `GET /m/default_search/search/jobs/{id}/results?limit=<limit>` every `pollMs`;
  - parse NDJSON: line 1 is the header, the rest are rows;
  - throw `timeout` once `deadlineMs` has passed without `isFinished`;
  - throw `truncated` when the row count is ≥ `limit`.

  `coverageDays` runs `queries.coverage(dataset)` and returns `floor((range.latest - max(earliestMs, range.earliest)) / DAY)`, or 0 when there are no rows.
- Produces (`queries.ts`): one exported function per query, each returning a KQL string. Start from the prototype's strings and apply these changes:
  - `activity(kind: 'input'|'output')`: the prototype `lakeActivity` query, unchanged.
  - `searchesByPeople()`: `dataset="cribl_logs" channel=="SearchAuditLogger" message=="search finished" | extend app=tostring(stats.appId), t=tostring(stats.type) | where isempty(app) and (t=="standard" or t=="dashboard") | summarize n=count()`
  - `appsOpened()`, `aiByAssistant()`, `aiConversations()`, `detect()`: the prototype strings.
  - `lakehouseSearched(ids: string[])`: the prototype builder. It strips ids to `[A-Za-z0-9_]` and matches whole tokens with `\b`.
  - `coverage(dataset)`: `dataset="<dataset>" | summarize earliest=min(_time)`

- [ ] **Step 1: Write failing client tests** with a fake `fetch` (a queue of `Response`s) and a recording `sleep`:
  - `limits in-flight to 6`: start 10 `getJson`; when the fake fetch is held, its call count is 6
  - `retries 429 honoring Retry-After`: replies 429 (`retry-after: 2`) then 200; `sleep` called with 2000; result returned
  - `gives up after 4 retries`: 5× 429 → throws `ApiError` with status 429
  - `throws ApiError on 403 with path`
  - `deadline`: `now() >= deadlineAt` → throws status 0 and fetch is never called
  - `putText sends text/plain`: the method is PUT, `content-type: text/plain`, and the body is the string unchanged
- [ ] **Step 2: Write failing Lake tests**:
  - `activityRange(Date.UTC(2026,11,6))` → `{earliest: Date.UTC(2026,10,6), latest: Date.UTC(2026,11,6)}`
  - `activityRange(Date.UTC(2027,1,1))` → latest `YEAR_END`, earliest `YEAR_END - 30·DAY`
  - `activityRange(Date.UTC(2026,0,10))` → earliest `YEAR_START`
  - `runSearch › header-only finished is empty`: the first reply has `isFinished:true` and no rows → `[]`, with no poll
  - `runSearch › polls until finished and parses NDJSON rows`
  - `runSearch › never finished times out`: a fake `now` advances 2 s per `sleep`; throws `LakeError` kind `timeout` after 120 s
  - `runSearch › rows at limit are truncated`: `limit: 3` with 3 rows → kind `truncated`
  - `runSearch › sends epoch seconds`: the request URL has `earliest=1762387200`
  - `coverageDays › 12 days of history in a 30-day range` → 12; `› no rows` → 0
  - `queries.lakehouseSearched(['main','a-b'])` contains `\bmain\b` and `\bab\b`
- [ ] **Step 3: Run** `npx vitest run src/data/client.test.ts src/data/lake.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement** the three files.
- [ ] **Step 5: Run** `npm run check`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(data): rate-limited client, Lake runner with deadline/coverage/truncation, queries`

### Task 4: Capture and scrub fixtures (owner signed in to live preview)

**Files:** Create `scripts/scrub-fixtures.mjs`, `test/fixtures/*`, `src/data/fixtures.test.ts`

**Interfaces:**
- Produces: these fixture files, loaded by later tests with `readFileSync(new URL('../../test/fixtures/<name>', import.meta.url))`:
  - `licenses-usage.json`, `master-groups.json`, `stream-ai-groups.json`
  - `summary-workers-worker.json`, `summary-workers-edge.json`
  - `group-inputs.json`, `group-outputs.json`, `group-pipelines.json`, `group-routes.json`, `group-jobs.json`, `group-packs.json`, `group-lookups.json`
  - `pack-inputs.json`, `pack-outputs.json`
  - `search-datasets.json`, `search-dashboards.json`, `search-saved.json`, `search-notebooks.json`, `search-engines.json`, `search-packs.json`, `search-lookups.json`
  - `lake-datasets.json`, `lakehouses.json`, `version-count.json`, `settings-insights.json`, `ai-disabled.json`, `metrics-query-top.json`
  - Lake NDJSON: `lake-activity-input.ndjson`, `lake-activity-output.ndjson`, `lake-searches.ndjson`, `lake-apps.ndjson`, `lake-ai-assistant.ndjson`, `lake-ai-conversations.ndjson`, `lake-detect.ndjson`, `lake-lakehouse.ndjson`, `lake-coverage-logs.ndjson`, `lake-search-start.json`

- [ ] **Step 1: Start the live preview.** Run `npm run dev`; the owner signs in at the preview URL in `CLAUDE.md`. The policies are still the broad probe set, so every path above is readable.
- [ ] **Step 2: Capture.** Use the ego-browser skill and attach to the `localhost:5173` iframe as `CLAUDE.md` "Probing from an agent" describes. `fetch` each path and each `queries.ts` string through `runSearch`'s two calls, and save the raw bodies. **Also verify and note in the commit message:**
  - that `earliest`/`latest` accept epoch seconds;
  - the `_time` unit in rows (seconds or ms);
  - how long `coverage('cribl_logs')` takes.

  If epoch seconds are rejected, switch `runSearch` to the accepted form and update its test.
- [ ] **Step 3: Write `scripts/scrub-fixtures.mjs`** (Node, no deps). For every file under `test/fixtures/`, it replaces:
  - emails → `user@example.com`;
  - `*.cribl.cloud` hosts → `ws-example.cribl.cloud`;
  - other hostnames and IPs in `host`/`hostname`/`ip` fields → `host-N` / `10.0.0.N`;
  - fields named `user`, `username`, `author` (except the value `Cribl, Inc.`), `query`, `prompt`, `description`, `name` inside commit objects → `"redacted"`.

  It keeps ids, types, counts, `source`, `provider`, `connections` and `disabled`.
- [ ] **Step 4: Write the test** `src/data/fixtures.test.ts › fixtures are scrubbed`. For every fixture file, assert there is:
  - no match for `/[\w.+-]+@[\w-]+\.[\w.]+/` other than `user@example.com`;
  - no `cribl.cloud` host other than `ws-example`;
  - no `"query":"` value other than `"redacted"`;
  - no org id from `CRIBL_API_URL` (read it from the env var `WRAPPED_ORG_ID` if set, else skip that assertion).
- [ ] **Step 5: Run** `node scripts/scrub-fixtures.mjs && npx vitest run src/data/fixtures.test.ts`. Expected: PASS. Then spot-read two files by eye.
- [ ] **Step 6: Commit** `test: scrubbed live fixtures`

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
  - `› summary 403 makes only that count fail`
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

- [ ] **Step 1: Write failing tests** (fixtures, plus small inline objects for edge cases)
  - `packSource` for each of the five outcomes
  - `› pack items key as type:<pack>.<id> and a disabled pack disables them`
  - `› partial group failure makes summed stat unknown, not lower`: two groups, the second's pipelines read is 403 → `pipelines.ok === false`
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
  - `classifyActivity(kind: 'input'|'output', rows, cfg: Map|undefined, window: Window): { active: Stat<number>; top: TopItem[] | undefined; counted: string[] | undefined }`. A row counts if all of these hold:
    - it has a group;
    - its config entry exists and isn't disabled;
    - it's not output `devnull`, not input `datagen`, and not input `collection`.

    `cfg` undefined → active is fail. `top` is the counted rows, top 5 by bytes.
  - `aiSourcesFrom(counted: string[]): string[]`: keeps the types `anthropic_compliance, anthropic_enterprise_analytics, openai, openai_compliance_logs, bedrock_s3`.
  - `topFromMetrics(json): TopItem[]`: the Monitoring fallback; drops `devnull*` destinations.

- [ ] **Step 1: Write failing tests**
  - `› counts only with data and still enabled`
  - `› devnull and datagen never count`
  - `› syslog :tcp/:udp merge into their source`
  - `› collector runs, rows with no group and deleted items do not count`
  - `› config unknown makes active unknown`
  - `› top 5 sorted by bytes, counted only`
  - `› AI sources by type`
  - `topFromMetrics` with `metrics-query-top.json`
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
  - `commits`: `/version/count` `items[0].count`.
- Also `mergePacks(a, b): Stat<…>`: fails if either fails, otherwise sums totals and bySource.

- [ ] **Step 1: Write failing tests**
  - `› datasets skip built-ins and samples`
  - `› lake datasets skip the six built-ins`
  - `› alerts need targets and not turned off`
  - `› saved excludes cribl library`
  - `› lakehouse ids exclude deleted engines`
  - `› mergePacks unknown if either unknown`
  - `› fixture counts`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(data): Search and Lake config`

### Task 9: Log-derived stats

**Files:** Create `src/data/logs.ts`, `src/data/logs.test.ts`

**Interfaces:**
- Consumes: `runSearch`, `coverageDays`, `queries` (Task 3); `lakehouseDatasetIds`, `hasSecOcsf` (Task 8).
- Produces pure parsers (the orchestrator in Task 10 calls them on `runSearch` results):
  - `parseSearches(rows, w: Window): Stat<number>`
  - `parseApps(rows, w): Stat<string[]>`: drops empty ids, `APP_ID`, and anything starting `__dev__`; dedupes.
  - `parseAiUse(byAssistant, conversations, w): Stat<AiUse>`:
    - `conversations` is the global `dcount` row; it falls back to the sum only if that query failed;
    - `assistants` maps `agent:<slug>` with `{copilot_editor:'AI chat','pipeline-generator-agent':'Pipeline builder','kql-agent':'Search query helper',get_recommended_schemas:'Schema recommender'}`, falling back to the slug.
  - `parseDetect(rows: Stat<rows>, secOcsf: Stat<boolean>): Stat<boolean>`:
    - off if any message includes `Cribl Detect is not enabled`;
    - on if a message starts with `detection alerts: run` or `detection alerts: pass`, or equals `signal notifications: run complete`;
    - else on if `secOcsf` is true;
    - else `fail('unknown')`.
  - `parseLakehouseSearched(rows, ids, w): Stat<string[]>`; when ids is empty → `ok([], w)` with no search.

- [ ] **Step 1: Write failing tests**, using NDJSON fixtures and inline rows:
  - `› searches exclude apps and scheduled types`: assert on the query string from `queries.searchesByPeople()`, which contains `t=="standard"`, and parse the fixture
  - `› apps exclude this app and dev builds`: ids `cribl_2026_wrapped`, `__dev__cribl_2026_wrapped`, `__dev__other`, `__cribl_security`, `ai-observability` → `['__cribl_security','ai-observability']`
  - `› Bot Buddy counts a conversation once across assistants`: byAssistant rows 2+2 conversations, global dcount 3 → 3
  - `› detect on, off, unknown, sec_ocsf fallback`
  - `› Speedy Searcher whole-token`: the `lakehouseSearched(['main'])` regex must not match `dataset="main_logs"` (test the regex in JS with the same pattern)
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(data): log-derived stats`

### Task 10: `loadStats` orchestrator

**Files:** Create `src/data/load.ts`, `src/data/load.test.ts`, `src/data/fakeCribl.ts` (test helper: a fake `fetch` that routes paths to fixtures, with overrides per path: status, body, or never-resolve)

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

     Each windowed stat's `window.days` = that dataset's coverage, capped at 30. Detect uses `-1d` and has no window.
  3. Then usage, footprint, group config, search config, `/system/settings/insights` (`items[0].insights.enabled`) and `/ai/settings/disabled` (`aiEnabled = disabled !== true`).
  4. Await the activity searches and classify.
  5. Run Lakehouse searched (it needs the dataset ids).
  6. Top 5 falls back to Monitoring (`POST /system/metrics/query`, the body from the prototype `topBy`) only if the activity search failed; then `window` is omitted and `recent: true`.
  7. Packs = `mergePacks(group, search)`. Lookups = group + search lookups, failing if either fails.

  Progress details:
  - footprint: `"<N> found so far"` (formatted ingest);
  - config: `"<N> worker groups and fleets"`;
  - activity: `"<S> sources and <D> destinations to check"`.

  It never throws: every failure lands in a `Stat`.

- [ ] **Step 1: Write failing tests** (fake Cribl with fixtures; fake `sleep` advances fake `now`):
  - `› full fixture load`: snapshot of `availableCount`, plus specific values hand-checked against fixtures
  - `› a 403 on one stat hides only that stat`: `/m/default_search/search/notebooks` → 403; `notebooks.ok` false, every other stat as in the full load
  - `› 403 on every read`: `allFailed(result)` true
  - `› Lake search failure falls back to recent Top 5 with recent:true and no window`
  - `› deadline mid-groups makes summed stats unknown`: group reads for 2 of 12 groups never resolve; after 180 s fake time, `pipelines.ok` false (not a lower number)
  - `› search-only workspace`: groups = one search group; no crash; `streamGroups` = 0; `pipelines` = `ok(0)`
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
  export interface ExploreItem { id: 'search'|'edge'|'lake'|'apps'|'guard'|'detect'|'streamai'; name: string; line: string; docs: string; windowDays?: number }
  export function explore(s: WrappedStats): ExploreItem[];                    // spec order, max 7
  ```
  **Products "in use".** Each `used` fails when its inputs fail.
  - Stream: `streamGroups > 0`.
  - Edge: `edgeNodes > 0`.
  - Search: `searchGroup` and (`searchesRun ≥ 1` or `dashboards ≥ 1`).
  - Lake: `lakeDatasets > 0` or `lakehouses > 0` or `lakehouseSearched.length > 0`.
  - Insights: `insights`.
  - Stream AI: `aiEnabled && streamAiGroup`. Assistant use never counts.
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

  The nudge copy is proposed; the owner may edit it. A nudge whose `href` equals any shown explore item's `docs` is dropped.

  **Explore.** The spec's 7 rules, in this order: search, edge, lake, apps, guard, detect, streamai. Each needs every input `confirmed`.
  - Search: searchesRun === 0 and dashboards === 0.
  - Edge: edgeNodes === 0.
  - Lake: lakeDatasets === 0, lakehouses === 0 and lakehouseSearched empty.
  - Apps: appsOpened empty.
  - Guard: guard false.
  - Detect: detect false.
  - Stream AI: Stream AI used false.

  `windowDays` is the smallest window among the item's inputs, for the "last N days" label. Docs URLs are from the spec table. Copy the `line` text from the prototype `explore()`.

- [ ] **Step 1: Write failing tests**
  - `products › Stream AI only from a Stream AI group (assistant use alone does not count)`
  - `products › Edge in use and Edge explore never both apply` (property: for edgeNodes in `[ok(0), ok(1), fail]`)
  - `callouts › <each of 12> at threshold and just below`
  - `callouts › a failed read never earns`
  - `nudges › <each of 4> at 0`, `› failed read never nudges`, `› duplicate of an explore item is dropped`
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
  - Reduced is a candidate only when > 0. `apps` is `appsOpened.length` (already excludes this app).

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
  - `› trail starts at Search when Stream unused`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(rules): archetype ladder, level, bright spots`

### Task 13: Cache record, policy and boot

**Files:** Create `src/story/availability.ts` (+ test), `src/cache/kv.ts`, `src/cache/record.ts`, `src/cache/policy.ts`, `src/cache/boot.ts`, with a test for each.

**Interfaces:**
- Produces:
  ```ts
  // story/availability.ts
  export type StatSlideId = 'ingested'|'reduced'|'top'|'hoofprint'|'built'|'search'|'ai'|'products';
  export function visibleStatSlides(s: WrappedStats): StatSlideId[];
  ```
  A slide is visible when:
  - ingested: usage ok;
  - reduced: usage ok and `reductionPercent > 0`;
  - top: top ok with ≥ 1 row;
  - hoofprint: any of the four footprint counts ok;
  - built: any of activeSources, activeDestinations, pipelines, routes, collectors, packs, lookups, commits ok;
  - search: any of searchesRun, engines, dashboards, alerts, notebooks, savedSearches, searchDatasets, lakeDatasets ok;
  - ai: aiUse ok and conversations > 0;
  - products: any product `used` ok.
  ```ts
  // cache/kv.ts
  export function createKv(c: ApiClient): { get(key: string): Promise<string | undefined>; put(key: string, text: string): Promise<void> };
  //   paths '/kvstore/' + key; 404 → undefined; other errors throw
  // cache/record.ts
  export interface CacheRecord { version: typeof STATS_VERSION; year: 2026; computedAt: number; stats: WrappedStats }
  export const CACHE_KEY = `stats/v${STATS_VERSION}`, LOCK_KEY = 'stats/refreshing';
  export function serialize(r: CacheRecord): string;
  export function parseRecord(text: string | undefined): CacheRecord | undefined;   // undefined on bad JSON, wrong version/year, missing/invalid stats keys
  export interface Lock { startedAt: number; finishedAt?: number }
  export function parseLock(text: string | undefined): Lock | undefined;
  // cache/policy.ts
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
  export function boot(d: LoadDeps, on: (s: BootState) => void): Promise<void>;
  export function bootOnce(d: LoadDeps, on: (s: BootState) => void): void;   // module-level memo: one run per page, latest listener wins (StrictMode)
  ```
  `planBoot` rules:
  - frozen = `now ≥ YEAR_END`.
  - A lock is active when it has no `finishedAt` and `now - startedAt < LOCK_MS`.
  - With a record: `show`, with `refresh = !frozen && age ≥ FRESH_MS && !activeLock`.
  - No record, frozen: `compute`, `save:false`.
  - No record, active lock: `wait`.
  - Otherwise: `compute`, `save:true`.

  `shouldPublish`:
  - `!frozen`;
  - `visibleStatSlides(next).length ≥ 3`;
  - and either no current record, or `availableCount(next) ≥ availableCount(current.stats)`, or `now - current.computedAt > 2·DAY`.

  `boot` flow:
  - A KV read error is treated as no record. Plan, then:
  - **show**: emit `ready` (with `staleDays`).
  - **show with refresh**: also put the lock `{startedAt}`, call `loadStats`, and put the record if `shouldPublish`. Always put the lock `{startedAt, finishedAt}` at the end. The screen never changes.
  - **compute**: emit `loading` with progress, and set `slow:true` after 20 s. Put the lock only when `save` is true. Then load, put the record if `save && shouldPublish`, and emit `ready`.
  - **wait**: emit `loading`, re-read the record every 5 s, and switch to compute once the lock goes inactive.
  - KV write errors are swallowed; the story still shows.
  - Never DELETE.

- [ ] **Step 1: Write failing tests**
  - `visibleStatSlides › reduced hidden at 0% or below`, `› ai hidden at 0 conversations`
  - `record › round-trip keeps version, year, computedAt`
  - `parseRecord › rejects bad JSON, wrong version, wrong year, missing stats`
  - `record › contains no workspace or org name`: serialize a full fixture load; assert the string has no `main-`, `cribl.cloud` or `@`
  - `planBoot › fresh under 24h shows without refresh`
  - `planBoot › stale shows and refreshes`
  - `planBoot › missing computes and saves`
  - `planBoot › refresh in progress under 3 min not duplicated` (with a record: `refresh:false`; without one: `wait`)
  - `planBoot › after Dec 31 2026 nothing refreshed or saved`
  - `shouldPublish › worse result never replaces a healthier cache under 2 days old`, `› allowed when the cache is over 2 days old`, `› needs 3 stat slides`, `› never after freeze`
  - `boot › failed KV read treated as no cache` (KV GET 500 → loading, then ready)
  - `boot › stale cache: screen does not change mid-visit` (only one `ready` emitted; the record PUT happens after)
  - `boot › all reads failing never saves` (no PUT to `stats/v1`)
  - `boot › slow note after 20s`
  - `bootOnce › runs one load under double mount`
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Commit** `feat(cache): KV record, boot plan, publish rule`

### Task 14: Trim `policies.yml` and verify live (owner signed in)

**Files:** Modify `config/policies.yml`. Create `src/data/policies.test.ts`.

**Interfaces:**
- Consumes: every path used in Tasks 3–13.

- [ ] **Step 1: Write the failing test** `policies › declares every path the data layer calls`. Run `loadStats` and `boot` against `fakeCribl` while recording every request path. Map `/m/<gid>/` → `/m/:gid/`, `/p/<pack>/` → `/p/:pack/` and the dataset/job ids → `*`. Assert each pattern matches an entry in `config/policies.yml` (parse with a 20-line YAML reader: `object:` and `actions:` lines only). KV paths are exempt.
- [ ] **Step 2: Run.** Expected: PASS against the broad file. Then replace the file with `POLICIES_PLAN.md`'s "Keep" table (collection and item paths), plus `/m/default_search/search/local_search/engines` and `/m/*/search/local_search/engines/*`. Drop every "Drop" row. Keep the read-only comment header. Re-run: PASS.
- [ ] **Step 3: Live check.** Run `npm run dev` with the owner signed in. Watch the `POST /api/v1/apps` reinstall response for validation errors. Load the app with the cache key absent (on a fresh install it is absent; never delete it), and confirm in the network panel that no Cribl call returns 403 and the load finishes. Note the load time.
- [ ] **Step 4: Run** `npm run check`. Expected: PASS.
- [ ] **Step 5: Commit** `chore(policies): trim to the paths the app uses`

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
    | { id: 'cover' } | { id: StatSlideId } | { id: `callout-${CalloutId}`; callout: Callout }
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
- [ ] **Step 5: Live check.** First load shows the checklist and finishes. A reload shows the story instantly from the cache.
- [ ] **Step 6: Commit** `feat(story): app shell, story model, loading and not-enough`

### Task 17: Paged navigation, builds, controls, focus

**Files:** Create `src/story/pager.ts` (+ test), `src/story/Shell.tsx`, `src/story/Controls.tsx`, `src/story/useBuild.ts`, `src/story/useMotionPrefs.ts`, `src/story/Shell.test.tsx`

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

  Port the prototype's fragment shader. Cap DPR at 1.5. Palette changes ease over 1.2 s. `still` renders one frame. `snapshot()` returns a copy for the share card.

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
  - **Cover:** "Your 2026 in the *{workspace}* workspace", with the workspace from `workspaceFromApiUrl(window.CRIBL_API_URL)` and the line omitted when undefined.
  - **Top:** the window label is "last 30 days", `formatWindow`, or "recently (last 24 hours)".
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
- Create: `src/assets/logos/*`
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

- [ ] **Step 1: Write failing tests**
  - `› Products N of 8 counts only used`
  - `› nudge renders on its slide with link`
  - `› AI slide hidden at 0 conversations` (via `buildStory`)
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check.** Then `diff` each `src/assets/logos/*` file against its `inspiration/` original. Expected: identical.
- [ ] **Step 6: Commit** `feat(slides): built, search & lake, AI, products, nudges`

### Task 22: Ian rig, costumes and callout pages

**Files:** Create `src/art/Ian.tsx`, `src/art/costumes.tsx`, `src/art/Silhouette.tsx`, `src/story/slides/Callout.tsx`

**Interfaces:**
- Produces:
  - `type Costume = CalloutId | RungId | 'plain'`
  - `<Ian costume label />`: `role="img"` with `aria-label`; floaters `aria-hidden`
  - `<Silhouette />`

  The art follows the spec's Art plan:
  - white fur with a dark-teal outline;
  - two-tone teal horns;
  - teal inner ears and beard;
  - a happy, blinking face;
  - a waving prop arm;
  - no logos.

  Use the prototype `Ian.tsx` and `inspiration/ian/` as visual reference only. Draw the 12 callout costumes and 5 archetype costumes from the spec tables as separate layers. Idle loops follow the brief. Ian has his own exit animation (420 ms), not "entrance off".
- The callout page shows the name in huge gradient `<Chars>`, the `line`, and Ian in that costume.

- [ ] **Step 1: Run** `npm run check`. Expected: PASS.
- [ ] **Step 2: Live check** with `?mock=full`:
  - every costume, and Ian cross-fading between callout pages with no gap;
  - still under reduced motion, frozen on pause;
  - no rectangle behind Ian.
- [ ] **Step 3: Commit** `feat(art): Ian rig, 17 costumes, callout pages`

### Task 23: Still to explore, drumroll, recap

**Files:** Create `src/story/slides/{Explore,Drumroll,Recap}.tsx`, `src/story/backdrops/Rocket.tsx`, `src/story/Trail.tsx`. Modify `src/story/slides/slides.test.tsx`.

**Interfaces:**
- Consumes: `ArchetypeResult` (Task 12), `ExploreItem` (Task 11), `<Ian>` / `<Silhouette>` (Task 22).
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

### Task 24: Share card and share menu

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
  - `ShareMenu` offers Download, Copy image and Open image. On a blocked download it says, inline: "Downloads are blocked here. Try Copy image or Open image."

- [ ] **Step 1: Write the failing test** `cardContent › never includes workspace, org or person names`. Build stats from fixtures with `CRIBL_API_URL` set to `https://main-org.cribl.cloud/api/v1`; `JSON.stringify(cardContent(story))` must not contain `main`, `org` or `@`.
- [ ] **Step 2–4:** Run (FAIL), implement, then `npm run check` (PASS).
- [ ] **Step 5: Live check.** All three options in the live preview; the image matches the on-screen recap; no gray box behind Ian; JPEG ≈ 0.5 MB.
- [ ] **Step 6: Commit** `feat(share): 1080 recap card with download, copy, open`

### Task 25: Accessibility pass, README and release checklist

**Files:**
- Create: `src/a11y.test.tsx`
- Modify: `README.md`
- Create: `docs/RELEASE_CHECKLIST.md`

- [ ] **Step 1: Write the failing test** `a11y › no axe violations on every slide`. Render the Shell with `mockStats('full')` and `('sparse')`, add `.in` to every section, run `axe.run(container)`, and expect `violations` to equal `[]`. Color contrast is skipped in jsdom.
- [ ] **Step 2–4:** Run, fix the violations, then `npm run check` (PASS).
- [ ] **Step 5: README** (Marketplace overview, Markdown only):
  - what the app shows;
  - that it is read-only;
  - **Search cost:** about 1–2 minutes of the customer's Search compute on the first visit and at most once a day after;
  - activity windows of about 30 days (the Lake retention);
  - the share image contains no names.
- [ ] **Step 6: `docs/RELEASE_CHECKLIST.md`.** Copy the spec's release gates as checkboxes, plus:
  - keyboard-only and screen-reader walk-through of the whole story;
  - download re-test after the first real deploy;
  - performance on a typical laptop;
  - GSAP gate removed (not used).
- [ ] **Step 7: Live check.** Keyboard-only through the whole story; VoiceOver reads final numbers, not digits.
- [ ] **Step 8: Commit** `chore: a11y tests, README, release checklist`
