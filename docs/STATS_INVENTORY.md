# Cribl Wrapped 2026: stats inventory for owner review

Built on 2026-12-04 from the prototype and probes; refreshed 2026-12-05 with a **Suggested** decision per row (Claude's recommendation; the owner's Decision wins). **Your value** is the test workspace (`main`); "see preview" means the prototype shows it, but it wasn't copied here. Exact rules and endpoints are in `APP_DEFINITION.md`.

**Reviewed by the owner on 2026-12-05.** All rows have a decision.

**How to review:** put **Keep**, **Change** (say how), **Remove** or **Add** in the **Decision** column. Add new rows at the bottom.

Windows: **Year** = calendar year to date (billing data). **30d** = Lake retention for `cribl_metrics` and `cribl_logs`, about 30 days (customer-configurable). **Now** = a snapshot at cache time.

## In the story now

| # | Stat | Slide | Rule (short) | Window | Your value | Suggested | Decision |
|---|---|---|---|---|---|---|---|
| 1 | Workspace name | Cover | From the `CRIBL_API_URL` host prefix | Now | main | Keep | Keep (owner, 2026-12-05) |
| 2 | Data ingested | Ingested | Sum of daily `inBytes` | Year | 21.7 GB over 338 days | Keep | Keep (owner, 2026-12-05) |
| 3 | Busiest day | Ingested (note) | Day with the most `inBytes` | Year | July 18 (157 MB) | Keep | Keep (owner, 2026-12-05) |
| 4 | Data reduced % | Reduced | 1 − out ÷ in, clamped at 0 | Year | 39% | Keep | Keep (owner, 2026-12-05) |
| 5 | Data saved | Reduced | in − out | Year | see preview | Keep | Keep (owner, 2026-12-05) |
| 6 | Stream worker groups | Footprint | Groups of type `stream` | Now | see preview | Keep | Keep (owner, 2026-12-05) |
| 7 | Edge fleets | Footprint | Groups of type `edge` | Now | see preview | Keep | Keep (owner, 2026-12-05) |
| 8 | Stream workers | Footprint | Nodes connected now with mode `worker` (`/master/summary/workers` filtered) | Now | 2 | — | Keep (owner) |
| 8b | Edge nodes | Footprint | Nodes connected now with mode `managed-edge`; a count for now, not a yearly peak | Now | 2 | — | Add (owner, 2026-12-04) |
| 9 | Active sources | What you built | Had data **and** still enabled; not datagen, collector runs or built-ins | 30d | **8** of 121 configured | Keep | Keep (owner, 2026-12-05) |
| 10 | Active destinations | What you built | Had data **and** still enabled; not devnull | 30d | **2** of 15 configured | Keep | Keep (owner, 2026-12-05) |
| 11 | Pipelines | What you built | Pipelines you own (not `pack:`) | Now | 123 | Keep | Keep (owner, 2026-12-05) |
| 12 | Routes | What you built | Route entries across groups | Now | 23 | Keep | Keep (owner, 2026-12-05) |
| 13 | Collectors | What you built | Saved collector jobs | Now | 3 | Remove (low interest) | **Keep** (owner: collectors are interesting) (owner, 2026-12-05) |
| 14 | Packs | What you built | Today: packs in use (Stream/Edge with data + all Search packs). Pack Rat now uses **installed** | 30d | 2 in use; 9 Stream/Edge installed + Search packs | Change: show packs **installed** (matches Pack Rat) with the "where they came from" breakdown (#37) | **Change:** packs installed (inherited group copies skipped) + where they came from (owner, 2026-12-05) |
| 15 | Lookup files | What you built | Stream lookups (+ Search) | Now | 39 | Keep | Keep (owner, 2026-12-05) |
| 16 | Config changes | What you built | `/version/count`. **All time, not this year** (only 100 commits are readable) | All time | 1,992 | Keep, labeled "all time" | **Keep**, labeled "all time" (owner, 2026-12-05) |
| 17 | Dashboards | Search & Lake | Search dashboards | Now | see preview | Keep | Keep (owner, 2026-12-05) |
| 18 | Saved searches | Search & Lake | Saved searches | Now | see preview | Keep | Keep (owner, 2026-12-05) |
| 19 | Search datasets | Search & Lake | Datasets | Now | see preview | Keep | **Change:** only your own datasets; skip built-ins (Edge, Leader, meta and Cribl sample providers, the `*_flowlogs` sample datasets, the 6 built-in Lake datasets, engine-managed datasets) (owner, 2026-12-05) |
| 20 | Dataset providers | Search & Lake | Providers | Now | see preview | Remove (jargon; datasets is enough) | **Remove** (owner, 2026-12-05) |
| 21 | Lake datasets | Search & Lake | Lake datasets | Now | see preview | Change: count only your own Lake datasets (skip the 6 built-ins) | **Change:** only your own Lake datasets (owner, 2026-12-05) |
| 22 | Lakehouses | Search & Lake | Lake lakehouses | Now | see preview | Keep | Keep (owner, 2026-12-05) |
| 23 | Products in use | Products | Stream, Edge, Search, Lake, Lakehouse, Insights, Stream AI, Guard, Detect, plus the AI assistant line | Now | see preview | Change: fold the Lakehouse chip into Lake (matches Still to explore) | **Change:** Lakehouse chip folded into Lake (owner, 2026-12-05) |
| 24 | Top 5 sources | Top 5 | By bytes, counted sources only | 30d | gunicorn 1.2 GB, ata_web 281 MB, nginx_access 102 MB… | Keep | Keep (owner, 2026-12-05) |
| 25 | Top 5 destinations | Top 5 | By bytes, counted destinations only | 30d | cribl_lake:ata_web 142 MB, cribl_http:ata_web 141 MB | Keep | Keep (owner, 2026-12-05) |
| 26 | **Data Hoarder** (callout) | Callout + recap badge | A source sent straight (no pipeline or passthru) to storage | Now | ✅ in_syslog_tls → S3Test | — | Keep (owner's callout list) |
| 27 | **Pack Rat** (callout) | Callout + recap badge | **10+ packs installed** (owner, 2026-12-04) | Now | check preview (about 10 installed) | — | Change (owner) |
| 27b | **Other callouts** | Callout + recap badge | Owner's starter list: Inquisitor, UI Nerd, Inspector, Lord of the Edge, Bleating Edge, Speedy Searcher, Data Conductor, AI Agent, App Enthusiast (3+ apps opened in 30d), Bot Buddy (5+ AI conversations). Rules in `APP_DEFINITION.md` | Mixed | see preview | — | Add (owner; names final, App Enthusiast at 3, 2026-12-05) |
| 28 | Still to explore | Explore | Owner's list (2026-12-05): Search, Edge, Lake + Lakehouse engines, Apps, Guard, Detect, Stream AI | Now | Guard, Detect | — | Decided (owner, 2026-12-05) |
| 29 | Recap | Closing (shareable) | Ingested + reduced + callout badges | Year | 21.7 GB · 39% · Data Hoarder | Keep | Keep (owner, 2026-12-05) |
| 41 | **Alerts** | Search & Lake (after Dashboards) | Saved searches with notification targets set up (`schedule.notifications.items` not empty) and notifications not turned off | Now | 2 | — | **Add** (owner, 2026-12-05) |
| 42 | Saved searches | Search & Lake | **Changed:** only people's own (skip `lib: cribl` library examples) | Now | 3 of 5 | — | Kept as the 8th stat to make the grid even (proposed 2026-12-05) |

## Available, not used yet (verified readable through the app)

| # | Candidate | Rule / source | Window | Your value | Caveat | Suggested | Decision |
|---|---|---|---|---|---|---|---|
| 30 | Searches run (now used by Inquisitor) | Lake `cribl_logs` SearchAuditLogger "search finished", **excluding searches started by apps** | 30d | ~0 by people (101 total, nearly all by this app) | The search job list only keeps hours, so 30d is the best available | Add: "N searches run" on the Search slide | **Add** to the Search slide (owner, 2026-12-05) |
| 31 | Notebooks (now used by Inspector) | `/m/default_search/search/notebooks` | Now | 1 | | Add: notebooks count on the Search slide | **Add** to the Search slide (owner, 2026-12-05) |
| 32 | Teams | `/system/teams` | Now | 0 | Count only, never names | Remove (0, low value) | **Remove** (owner, 2026-12-05) |
| 33 | Search engines | `/search/local_search/engines` | Now | 0 | Speedy Searcher now uses searched Lakehouse-engine datasets instead | Remove (superseded by the Lakehouse-engine dataset rule) | **Remove** (owner, 2026-12-05) |
| 34 | AI assistant use | `cribl_logs` `service:ai` "Agent usage": conversations (distinct `sessionId`), AI requests, tokens, assistants used (pipeline builder, chat editor, KQL helper, schema recommender) | 30d | 2 conversations, 33 requests, ~945K tokens (owner's test, 2026-12-05) | No people or prompt text in these lines. `/ai/sessions/billy` only lists the app's own chats | — | Add (owner, 2026-12-05): its own AI slide and the Bot Buddy callout. **Not** the Stream AI rule (corrected 2026-12-05) |
| 35 | Pipelines protected by Guard | Pipelines with an enabled Sensitive Data Scanner | Now | 0 | | Remove (used only for the Guard rule) | **Remove** (owner, 2026-12-05) |
| 36 | Guard findings | `/ai/guard/findings?earliest=-30d` | 30d | 0 | | Remove (0, and findings can be sensitive) | **Remove** (owner, 2026-12-05) |
| 37 | Where your packs came from | Pack `source`: Dispensary / file / built by you / preinstalled | Now | 4 Dispensary, 2 from file, 2 built, 1 preinstalled | Fun breakdown for the packs slide | Add (with #14) | **Add** (with #14) (owner, 2026-12-05) |
| 38 | Apps on the platform | Lake `cribl_logs` `appCount` | Now | 23 | **No names; includes system and `__dev__` apps**, so it's inflated | Remove (inflated; App Enthusiast covers apps) | **Remove** (owner, 2026-12-05) |
| 39 | Busiest source's first or last seen | Activity data | 30d | see preview | | Remove (low interest) | **Remove** (owner, 2026-12-05) |
| 40 | Config changes this year | Not possible (only 100 commits are readable) | — | — | Would need a different source | — | Not possible |

## Not possible or dropped

| Item | Why |
|---|---|
| Installed app names (App Enthusiast) | `/apps` is blocked, **but** apps people opened in the last 30 days are visible by id in `cribl_logs` ("Serving app"). Possible as "apps used" with ids, not friendly names |
| Users | `/products/stream/users` was empty through the app and holds personal data |
| Detect stats | Owner: Detect is on/off only |
| Search job history for the year | The list keeps only hours |
| Per-source volume for the full year | Only 30 days of per-source metrics exist |

## Used by the archetype (owner, 2026-12-05)

The archetype, level and bright spots on the recap reuse stats already listed above; no new reads. Inputs: data ingested and percent reduced (year), active destinations (30d), pipelines, packs, Edge nodes, Edge fleets, searches run by people (30d), dashboards, alerts, AI conversations (30d), AI data sources with data (30d), apps opened (30d, not this app), notebooks, and Detect on/off. Bars and rules: the design doc, "Archetype reveal and closing recap".

## Add your own

| # | Stat you want | Notes | Decision |
|---|---|---|---|
| | | | |
