# App Definition

> All seven `/app-questions` phases were answered with the owner on 2026-12-04. The file was seeded from `docs/HANDOFF.md` and the draft design doc `docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md`.
> **Superseded as the authority (owner, 2026-12-05):** the design doc `docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md` now wins wherever the two conflict. This file stays as the record of probes, raw results and how each decision was reached; lines below that predate later decisions are marked or corrected. **[OPEN]** marks items that still need the owner.

### Still open (cleaned up 2026-12-05)
1. **Design doc approval**, the gate for the real build.

Known limit, no fix found: config changes **this year** can't be counted (only the latest 100 commits are readable), so the all-time count is shown instead.

**Closed (2026-12-04):**
- ~~Counting rules~~: sources, destinations and packs decided (see Counting rules).
- ~~Callout rules~~: 11 rules set (see Scenario callouts). **Names final and App Enthusiast bar of 3 confirmed (owner, 2026-12-05).**
- ~~Callouts vs archetype~~: each callout is its own large page with Ian in a costume.
- ~~"In use" rules for Insights, Detect, Stream AI and Guard~~: decided (see Products "in use" rules).
- ~~Detect signal~~: on/off from Detect's backend logs in `cribl_logs`.
- ~~Searches, notebooks empty?~~: searches run come from the search audit log in `cribl_logs` (the job list keeps only hours); notebooks read fine from `/m/default_search/search/notebooks` (1 in `main`).
- ~~"Still to explore" docs links~~ (owner, 2026-12-05): Edge `docs.cribl.io/edge/`, Search `/search/`, Lake `/lake/`, Detect `/detect/`, Stream AI `/stream-ai/`, Insights `/insights/` (Insights isn't on the explore list; kept for reference). Guard docs: `docs.cribl.io/stream/guard-function/#guard` (owner, 2026-12-05). **docs.cribl.io was returning 404s on 2026-12-05: re-check every link before release.**
- ~~Insights and Guard logos~~ (owner, 2026-12-05):
  - **Insights:** no standalone file exists. The lightbulb-in-a-circle mark appears only inside the hero diagram on cribl.io/products/insights/. Cut out of that PNG (133×133 px, transparent corners) into `inspiration/svg/Cribl-Insights-Mark-cropped.png`. **Raster stopgap:** fine at chip size; ask the brand team for an SVG before release.
  - **Guard:** Guard is part of Stream, so it uses an icon from the official icon set instead of a product logo: `inspiration/Icons/.../PROTECT.SECURITY.svg` (a lock inside a shield). Alternative: `MASK SHIELD.svg`.
- ~~Stats inventory~~: reviewed 2026-12-05 (`docs/STATS_INVENTORY.md`). Changes: packs shown as **installed** with a where-they-came-from breakdown; Search and Lake datasets count **only the customer's own** (built-ins and the `*_flowlogs` samples skipped); dataset providers, teams, Search engine count, Guard pipeline count, Guard findings, platform app count and busiest-source dates **removed**; searches run and notebooks **added** to the Search slide; the Lakehouse chip folds into Lake; collectors and all-time config changes kept.
- ~~Installed apps~~: `/apps` stays blocked, but apps people **opened** are visible by id in `cribl_logs`, which brought back App Enthusiast.

## App ID
`cribl_2026_wrapped` (display name "Cribl Wrapped 2026"). The platform lowercases app ids. The preview installs as `__dev__cribl_2026_wrapped`. On 2026-12-04 `package.json` `name` was changed from `Cribl_2026_Wrapped` to lowercase, because the mixed-case name made every live-preview API call fail with "Unknown App".

## Problem
Cribl.Cloud admins have no fun, shareable view of how their organization used Cribl this year. Usage facts (data ingested, data reduced, workspaces, sources, destinations, pipelines, products in use) are spread across many screens and are not presented as an accomplishment. Cribl Wrapped 2026 turns them into a Spotify-Wrapped-style scroll story with three purposes, in order:

1. A delight moment customers want to open.
2. A brag moment: admins download slides as images to show what they have built and how productive they are.
3. A gentle nudge: a "still to explore" slide pointing at Cribl products or features the org has not tried yet.

## Target Users
Cribl.Cloud admins (Cribl apps are cloud only). Other roles are not designed for in version one (confirmed 2026-12-04: admin only, everyone sees the workspace-wide story).

## Current Approach
There is no single view. An admin who wants this picture has to put it together by hand from:
- **Cribl Monitoring** (volumes in and out, data reduction, workers, health),
- **the Cribl REST API** (counts of groups, sources, destinations, pipelines, products in use),
- **config Git history** (what was built or changed, and when).

Nobody does this just for fun, so admins never see their year as an accomplishment. Wrapped does the pulling and the storytelling for them.

Data-source note: the Git history the owner mentions is available as GET endpoints in `openapi.json` (`/version`, `/version/count`, `/version/info`, `/version/show`, `/version/files`, and their group-scoped `/m/:groupId/...` forms). These are candidates for "what you built this year" stats, such as the number of commits or config changes. They were probed: see Data Display.

## Workflows
### Workflow 1: Watch the story
1. Admin opens the app inside Cribl.Cloud.
2. A branded loading screen shows while the app reads the org's stats (read-only API calls) on a cache miss.
3. If fewer than 3 stat slides have real data, a friendly "not enough data yet" screen shows instead of the story.
4. Otherwise the admin scrolls through about 10–16 slides (see the design doc's slide table):
   - cover (naming the workspace),
   - ingested, reduced,
   - footprint and what you built,
   - products in use,
   - top 5 busiest,
   - scenario and result callouts,
   - still to explore,
   - closing award card.
   ~~The archetype slide is deferred.~~ Decided 2026-12-04: no archetype slide; each callout is its own Ian costume page.
5. Each slide builds as it arrives (mask reveals, odometer and scramble numbers, animated SVG, drifting shader background). A progress indicator and next/previous affordance are always visible. Reduced-motion users get a static version.
6. Any slide whose data cannot be read is hidden; numbers are never faked.

### Workflow 2: Download a slide as a share image
1. On the **final recap page** the admin clicks **Share**. **Updated by owner, 2026-12-04:** a single **"Share"** button appears **only on the final recap page**, and it shares the recap card (ingested, reduced, callouts). Other slides have no share button. (Before this change: Share appeared on every brag slide.)
2. The app renders that slide's share card (square 1080×1080 (owner, 2026-12-04: the tall format doesn't suit this design); separate composition, fonts embedded). It offers **Download**, **Copy image** and **Open image** (new tab). The spike showed downloads are blocked in the live-preview iframe, while copy and open work; see the WebGL spike section.
3. ~~Show-org-name toggle~~. **No toggle (owner, 2026-12-04):** there is no workspace/org toggle; share images never show the org or workspace name.

Workflows 1 and 2 were confirmed by the owner on 2026-12-04.

### Concept: Scenario callouts ("you're a data hoarder!") **[owner's list, 2026-12-04; names final, 2026-12-05]**

**Owner's starter list (2026-12-04), as built in the prototype.** Each callout is a rule in one list (`callouts()` in `src/prototype/data.ts`). A failed read never fires a callout. Thresholds are the owner's; the window is what the data allows.

| Callout | Owner's rule | How we check it | Window | Notes |
|---|---|---|---|---|
| **Pack Rat** | **10+ packs installed** (owner, 2026-12-04) | Packs installed: Stream/Edge packs in every group (inherited fleet copies skipped; the same pack installed separately in two groups counts twice) plus Search packs | Now | Decided: installed, not in use. |
| **Inquisitor** | **30+ searches** (owner, 2026-12-04) | 30+ searches by people (audit log entries with no app id) | 30d | Only ~30 days of search history exist. |
| **UI Nerd** | At least 6 dashboards | Search dashboards ≥ 6 | Now | Counts every dashboard, including pack dashboards. |
| **Inspector** | More than 4 notebooks | Search notebooks > 4 | Now | |
| **Lord of the Edge** | More than 10 active Edge nodes | Edge nodes connected now > 10 | Now | |
| **Bleating Edge** | Detect or Stream AI in use | Detect is on, or Stream AI is in use (existing product rules) | Now | Goat pun (Ian is a goat), kept as written. |
| **Speedy Searcher** | A Lakehouse engine that is being used | A person searched a dataset served by a Lakehouse engine: datasets with provider `lakehouse`, an `engine`, and not `engineDeleted`, matched against the query text in the search audit log (`dataset ... <id>`, no app id) | 30d | Decided 2026-12-04. In `main`: dataset `main` on engine `test2` is live (2 others point at deleted engines); not searched by a person in 30 days, so no callout. |
| **Data Conductor** | Data sent to more than 3 destinations (not devnull) | Active destinations > 3 (had data, still enabled, not devnull) | 30d | |
| **Data Hoarder** | Full data sent to storage (Lake, S3, Azure, GCP…) | A source sent straight (no pipeline or passthru) to a storage destination | Now | Unchanged rule. |
| **AI Agent** | One of `anthropic_compliance`, `anthropic_enterprise_analytics`, `openai`, `openai_compliance_logs`, `bedrock_s3` sources active with data; or an AI Observability app installed and active | Any counted source (had data, still enabled) of those types, **or** app `ai-observability` or `ai-infrastructure` opened in the last 30 days (`cribl_logs` `channel=="plugins"`, `message=="Serving app"`, `appId`) | 30d | Decided 2026-12-04. Opening the app counts as active; setup isn't required. An installed app nobody opened doesn't count. |
| **App Enthusiast** | Apps the team actually uses (owner, 2026-12-04: add as a callout) | 3+ apps opened in the last 30 days (`cribl_logs` `channel=="plugins"`, `message=="Serving app"`, distinct `appId`), not counting this app or `__dev__` builds | 30d | **Bar of 3 confirmed by owner (2026-12-05).** Ids only, no friendly names. In `main`: `ai-observability`, `ai-infrastructure` (plus Detect if opened) |
| **Bot Buddy** (owner, 2026-12-05) | AI assistant use (owner, 2026-12-05: do all three: stat, callout, Stream AI rule) | 5+ AI assistant conversations in 30 days (`cribl_logs` `service:ai` "Agent usage", distinct `sessionId` per assistant) | 30d | Ian holds a little robot buddy with chat bubbles. `main` has 2 conversations, so it doesn't fire yet. Bar of 5 confirmed by owner. Line: "Your favorite coworker runs on tokens." |

Each earned callout gets its own slide and a badge on the closing recap.

**Callout pages (owner, 2026-12-04):** each earned callout is its own fun, large page, not a single combined page. The callout name is huge, next to a code-built Ian in a costume for that callout (for example a crown and cape for Lord of the Edge, sunglasses and an earpiece for AI Agent, a "Baaa!" bubble and rocket for Bleating Edge). Ian bobs, waves the prop and blinks; motion stops under reduced motion. Ian has **no logo chest marks** (owner: simpler). This settles callouts vs archetype: **each callout is its own Ian costume**; there is no separate archetype slide.

---

Besides the raw-number slides, the story celebrates **patterns in how the org has set up Cribl**. Each one is a playful, positive title with a short explanation of why the pattern is smart.

Example from the owner:
- **Data Hoarder**: a source is sent straight to a storage destination (for example S3, Azure Blob, Google Cloud Storage, or Cribl Lake), so the org always has a full-fidelity compliance copy.
  - Likely detection: QuickConnect links from inputs to storage-type outputs, or routes using a passthru pipeline into those outputs.
  - Data: `/m/:gid/system/inputs` (its `connections` field), `/m/:gid/system/outputs`, `/m/:gid/routes`, `/m/:gid/pipelines`.
  - All probed ✅. The test org has `in_syslog_tls` sending to `S3Test` and 6 Cribl Lake destinations. The exact rule is still to be written.

Still needed from the owner:
- the full list of scenarios,
- the detection rule for each,
- ~~how callouts relate to the archetype slide~~ (decided 2026-12-04: each callout is its own Ian costume page). The options were:
  - several badges plus a separate single archetype,
  - each callout is an archetype (best match wins),
  - badges only, with no archetype.
  The choice sets how much Ian costume art is needed.

**Result-based callouts** (owner, 2026-12-04): callouts can also be triggered by thresholds on the counted stats, not only by config patterns. Each rule has a celebrate side and a friendly-nudge side:
- ~~App Enthusiast / zero apps~~: the installed-app list is blocked (`/apps`), **but App Enthusiast is back (2026-12-04) based on apps opened, see the table above.** Use the same pattern on a readable stat instead. For example: **Pack Rat** (now 10+ packs installed), with a "browse the Packs Dispensary" nudge at 0 packs.

The nudge side must stay inviting (Kumquat, no red or warning styling), like "still to explore". If a nudge would duplicate a "still to explore" item, show it in only one place.

So the callout engine is a list of rules. Each rule has an id, a title, a trigger (a config pattern, or a stat threshold such as `appsInstalled > 3` or `appsInstalled == 0`), the data it reads, the copy, an optional link, and celebrate or nudge. That makes adding a rule a data change, not new UI. The owner is still writing the list.

Each callout must come from real data. If the data can't be read, the callout doesn't show. A failed read never triggers the "zero" nudge.

### Workflow 3: Explore a missed opportunity
1. On the "still to explore" slide the admin sees products or features the org hasn't used yet, presented in an inviting way (Kumquat accent, no red or warning styling).
2. Each item has two links:
   - **Learn more**: the product marketing page on cribl.io,
   - **Docs**: the matching page on docs.cribl.io.
3. Both links open in a new tab (`target="_blank"`) so the story stays open.
4. An item appears only when its read succeeded and showed no use. A 403 or error never counts as "not used".

**The list (owner, 2026-12-05): newer functionality and full products only**, in this order. Built in `explore()` in `src/prototype/data.ts`.

| Item | Shown when ("not used") | Learn more | Docs |
|---|---|---|---|
| Cribl Search | No searches by people in 30 days **and** no dashboards | cribl.io/products/search/ | docs.cribl.io/search/ |
| Cribl Edge | No Edge nodes connected (Edge "in use" uses the same rule) | cribl.io/products/edge/ | docs.cribl.io/edge/ |
| Cribl Lake and Lakehouse engines | No Lake datasets of their own (built-ins `cribl_logs`, `cribl_metrics`, `default_events/logs/metrics/spans` don't count), no lakehouses, and no live Lakehouse-engine dataset searched | cribl.io/products/lake/ | docs.cribl.io/lake/ |
| Cribl Apps | No apps opened in 30 days besides this one | cribl.io/products/apps/ | docs.cribl.io/apps/ |
| Cribl Guard | No pipeline uses the Sensitive Data Scanner | cribl.io/resources/op/cribl-guard/ (one-pager; no product page found) | none (Guard is part of Stream; no docs link given) |
| Cribl Detect | Detect is off (unknown never shows) | cribl.io/products/detect/ | docs.cribl.io/detect/ |
| Cribl Stream AI | Stream AI not in use: AI turned off, or no Stream AI group | cribl.io/products/streamai/ | docs.cribl.io/stream-ai/ |

- The cribl.io links were seen on cribl.io's own navigation on 2026-12-05. docs.cribl.io refuses automated checks, so a Docs link appears only where cribl.io links to it; the others hide their Docs link until the owner supplies one.
- No cap needed: at most 7 items. Dropped from the draft (owner): Insights, Packs Dispensary, notebooks, dashboards (as their own items).
- **Lake "in use" fix (2026-12-05):** the Products slide now uses the same rule (own datasets, lakehouses or a searched Lakehouse-engine dataset), since every workspace has built-in Lake datasets.
- **AI assistant use (found 2026-12-05, after the owner ran test chats in `main`):**
  - `/ai/sessions/billy` stays at 0: it only lists the app's own chats. **Not usable.**
  - **`cribl_logs` works:** every AI request writes `cid=="service:ai"`, `message=="Agent usage"`, with `channel` = the assistant (`agent:copilot_editor`, `agent:pipeline-generator-agent`, `agent:kql-agent`, `agent:get_recommended_schemas`), a `sessionId` (one per conversation), and `usage.total_tokens` / `prompt_tokens` / `completion_tokens` / `total_time`. **No user or prompt text in these lines.**
  - Query: `dataset="cribl_logs" cid=="service:ai" message=="Agent usage" | summarize requests=count(), conversations=dcount(sessionId), tokens=sum(toint(usage.total_tokens)) by channel` over `-30d`.
  - **Used (owner, 2026-12-05) three ways:** a line on the Products slide ("You had N AI conversations, and the assistant did 945K tokens of work for you" plus assistants used), and the Bot Buddy callout. (It no longer feeds the Stream AI rule.)
  - Test result in `main`: 2 conversations, 33 AI requests, about 945K tokens, 4 assistants (pipeline builder 15 requests, chat editor 13, KQL helper 4, schema recommender 1). Nothing before today in the 30-day window.

Plain links are normal navigation, not `fetch()` calls, so `config/proxies.yml` doesn't need to change.

## WebGL and share-export spike (2026-12-04)
A throwaway test was injected at runtime into the live-preview iframe. No project files were changed. Environment: Chrome 158 on an Apple M4 Max.

**Iframe sandbox:** `allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-top-navigation-by-user-activation`, with `allow="fullscreen; clipboard-write"`. There is no `allow-same-origin`, so blob URLs are `blob:null/…`.

| Check | Result |
|---|---|
| WebGL | ✅ WebGL2 context (ANGLE Metal). A grainy two-blob gradient shader in brand colors rendered full-screen at DPR 2 (2766×1818) |
| Performance | ✅ about 119 fps, p95 frame 9 ms. **This was a high-end machine; still test on a typical laptop.** Cap DPR and keep the reduced-motion static fallback |
| Readback | ✅ `readPixels` and `drawImage(webglCanvas)` work with `preserveDrawingBuffer: true` |
| Share card | ✅ 1080×1920 2D canvas composed from a shader frame plus text, then `toBlob('image/png')` |
| Bundled font in canvas | ✅ a `.woff2` loaded with `FontFace` from the app's own server and drew into the card |
| File size | ⚠️ PNG about 3.5 MB (the grain noise compresses badly). JPEG at 0.92 was about 0.5 MB. Use JPEG, or tone down the grain on share cards |
| **Download (`<a download>` blob)** | ❌ **Blocked in live preview**, both script-triggered and on a real user click (sync or async). A top-level download in the same browser worked, so the iframe context is the cause. Production (app served from the Cribl host instead of `http://localhost`) is **untested**; re-test after the first deploy |
| Copy image to clipboard | ✅ `navigator.clipboard.write([ClipboardItem image/png])` on a user click |
| Open image in new tab | ✅ `window.open(blobUrl)` opened the PNG in a new tab, where it can be saved or shared |

**Decision for the design:**
- **WebGL is go.** The CSS-blob fallback stays only for no-WebGL and reduced-motion cases.
- **Sharing must not rely on download alone.** The share control tries the download, and also offers **Copy image** and **Open image** (new tab).
- The download-only assumption in Workflow 2 is replaced by this until a production re-test proves download works.

### Round 4 probe: from a HAR of a richer org (secops staging), checked through the app on 2026-12-04
The owner captured a HAR in a staging org with Detect, Stream AI and Guard turned on. Each endpoint was then called through this app's proxy in the test workspace. The HAR is local only and was not copied into the project.

| Stat or signal | Endpoint | Through the app? | Notes |
|---|---|---|---|
| Searches run (job list) | `GET /m/default_search/search/jobs?offset=0&limit=100&filterExp=…&output=short` | ✅ `totalCount` works. **`offset` is required whenever `limit` is set**; leaving it out returned 400, which is why earlier probes looked empty. | Job history only keeps **hours** (105 jobs, all from today), so it can't count searches for the year. |
| **Searches run, last 30 days** | Lake `cribl_logs`, `channel=="SearchAuditLogger"`, `message=="search finished"` | ✅ 101 in 30 days | Each entry has `stats.type` (standard, dashboard, scheduled…), `stats.user` and **`stats.appId`**. **Exclude searches started by apps, including this app's own Lake queries.** Same 30-day window as activity. |
| Notebooks | `GET /m/default_search/search/notebooks?output=short` | ✅ 1 here, 45 in secops | Earlier "empty" was correct for that moment. |
| Teams | `GET /system/teams`, `/system/teams/:id/users` | ✅ 0 here, 1 in secops | Works. Count only; never show names. |
| Users | `GET /products/stream/users` | ⚠️ 0 here; secops returned names and emails | Unreliable through the app, and personal data. **Don't use.** |
| **Detect in use (owner: on or off only, no Detect stats)** | The installed `__cribl_security` app isn't visible to apps. Signals that are: Search datasets named `sec_ocsf_*` (for example `sec_ocsf_detection_alerts`), a Lakehouse engine whose pipeline is `pack:cribl-siem`, and the `cribl-siem` Search pack. | ✅ dataset list works (none here) | **Detect stat candidate:** count alerts and top detection names over 30 days from `sec_ocsf_detection_alerts` / `sec_ocsf_detection_signals`, as the Detect app's own queries do. |
| **Guard in use** | The `sensitive_data_scanner` function in any enabled pipeline (the HAR's added "detect" function was actually this Guard/SDS function, with `rulesetId` like `Credentials_CDN`), plus `GET /ai/settings/guard/selected-model` and `GET /ai/guard/findings?earliest=-30d` | ✅ findings returns an array (0 here) | Stat candidates: pipelines with Guard and findings in 30 days. SDS rulesets are at `/m/:gid/lib/sds-rulesets`. |
| **Stream AI / Copilot in use** | A group with `type: "stream_ai"` in `/products/stream/groups`; `GET /ai/settings/disabled` (`disabled`, `mode`); `GET /ai/settings/features` | ✅ | `GET /ai/sessions/billy` lists AI assistant conversations: 0 here, many in secops. It **includes people's names**, so count only. |
| Lakehouse engines (Search) | `GET /m/default_search/search/local_search/engines`, `.../federated-search/engines` | ✅ (0 here) | Engines plus their datasets. |
| Lake Lakehouses | `GET /products/lake/lakes/default/lakehouses` | ✅ (already used) | |
| **Built-in packs** | Pack `source` field | ✅ | Dispensary packs: `https://packs.cribl.io/…` or `marketplace.cribl.io`. Custom or uploaded: `file:…/state/packs/…` or `file:…/groups/<g>/default/<id>`. **Built-in candidate: `HelloPacks`** (author "Cribl, Inc.", under `…/failover/…`). The owner should confirm the built-in list. |
| Installed apps | `GET /apps` | ❌ still blocked for apps | The HAR confirms the UI sees it (Detect is `__cribl_security`, hidden). |
| **Installed app count** | Lake `cribl_logs`, `channel=="AppPlatformMetricsReporter"`, field **`appCount`**, logged every minute | ✅ 21, then 23 after this app's preview and install | Count only, no names. It likely **includes system apps** (`__cribl_*`) and `__dev__` previews, so a customer-facing number needs care. Could be shown as "apps on your platform", or not used. |
| **Detect on/off (better signal)** | Lake `cribl_logs`, `channel=="app-backend"`, `cid=="app:__cribl_security"` | ✅ | Detect's own backend logs "…skipped, **Cribl Detect is not enabled**" about every minute while Detect is off (43K entries in 30 days here). **Off** = those messages in the last day. **On** = Detect backend activity without them, together with the `sec_ocsf_*` datasets. **Confirmed with the secops org (Detect on), 2026-12-04:** an enabled workspace logs messages such as `detection alerts: run metrics`, `detection alerts: pass metrics`, `signal notifications: run complete`, `triage admission: run metrics` and `event processing: …`, and **no** "not enabled" messages. **Rule:** over the last 24 hours, **on** if any `cid=="app:__cribl_security"` message starts with `detection alerts: run` or `detection alerts: pass`, or is `signal notifications: run complete`, and none contains `Cribl Detect is not enabled`. **Off** if any contains `Cribl Detect is not enabled`. **Unknown** if there are no Detect backend logs, for example if the dataset is missing or retention is short; then fall back to the `sec_ocsf_*` datasets. `AI triage is not enabled` appears in both workspaces, so ignore it for on/off. |

### Products "in use" rules (owner-approved, 2026-12-04)
- **Stream:** at least one Stream worker group. **Edge:** at least one Edge fleet. **Search / Lake:** as already probed.
- **Insights:** enabled in `/system/settings/insights`.
- **Stream AI:** AI isn't turned off (`/ai/settings/disabled` → `disabled !== true`), **and** a worker group with `type: "stream_ai"` exists, read from `/products/stream-ai/groups` (not in `/master/groups` on Cloud). **Assistant use does not count** (owner, 2026-12-05, corrected: chats made `main` look like it had Stream AI before it was provisioned). This also feeds Bleating Edge and the "Still to explore" Stream AI item.
- **Guard:** an enabled `sensitive_data_scanner` function in any pipeline, in any group including Stream AI groups.
- **Detect:** on, off or unknown from Detect's backend logs (see the probe table), with the `sec_ocsf_*` datasets as the fallback. **On/off only; no Detect stats.**

### Counting rules **(decided by owner, 2026-12-04)**
Rules received from the owner:
1. **Packs:** ~~packs that come included with Cribl don't count~~. **Superseded:** count packs that had data flow through them, including preinstalled ones.
   - **Owner direction (2026-12-04):** prefer "**data flowed through it**" as the test for an active Stream or Edge pack.
   - **Probed and works:** the `cribl_metrics` Lake dataset has a **`pack.in_events`** metric with `id` = the pack id and `worker_group`. The query is `dataset="cribl_metrics" | where metric=="pack.in_events" and value > 0 | summarize events=sum(value), lastSeen=max(_time) by id, worker_group` over `-30d`. In the test workspace, only **`ata`** had data: 250K events in 30 days, out of 8 installed Stream packs.
   - **Classifying by `source`** is still useful as a guard and a fun breakdown:
     - **system / preinstalled:** a `default/<id>` folder with author "Cribl, Inc.", for example `HelloPacks`. **Counts if data flowed through it** (owner, 2026-12-04). Idle preinstalled packs simply don't show up.
     - **inherited:** a `group:<fleet>/…` source. De-duplicate it.
     - **Dispensary:** `packs.cribl.io`, `marketplace.cribl.io` or GitHub.
     - **installed from a file:** `…/state/packs/*.crbl`.
     - **built in the UI:** a `default/<id>` folder without the Cribl author.
   - **Rule (owner, 2026-12-04): a Stream or Edge pack counts if data flowed through it in the window, whether it was preinstalled, from the Dispensary, installed from a file or built in the UI.** The source classification only feeds the breakdown copy.
   - **Search packs (owner, 2026-12-04): always count as installed, no matter what (preinstalled included).** They have no data-flow metric. Packs in use = Stream/Edge packs with data in the window, plus every Search pack.
   - ~~Pack Rat based on packs in use, more than 3~~. **Superseded (owner, 2026-12-04): Pack Rat = 10+ packs installed** (see Scenario callouts).
   - ~~How to tell them apart~~: decided, the pack item's `source` field (and author), as classified above.
2. **Sources and destinations (owner, confirmed 2026-12-04):**
   - **Source counts** only if it had data flowing through it **and** is still enabled. **Datagen never counts** (owner, 2026-12-04), just as devnull never counts as a destination.
   - **Destination counts** only if it had data flowing through it **and** is still enabled. **devnull never counts.**
   - How the app applies these rules (prototype, verified in the test workspace: 8 sources and 2 destinations counted after the datagen rule):
     - It matches the metrics name `type:id` to the config `type:id`. For pack items it uses `type:<pack>.<id>`, read from `/m/:gid/p/:pack/system/inputs|outputs`. A disabled pack disables its items.
     - Syslog rows ending in `:tcp` or `:udp` are merged into their source.
     - Collector runs (`collection:…`) aren't sources; they're counted under Collectors.
     - Metrics rows with no group, and rows with no matching config (deleted), don't count.
   - Original wording: count only the ones that **have actually had data sent through them**. Configured-but-idle and disabled ones don't count, and neither do built-ins such as `CriblLogs`, `CriblMetrics`, `devnull` and `default`.
   - **Decided (owner, 2026-12-04): try a longer-lived signal (B), and accept a labeled recent window (A) as the fallback.**
   - **B works: the `cribl_metrics` Lake dataset**, probed 2026-12-04.
     - Cribl.Cloud writes its internal metrics into Lake. In the test workspace, the data reaches back about 30 days, which is the dataset's `retentionPeriodInDays`; customers can change it. That's far longer than Monitoring (1–2 days) or System Insights (`/m/default_search/system-insights/ttl` = 2 days).
     - It is read through the read-only Search query endpoint `GET /m/default_search/search/query?query=…&earliest=-30d&latest=now`. That returns a job; poll `GET /m/default_search/search/jobs/{id}/results`, which returns **NDJSON**: a header line, then rows.
     - Fields: `metric`, `value`, `input`, `output`, `worker_group`, `workspace`, `_time`. Rows where `input` or `output` is null are group totals; ignore them.
     - Active sources, 30 days: `dataset="cribl_metrics" | where metric=="total.in_bytes" and value > 0 | summarize bytes=sum(value), firstSeen=min(_time), lastSeen=max(_time) by input, worker_group`. Returned 21 rows. `input` looks like `type:id`, for example `file:gunicorn`, `cribl_http:ata.ata_web`, or `collection:<job>` for collector runs.
     - Active destinations, 30 days: the same with `metric=="total.out_bytes"`, `by output, worker_group`. Returned 10 rows, for example `cribl_lake:ata.ata_web` and `devnull:devnull`.
     - The same data can feed **Top 5 busiest over 30 days**, replacing the 24-hour window.
     - Caveats:
       - The window equals the dataset's retention, so label it honestly ("in the last 30 days").
       - Search queries use Search compute, so run them once a day in the **scheduled backend job**. **Updated (design doc, 2026-12-05):** on a cache miss the page runs them once in the browser, behind the loading screen; the cost is disclosed in the README.
       - If the dataset is missing or the query fails, fall back to A: Monitoring's 1–2 days, labeled "recently".
       - Policies needed: `/m/default_search/search/query` (GET) and `/m/*/search/jobs/*` (GET).
   - Per-source `/system/status/*` reports only health (Green and so on), with no last-data time, so it isn't usable for this.

Every count in the story follows these rules once they're written. The scheduled backend job applies them when computing the cache.

## Data & Integration Points
### Data Display
Probed on 2026-12-04 from inside the app frame (live preview, org `infallible-woger-fhvvwq3`, Cribl 4.21.0). Everything went through the app proxy, so it reflects `policiesOnly` access. Also informed by the Cribl-Community apps `cc-visicore-criblvision` and `cc-armo-cribl-architecture-designer`.

| Data | Endpoint | Result | Feeds |
|---|---|---|---|
| **Daily ingest and delivery, full year** | `GET /system/licenses/usage` | ✅ 365 daily rows: `inBytes`, `outBytes`, `inEvents`, `outEvents`, `exemptedLicenseInBytes`, plus an `edge` sub-breakdown. Test org: 22.9 GB in, 14.6 GB out | Ingested, Reduced (in vs out), busiest day, monthly trend |
| Recent volume (Monitoring) | `POST /system/metrics/query` (read-only query) | ✅ but only about 1–2 days kept, so not usable for the year | Maybe a "right now" stat; per-source/destination top 5 is limited to the recent window |
| Groups, fleets, workspaces footprint | `GET /master/groups`, `/products/{stream,edge,search,lake,outpost}/groups` | ✅ test org: 2 Stream groups, 8 Edge fleets, 1 Search, 1 Outpost; Lake 0 groups | Footprint, products in use |
| Worker nodes | `GET /master/workers`, `/master/summary/workers` | ✅ (needs `/master/workers/*` for items) | Footprint |
| Stream workers and Edge nodes (split) | `GET /master/summary/workers?filterExp=info.cribl.distMode=="worker"` and `=="managed-edge"` | ✅ 2 and 2 in `main` (2026-12-04). **Owner: Edge node count goes on the Footprint slide; count connected now is fine.** | Footprint |
| Sources per group | `GET /m/:gid/system/inputs` | ✅ type, `connections` (QuickConnect targets) | Plumbing, scenario callouts (Data Hoarder) |
| Destinations per group | `GET /m/:gid/system/outputs` | ✅ type (s3, cribl_lake, webhook, …) | Plumbing, callouts |
| Pipelines per group | `GET /m/:gid/pipelines` | ✅ includes pack pipelines (`pack:…`) and function lists | Plumbing, callouts, archetype |
| Routes per group | `GET /m/:gid/routes` | ✅ name, pipeline, output, filter, final, disabled | Callouts (passthru → storage) |
| Collectors per group | `GET /m/:gid/lib/jobs` | ✅ | Plumbing |
| Config Git history | `GET /version` (latest 100 commits: hash, date, message, author), `/version/count` (total, e.g. 1992), `/m/:gid/version`, `/m/:gid/version/count` | ✅ in the first probe without query params. ⚠️ Every later call used `?count=N` and returned 403 through the proxy. **Re-verify** plain `/version` with the current policies, and find a way to read more than 100 commits or filter to 2026 | "Changes made this year", busiest month |
| Search datasets | `GET /m/default_search/search/datasets` | ✅ 43 datasets by type (cribl_lake, s3, azure_blob, gcs, …) | Products in use (Search, Lake), callouts |
| Search usage groups | `GET /m/default_search/search/usage-groups` | ✅ empty in the test org | Probably not used |
| License quota | `GET /system/licenses` | ✅ but empty on Cloud | Not used |
| Data Insights metrics | `POST /insights/metrics/query` | ❌ 400 (expression format unknown) | Not used unless needed |
| **Round 2 (2026-12-04)** | | | |
| Packs installed | `GET /m/:gid/packs` (Stream groups, Edge fleets, `default_search`) | ✅ test org: 8 in `default`, 1 in Search, 0 in an Edge fleet | Footprint |
| Lookup files | `GET /m/:gid/system/lookups` | ✅ 7 in `default`, 5 in Search | Footprint |
| Search dashboards | `GET /m/default_search/search/dashboards` | ✅ 5, with `created` and `createdBy` | Footprint (Search) |
| Saved searches | `GET /m/default_search/search/saved` | ✅ 5, with `schedule` | Footprint (Search) |
| Dataset providers | `GET /m/default_search/search/dataset-providers` | ✅ 16 by type | Footprint, "active search sources" |
| Lake datasets | `GET /products/lake/lakes/default/datasets` | ✅ 20 | Footprint (Lake) |
| Lakehouse engines | `GET /products/lake/lakes/default/lakehouses` | ✅ 0 in the test org | Footprint (Lake), products in use |
| Insights | `GET /system/settings/insights` | ✅ `insights.enabled: true`. `/insights/inventory/{gid}` also works | Products in use (Insights) |
| Stream AI | `GET /ai/settings/features`, `/ai/settings/disabled` | ✅ feature flags such as `copilot_chatbot`, `agentic_search`, plus `disabled: false` | Products in use (Stream AI) |
| Guard | `GET /ai/settings/guard/selected-model`, `/ai/guard/findings?earliest=-30d` | ✅ model `cribl-privacy`; findings returned `[]` | Products in use (Guard) |
| Git history (re-verified) | `GET /version`, `/version/count` | ✅ 100 commits, count 1992. `/version?count=150` still 403 | Changes made |
| Search jobs, notebooks, teams (resolved 2026-12-04) | `/m/default_search/search/jobs`, `/m/default_search/search/notebooks`, `/system/teams` | Job list keeps only hours, so **searches run** come from the search audit log in `cribl_logs` (30d). **Notebooks** ✅ 1 in `main`. **Teams** 0 in `main` | Searches run (Inquisitor), notebooks (Inspector), teams |
| ❌ Users | `GET /system/users` | 405, and the group form gives 403 "User management is not allowed in this deployment". Cloud users live in the org, not the workspace | **Dropped** |
| ❌ Apps installed | `GET /apps` | The platform **rejects** `/apps` paths in `policies.yml` ("Apps management paths are not allowed"), and the proxy blocks the call as cross-app access | Installed list **dropped**. Apps people opened are visible by id in `cribl_logs` ("Serving app"), which drives App Enthusiast and the AI Agent app check |
| ❌ Workspace list and name endpoints | `/workspaces/*`, `/cloudConfig` | Not reachable through the app proxy | The workspace name comes from the `CRIBL_API_URL` host prefix, e.g. `main-infallible-woger-…` → `main` |

**Permission pattern learned:** a collection grant such as `/m/:gid/system/inputs` returns 200 but **an empty list** unless item paths are also granted. Adding `/m/*/system/inputs/*` (or the unprefixed `/system/inputs/*`) made the items appear. Which of the two forms is needed isn't settled yet, so `config/policies.yml` currently declares both. Trim it during the build.

**Privacy note:** `/version` returns commit author names and emails. Any "top contributor" stat must stay off share images by default, like the org name.

### Create/Modify/Delete
Nothing in Cribl configuration. The app only reads: GET calls, plus the `POST /system/metrics/query` read-only query if it is used. The only write is the app's own daily stats cache in its KV store.

### External Integrations
None. No social networks and no share links; sharing is local (Download, Copy image, Open image in a new tab). The "still to explore" items are plain links to cribl.io and docs.cribl.io, which open in a new tab.

## Permissions & Access
### Different Users See Different Data?
No. The app is meant for admins only, and everyone who opens it sees the same **workspace-wide** story (confirmed by the owner, 2026-12-04). There is no per-user or per-group filtering. Under `policiesOnly`, anyone the app is shared with gets exactly the read access declared in `config/policies.yml`, whatever their own role. So "admin only" is enforced by **who the admin shares the app with**, not by checks inside the app.

### Permission-Denied Behavior
Confirmed by the owner, 2026-12-04:
- **One stat fails** (403, error or timeout): that slide or callout is quietly hidden. It is never shown as zero, and a product whose read failed is never listed as "not used".
- **Fewer than 3 stat slides survive:** a friendly "not enough data yet" screen replaces the story.
- **Everything fails** (for example, permissions were removed): the same screen adds a calm, no-blame note that the app needs its declared permissions, pointing to the app's **Permissions** settings tab.

## State & Secrets
### Saved State
Decided by the owner, 2026-12-04: **the computed stats are cached in the app KV store and refreshed daily.**
- There is one shared cache for the workspace, since everyone sees the same story. It holds the normalized `WrappedStats` object plus a `computedAt` timestamp, and records which stats were available.
- **Decided by the owner, 2026-12-04: a scheduled backend job writes the cache. The page never writes it.**
  - A backend endpoint (for example `refresh-stats` in `config/backend.yml`) runs daily from `config/schedules.yml`. It reads the Cribl APIs, computes `WrappedStats`, and writes it to KV.
  - This satisfies the `AGENTS.md` rule never to trigger an overwrite automatically on page load.
- The frontend only **reads** the cache.
  - If the cache is missing (first install, before the first scheduled run), the page computes the stats in the browser for display only and does **not** write KV.
  - Whether to show an "updated N hours ago" note is left to the builder.
- Backend fetches use the same `policies.yml` grants as the frontend. Keep the backend scaffold (`backend/`, `tsconfig.backend.json`), replacing the example `hello` endpoint.

### General-settings
None (owner, 2026-12-04). There is no admin settings page; the story just works. The time window stays the design doc's author's call: calendar 2026 to date, filtered from the 365 daily rows of `/system/licenses/usage`.

### User-Specific Settings
None (owner, 2026-12-04). The show-org-name toggle was later removed entirely.

### Secure Secrets
None. The app has no external API keys, and Cribl API auth is handled by the platform proxy.

## Scope
### Must-Have (MVP)
Agreed with the owner, 2026-12-04. **Stats are a snapshot in time; that's fine, because usage changes quickly.** The only year-long series is ingest and delivery from billing data. Every stat follows the hide-on-failure rules. All endpoints were probed on 2026-12-04 (see Data Display). Each needs a `policies.yml` entry for the collection path **and** the item path `.../*`. The unprefixed collection form (for example `/packs`) was what unlocked the `/m/:gid/...` lists.

1. **Cover.** It names **the workspace** the story covers, for example "Your 2026 in the *main* workspace", because the app can only see the workspace it runs in, not the whole Cribl.Cloud org (owner, 2026-12-04). The name shows on screen only; share images never carry it, and there is no toggle (owner, 2026-12-04). The name comes from the `CRIBL_API_URL` host prefix (`main-…` → `main`), because the workspace endpoints are not reachable.
2. **Ingested** (2026 total) and **Reduced** (in vs out, percent and plain-language equivalent), from `/system/licenses/usage`.
3. **Footprint and what you built.** Counts, grouped into a few slides:
   - ~~Workspaces~~: not reachable. The cover names this workspace instead.
   - ~~Users~~: not available on Cloud (dropped). **Teams** `/system/teams` returns 0 in `main` (in the stats inventory for a decision).
   - **Stream groups, Edge fleets, workers.** ✅ probed
   - **Sources, destinations, pipelines, routes, collectors.** ✅ probed. Plus **activated** sources and destinations (enabled, that is not `disabled`; possibly also healthy via `status`).
   - **Packs installed, Stream and Search:** `/m/:gid/packs`. ✅
   - **Lookup files added, Stream and Search:** `/m/:gid/system/lookups`. ✅
   - ~~Apps installed~~: blocked by the platform (dropped).
   - **Search:** dashboards ✅, saved searches ✅, datasets ✅ (43; about 20 of the customer's own after skipping built-ins and samples). Dataset providers removed from the story (owner, 2026-12-05). Notebooks ✅ (1 in `main`); **searches run** come from the search audit log in `cribl_logs`. All are under `/m/default_search/search/...`.
   - **Lake:** lakehouse engines ✅ and Lake datasets ✅ (20), under `/products/lake/lakes/default/...`.
4. **Products in use.** Stream, Edge, Search, Lake, and also **Insights, Detect, Stream AI, Guard**. Readable signals:
   - Insights: `/system/settings/insights` `enabled` ✅.
   - Stream AI: `/ai/settings/features` and `/ai/settings/disabled` ✅.
   - Guard: `/ai/settings/guard/selected-model` and `/ai/guard/findings` ✅.
   - ~~Detect: no signal found yet~~. **Resolved:** Detect on/off from its backend logs in `cribl_logs` (see the probe table).
   - ~~The "in use" rule for each is still to be defined~~. **Decided:** see the design doc's product "in use" rules.
5. **Top 5 busiest** sources and destinations. **Updated:** from Lake `cribl_metrics` over about 30 days, with `/system/metrics/query` (1–2 days, labeled "recently") as the fallback.
6. **At least one scenario callout** (Data Hoarder), with the structure ready for more as the owner adds scenarios.
7. **Still to explore**, from the owner's list, with marketing and docs links.
8. **Closing award card.**
9. **Share** (Download, Copy image, Open image) on the final recap page only. No org or workspace name on images, and no toggle (owner, 2026-12-04).
10. **Daily KV cache**, the hide-on-failure rules, the "not enough data yet" screen, and the loading screen.
11. **Dark animated look**, with a static version for reduced-motion users and a CSS-blob fallback if WebGL fails in the iframe.

### Nice-to-Have (Defer)
- **Archetype / Ian costume slide.** It waits on the scenario-callouts-vs-archetype decision. The swappable Ian rig itself can still be built for the cover and closing card.
- Other share sizes (for example landscape for LinkedIn). The first version is square.
- Design-team-drawn Ian art replacing the code-built rig.
- More scenario and result-based callouts as the owner defines them.
Confirmed by the owner, 2026-12-04.

### Out of Scope
- **Peer comparisons** or "top X%" lines against other customers. Ruled out by the owner, 2026-12-04, even if benchmark data appears.
- Org-wide stats across multiple Cribl.Cloud workspaces (the app only sees its own workspace).

Confirmed by the owner, 2026-12-04:
- A light theme or theme switcher.
- On-prem.
- Social integrations or share links.
- Reusing art from `inspiration/`: Ian images, the line-icon set, and reference screenshots. New art is drawn fresh.

**Logo exception (owner, 2026-12-04):** wherever a Cribl or product logo appears, it **must be the official file**, never redrawn. The official marks are in `inspiration/brand/` (Cribl logo and mark) and `inspiration/svg/`:
- Stream, Edge, Search, Lake, Lakehouse, Detect, Stream AI and Cloud each have a logo and a mark.
- Only the files actually used get copied into `src/assets/`. On the dark background use the White or 2C-White variants.
- **Gap:** there is no official Insights or Guard mark in the folder. Ask the owner or brand for them, or show those two as text only until they arrive.

## UI Preferences
### Overall Structure
Confirmed by the owner, 2026-12-04:
- A single-page vertical, paged scroll story of about 10–16 full-screen slides that build as each slide arrives.
- A progress indicator and next/previous controls.
- A **Share** button only on the final recap page (see Workflow 2).
- No other pages: no settings page and no navigation menu.

### Look/Feel
Confirmed by the owner, 2026-12-04. Logos are the official files (see Out of Scope).
Dark only (Coal Lump `#020E1B` base), Spotify-Wrapped structure (grainy glow blobs, one huge number per slide) blended with a Snowhouse-style scroll story. Cribl brand colors and fonts (`inspiration/brand/`), not Capra visuals (explicit opt-out). One WebGL shader background. New code-built SVG art, including a swappable Ian the goat rig; Ian always looks happy. No red or warning styling on the missed-opportunities slide.

**Text color (owner, 2026-12-04):** text shouldn't be all white. Use brand-color gradients with a slow animated sheen on big numbers, callout titles and the cover year, and color key words in the lines of text, for example "built" in teal, "moved" in violet and "tamed" in kumquat. The cover leads with a huge multi-color year. Share cards use a white-to-accent gradient on the main number. Check that colored text stays readable over the background glow of the same color.

**Loading screen (owner, 2026-12-04):** when stats aren't cached (first visit after install, or a cache miss), show a branded loading screen instead of a blank background. It has the title "Wrapping your {year}", rotating Cribl-flavored lines, a progress bar, and a checklist of the real load steps with live details (for example "121 sources and 15 destinations to check"). After about 20 seconds, add a line saying first visits are slow and the daily snapshot makes later visits instant. Measured in the test workspace: the 30-day Lake activity search takes about 43 seconds, and the full live load about 49 seconds, so the cache is what makes normal visits fast. Start the Lake search first, in parallel with the other reads, and run the load only once (React StrictMode runs effects twice in development).

**Closing recap (owner, 2026-12-04):** the final slide is a wrap-up of data ingested, data reduced and every callout the customer earned, shown as badges. Its square share card uses the same recap layout and is meant to be the best image to share. If a stat is missing, its tile is dropped; if no callouts are earned, the badge row is dropped.

**Text motion (owner, 2026-12-04, after testing the prototype):** the final build needs **more animated, more dynamic text** than the prototype's simple word fade-up. Candidate techniques for the motion brief (GSAP SplitText and ScrollTrigger):
- per-character and per-line mask reveals,
- numbers that scramble then resolve, or roll like an odometer,
- headlines scrubbed by scroll in pinned scenes,
- kinetic emphasis on the key word,
- staggered exits as a slide leaves.

Reduced-motion users still get the static version.
