> **Authority (owner, 2026-12-05):** the design doc `docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md` wins wherever this brief disagrees.

# Cribl Wrapped 2026 - App Brief

> Generated from `APP_DEFINITION.md` on 2026-12-04. **`APP_DEFINITION.md` is the source of truth**; it also holds the full data-probe table and the open-items list.
> **Build gate:** the owner's rule is that nothing is built until the design (`docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md`, synced to the definition) is approved. After approval, the next step is `superpowers:writing-plans`. The WebGL and export spike is done (see `APP_DEFINITION.md`); only the production download re-test and a check on a weaker machine remain.

## App ID
`cribl_2026_wrapped` (display name "Cribl Wrapped 2026"). It must stay lowercase: the platform lowercases app ids, and a mixed-case `package.json` name breaks every proxied API call.

## Problem & Vision
Cribl.Cloud admins have no single, celebratory view of how their workspace used Cribl. Today they would have to stitch it together by hand from Monitoring, the REST API and config Git history.

Cribl Wrapped 2026 is a Spotify-Wrapped-style vertical scroll story that does this for them. It has three purposes, in order:
1. **Delight:** a moment admins want to open.
2. **Brag:** slides they download as images to show what they've built.
3. **Gentle nudge:** a "still to explore" slide pointing at Cribl products and features they haven't tried.

## Target Users
Cribl.Cloud admins. The app is admin-only, and everyone who opens it sees the same **workspace-wide** story. Admin-only is enforced by whom the admin shares the app with. There is no per-user filtering or role logic inside the app.

## Key Workflows
### Workflow 1: Watch the story
- **User sees:** a loading skeleton, then a full-screen vertical story of about 10–14 slides, each animating in on scroll. Slides use word reveals, count-up numbers, animated SVG art, and a drifting dark gradient background. A progress indicator and next/previous controls are always visible.
- **User does:** opens the app and scrolls.
- **Result:** in order:
  - cover (naming the workspace),
  - ingested, reduced,
  - footprint and what you built,
  - products in use,
  - top 5 busiest,
  - scenario and result callouts,
  - still to explore,
  - closing award card.

  If fewer than 3 stat slides have real data, a friendly "not enough data yet" screen shows instead.
- **Permissions:** anyone the app is shared with. All Cribl reads are declared in `config/policies.yml` (`policiesOnly`).

### Workflow 2: Download a share image
- **User sees:** a **Share** button **only on the final recap page**, which shares the recap card (ingested, reduced, callouts). No other slide has a share button (owner, 2026-12-04).
- **User does:** clicks **Share** on the final recap page. **No toggle (owner, 2026-12-04):** there is no workspace/org toggle; share images never show the org or workspace name.
- **Result:** the share card is offered as **Download**, **Copy image** (clipboard) and **Open image** (new tab). The spike showed `<a download>` is blocked in the live-preview iframe, while copy and open work; re-test download in production. It is a separate fixed-size share card (square 1080×1080 (owner, 2026-12-04: the tall format doesn't suit this design); brand fonts embedded, a still frame of the background), not a DOM screenshot.
- **Permissions:** same as Workflow 1.

### Workflow 3: Explore a missed opportunity
- **User sees:** the "still to explore" slide, with inviting items (Kumquat accent, never red or warning styling) for products and features the workspace hasn't used.
- **User does:** clicks **Learn more** (cribl.io marketing page) or **Docs** (docs.cribl.io).
- **Result:** the link opens in a new tab (`target="_blank"`), and the story stays open.
- **Rules:** an item appears only when its read succeeded and showed no use. A failed read never counts as "not used". **List (owner, 2026-12-05):** Search, Edge, Lake (with Lakehouse engines), Apps, Guard, Detect, Stream AI, each with a one-line pitch and Learn more / Docs links. Rules in `APP_DEFINITION.md`. Docs links supplied by the owner (2026-12-05); Guard has none. Re-check all links before release (docs.cribl.io was down that day).

### Scenario and result callouts (part of Workflow 1)
- Callouts are playful titles celebrating patterns or thresholds. They are driven by a **rule list**, so adding one is a data change, not new UI. Each rule has:
  - id, title and copy,
  - a trigger: a config pattern or a stat threshold,
  - the data it reads,
  - an optional link,
  - a kind: celebrate or nudge.
- Example, **Data Hoarder:** a source goes straight to a storage destination (S3, Azure Blob, GCS, Cribl Lake). It is detected from input `connections` (QuickConnect) or from routes using `passthru` into storage outputs. Message: "you always have a compliance copy".
- Example of a threshold rule: **Pack Rat** for more than 3 packs in use (Stream/Edge packs with data in the window, plus all Search packs; owner, 2026-12-04), with a nudge at 0 packs. The original "App Enthusiast" idea is impossible, because apps can't read the installed-app list.
- Nudge-side callouts follow the "still to explore" styling and are not shareable. A failed read never triggers a "zero" nudge.
- **Starter list (owner, 2026-12-04):** Pack Rat, Inquisitor, UI Nerd, Inspector, Lord of the Edge, Bleating Edge, Speedy Searcher, Data Conductor, Data Hoarder, AI Agent, App Enthusiast, Bot Buddy. Rules and windows are in `APP_DEFINITION.md`. Each earned callout gets its own slide and a recap badge. **Callout pages (owner, 2026-12-04):** each is a fun, large page: a huge callout name next to a code-built Ian in that callout's costume (no logo chest marks), animated. This settles callouts vs archetype: each callout is its own Ian costume; no separate archetype slide.
- **Names are final and App Enthusiast is 3+ apps opened (owner, 2026-12-05).**

## Data & Actions
**The app will fetch from Cribl** (all probed in the live preview on 2026-12-04; see the `APP_DEFINITION.md` Data Display table):
- **Daily usage, 365 days:** `GET /system/licenses/usage` (`inBytes`, `outBytes`, `inEvents`, `outEvents`, `edge` breakdown). Feeds the Ingested and Reduced slides and any year trend. Filter it to calendar 2026 to date. This is the only year-long source.
- **Activity over about 30 days:** the `cribl_metrics` Lake dataset, read with the read-only Search query `GET /m/default_search/search/query` and then `/m/default_search/search/jobs/{id}/results` (NDJSON). It gives per-source and per-destination bytes with first and last seen. This is the primary signal for **"only count sources and destinations that had data"** and for **Top 5 busiest**. Run it in the daily backend job only. See the Counting rules section in `APP_DEFINITION.md`.
- **Recent throughput:** `POST /system/metrics/query` (a read-only query; keeps only about 1–2 days). Fallback only, if the Lake query fails. Labeled honestly ("recently").
- **Groups and fleets:** `GET /master/groups` and `/products/{stream,edge,search,lake,outpost}/groups`. **Stream workers and Edge nodes:** `GET /master/summary/workers` filtered by `info.cribl.distMode` (`worker`, `managed-edge`), counted separately, connected now. Feeds the footprint slide and products in use.
- **Per group** (`/m/:gid/...`): inputs (with `connections`), outputs, pipelines, routes, collectors (`lib/jobs`), packs, lookups. Feeds "what you built", activated sources and destinations (not `disabled`), and callouts.
- **Search** (`/m/default_search/search/...`): datasets, dataset providers, dashboards, saved searches. Notebooks read from `/m/default_search/search/notebooks`; searches run come from the search audit log in `cribl_logs` (the job list keeps only hours). Feeds the Search footprint and products in use.
- **Lake:** `GET /products/lake/lakes/default/datasets` and `/lakehouses`. Feeds the Lake footprint and products in use.
- **Products in use signals:**
  - Insights: `/system/settings/insights`.
  - Stream AI: `/ai/settings/features` and `/ai/settings/disabled`.
  - Guard: `/ai/settings/guard/selected-model` and `/ai/guard/findings?earliest=…`.
  - Detect: on/off from Detect's backend logs in `cribl_logs` (owner-approved, 2026-12-04).
- **Config history:** `GET /version` (latest 100 commits) and `/version/count`. Feeds "changes made". Commit authors are personal data, so keep them off share images. `?count=N` returns 403 through the proxy.
- **Workspace name:** derived from the `CRIBL_API_URL` host prefix (`main-…` → `main`). The workspace endpoints are not reachable.
- **Not available, and dropped:** installed apps (`/apps` paths are rejected by the platform), users (`/system/users` is not on Cloud), and the list of workspaces.

**`policies.yml` rules learned:**
- Declare the collection path **and** the item path. For example: `/packs` and `/m/*/packs/*`; `/m/:gid/system/inputs`, `/system/inputs` and `/m/*/system/inputs/*`. Otherwise lists come back 403 or empty.
- The current file is a broad probe set. Trim it to exactly the paths used, and resolve the duplicate forms, during the build.
- Everything is read-only: GET, plus the read-only POST metrics query. Never PUT, PATCH or DELETE.

**The app will create/modify/delete in Cribl:**
- Nothing. The app is read-only toward Cribl configuration and data.

**The app will remember (general state):**
- **Daily stats cache** in the app KV store: one shared entry for the workspace, holding the normalized `WrappedStats` (with per-stat availability) plus `computedAt`.
  - **Written only by a scheduled backend job** (owner decision, 2026-12-04): a backend endpoint (for example `refresh-stats`) in `config/backend.yml`, run daily via `config/schedules.yml`. It fetches the Cribl APIs, computes the stats, and writes KV.
  - The page **never writes** the cache. It renders from the cache when present. If the cache is missing (before the first run), it computes the stats for display only, without writing.
  - Replace the example `hello` endpoint. Keep the backend scaffold.

**User-specific settings (stored per user):**
- None.

**Secure secrets:**
- None.

## UI Structure
### Overall Layout
A single-page, full-screen vertical scroll story with no other pages, no settings page and no navigation menu. Paged scrolling with slides that build as they arrive, a fixed progress indicator, ↑/↓ controls and a pause-motion control. There is no org-name toggle.

**Owner override:** Capra is **opted out** for the visuals. The look is dark only (no theme switcher; a deliberate exception to the platform theming guidance), Cribl-branded, and Spotify-Wrapped-inspired. Platform rules in `AGENTS.md` (KV only, fetch proxy, `policies.yml`) still apply.

### Key Screens/Pages
1. **Loading skeleton:** shown while stats load or recompute.
2. **Cover:** "Your 2026 in the *main* workspace", with Ian the goat. Not shareable.
3. **Ingested:** the 2026 total, as one huge number.
4. **Reduced:** the in-vs-out percent, plus a plain-language equivalent.
5. **Footprint and what you built** (a few slides):
   - Stream groups, Edge fleets, Stream workers, Edge nodes;
   - sources and destinations (total and activated), pipelines, routes, collectors;
   - packs and lookups (Stream and Search);
   - Search dashboards, saved searches, datasets and providers;
   - Lake datasets and lakehouses;
   - config changes;
   - teams, notebooks and searches run, if they prove readable.
6. **Products in use:** official logos for Stream, Edge, Search, Lake, Lakehouse, Insights, Detect, Stream AI and Guard. Insights and Guard show as text until official marks exist.
7. **Top 5 busiest:** sources, destinations and routes, labeled with the recent window.
8. **Callouts:** one or more celebrate or nudge rules.
9. **Still to explore:** inviting items with Learn more and Docs links. Not shareable.
10. **Closing award card:** a shareable summary.
11. **"Not enough data yet":** replaces the story when fewer than 3 stat slides survive. If everything failed, it adds a calm note pointing to the app's **Permissions** settings tab.

### Visual system
- **Colors:** Coal Lump `#020E1B` base and Obscurity `#002432` for lifted areas. One glow color per slide (Cribl Teal, Cyan, Violet, Kumquat, Lime). Red is never used for nudges.
- **Fonts:** Wix Madefor Display (heavy weights for the big numbers), Space Grotesk for eyebrows and labels, Wix Madefor Text for body, Source Code Pro for code-like values. All fonts are bundled through npm; no Google Fonts link.
**Scrolling and slide transitions (owner, 2026-12-04):** paged, one slide per deliberate gesture: about a 60px threshold, momentum ignored, about 750ms between moves, plus keyboard and touch. Slides build as they move in and un-build as they leave. See the design doc for the full spec.

**Text color (owner, 2026-12-04):** text shouldn't be all white. Use brand-color gradients with a slow animated sheen on big numbers, callout titles and the cover year, and color key words in the lines of text, for example "built" in teal, "moved" in violet and "tamed" in kumquat. The cover leads with a huge multi-color year. Share cards use a white-to-accent gradient on the main number. Check that colored text stays readable over the background glow of the same color.

**Loading screen (owner, 2026-12-04):** when stats aren't cached (first visit after install, or a cache miss), show a branded loading screen instead of a blank background. It has the title "Wrapping your {year}", rotating Cribl-flavored lines, a progress bar, and a checklist of the real load steps with live details (for example "121 sources and 15 destinations to check"). After about 20 seconds, add a line saying first visits are slow and the daily snapshot makes later visits instant. Measured in the test workspace: the 30-day Lake activity search takes about 43 seconds, and the full live load about 49 seconds, so the cache is what makes normal visits fast. Start the Lake search first, in parallel with the other reads, and run the load only once (React StrictMode runs effects twice in development).

**Closing recap (owner, 2026-12-04):** the final slide is a wrap-up of data ingested, data reduced and every callout the customer earned, shown as badges. Its square share card uses the same recap layout and is meant to be the best image to share. If a stat is missing, its tile is dropped; if no callouts are earned, the badge row is dropped.

- **Motion:** GSAP (ScrollTrigger and SplitText) behind a thin helper, plus Lenis. **Text must be more animated and dynamic than the prototype** (owner, after testing). Candidates: per-character and per-line mask reveals; numbers that scramble then resolve, or roll like an odometer; headlines scrubbed by scroll in pinned scenes; kinetic emphasis on key words; staggered exits. Background is one OGL WebGL shader, with a CSS-blob fallback if WebGL fails in the iframe. `prefers-reduced-motion` gets a static version.
- **Art:**
  - Ian is a new code-built SVG rig with separable parts and swappable costume layers. He is always happy: flat style, thick dark-teal outline.
  - Icons are drawn fresh.
  - **Logos are always the official files** from `inspiration/brand` and `inspiration/svg`. Copy only the ones used into `src/assets/`, using the White or 2C-White variants.
  - No other file from `inspiration/` is imported.

## Permissions & Access
- **Who can use this app?** Admins: whoever the admin shares it with. Everyone sees the same workspace-wide story.
- **Permission-aware behavior:**
  - Under `policiesOnly`, the app can reach only the paths in `config/policies.yml`.
  - Each stat is fetched independently. A 403 or error hides only that stat, slide or callout.

## External Integrations (if any)
- None. There are no `fetch()` calls outside Cribl, so `config/proxies.yml` stays empty. Outbound plain links (cribl.io and docs.cribl.io, `target="_blank"`) are normal navigation.

## MVP Scope
**Must-have:**
- Cover naming the workspace.
- Ingested and Reduced, from `/system/licenses/usage`, for 2026 to date.
- Footprint and what-you-built slides (the probed stats above).
- Products in use (8 products plus Lakehouse, with official logos).
- Top 5 busiest, from the recent metrics window, labeled honestly.
- The callout engine with at least Data Hoarder.
- Still to explore, from the owner's list.
- Closing award card.
- Share on the final recap page only (Download, Copy image, Open image). No org or workspace name on images, and no toggle. Prefer JPEG or low-grain cards to keep files small.
- Daily KV cache, hide-on-failure rules, "not enough data yet" screen, loading skeleton.
- Dark animated look with reduced-motion and WebGL fallbacks.

**Nice-to-have (defer):**
- ~~Archetype slide~~: replaced by one Ian costume page per callout (owner, 2026-12-04).
- Other share sizes (for example landscape). The first version is square.
- Design-team-drawn Ian art replacing the code rig.
- More callout rules.

**Out of scope:**
- Peer comparisons or "top X%" lines, permanently.
- Stats across multiple workspaces.
- Light theme or theme switcher.
- On-prem.
- Social posting or share links.
- Reusing non-logo art from `inspiration/`.
- Any write to Cribl configuration.

## Edge Cases & Error Handling
- **If user lacks permission:** the stat is hidden. It is never shown as zero, and never counted as "not used". If every read fails, show the "not enough data yet" screen with a no-blame note pointing to the app's Permissions tab.
- **If data is unavailable:**
  - Hide that slide.
  - Fewer than 3 stat slides means show the "not enough data yet" screen.
  - Short history (fewer than 365 billing days, or a new org) means label the stat with the real window.
  - Never show fabricated numbers to a customer. Dev-only fixtures are allowed but must be excluded from production builds.
- **If an action fails:**
  - **Share export fails:** if download is blocked, fall back to Copy image or Open image. Show a gentle inline message and keep the story usable.
  - **Scheduled cache job fails:** the page computes the stats for display only (no KV write), and the job retries on its next run.
  - **Proxied request times out** (30 s limit): treat it as unavailable for that stat.

## Quality gates: lint, type check, tests (owner, 2026-12-04)

The prototype had type checks only, one lint pass and no tests. The real build must do better, because a wrong counting rule shows a customer a wrong number.

1. **One check command.** `npm run check` runs `oxlint`, `tsc -b` (frontend and backend) and the test suite. It must pass after every task, and a task isn't done until it does. Lint warnings are fixed, not ignored.
2. **Test framework first.** The first build task adds Vitest (it fits the existing Vite setup) with `npm test` and `npm run check` scripts, before any feature code.
3. **Test-driven for logic.** Stats and callout logic is pure code, separate from the UI, and written test-first. Each owner counting rule gets its own test case:
   - sources and destinations count only if they had data in the window **and** are still enabled,
   - devnull never counts as a destination, and datagen never counts as a source,
   - built-ins (`CriblLogs`, `CriblMetrics`, `default`) are excluded, and built-in packs are excluded once that rule is written,
   - pack-scoped items match as `type:<pack>.<id>`, and a disabled pack disables its items,
   - syslog `:tcp`/`:udp` rows merge into their source,
   - collector runs (`collection:…`), metrics rows with no group, and deleted items don't count,
   - the calendar-year filter and the busiest day,
   - the reduction percent, clamped at 0,
   - each callout trigger (Data Hoarder via QuickConnect or a passthru route into storage; Pack Rat at 10+ packs installed, Inquisitor at 30+ searches, with a nudge at 0 packs; plus each rule in the owner's starter list in `APP_DEFINITION.md`),
   - the recap tiles and badges, which drop a tile when its stat is missing,
   - byte formatting and the workspace name taken from `CRIBL_API_URL`.
4. **Fixtures from real responses.** Tests use saved, anonymized copies of real API responses from the test workspace: usage, groups, inputs and outputs (including pack items), routes, packs, and Lake search NDJSON. Tests never call a live Cribl.
5. **Backend tests.** For the daily cache job:
   - it writes the cache in the agreed format and version,
   - a failed or missing Lake search falls back to the recent window, with the right label,
   - a single failed read leaves that stat empty, not zero,
   - it never writes partial or fake numbers.
6. **Failure-path tests.** No data or too little data shows the "not enough data" screen. Permission errors (403) and a cache miss show the loading screen and then the live result.
7. **Not unit-tested, checked by hand.** The WebGL background, motion and gradients, share-card rendering and the iframe share options. Check these in the live preview, including reduced motion, before a visual task counts as done.

## Implementation guidance (include this section verbatim)
- Read AGENTS.md first
- Then read openapi.json
- NEVER EVER use local storage 

---
