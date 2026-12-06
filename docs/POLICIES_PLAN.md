# Trimmed `policies.yml` for the build

Drafted 2026-12-05 from the design doc and the prototype's data layer (`src/prototype/data.ts`). **Not applied yet:** the live `config/policies.yml` is still the broad probe set (107 entries), and the backend spike depends on it. Apply this during the build, then re-run the live preview to confirm that nothing returns 403.

Rules (from the live preview):
- Declare the collection **and** the item path (`.../*`); a collection grant alone returns empty lists for `/m/:gid/...`.
- KV (`/a/{appId}/kvstore/*`) is granted automatically; don't declare it.
- The backend job uses the same grants.

## Keep (24 paths, all `GET` unless noted)

| Path | Item path | Used for |
|---|---|---|
| `/master/groups` | `/master/groups/*` | Groups, the footprint, and per-group reads |
| `/products/stream-ai/groups` | — | Stream AI in use: Cloud lists Stream AI groups only here, not in `/master/groups` (probed 2026-12-05) |
| `/master/summary/workers` | — | Stream worker and Edge node counts (`filterExp` on `distMode`) |
| `/system/licenses/usage` | — | Year ingest and delivery, Reduced, busiest day |
| `/version/count` | — | Config changes (all time). Today's file grants `/version` and `/version/*`; `/version/*` should cover it, but verify |
| `/m/:gid/system/inputs` | `/m/*/system/inputs/*` | Sources (enabled check) |
| `/m/:gid/system/outputs` | `/m/*/system/outputs/*` | Destinations, Data Hoarder |
| `/m/:gid/p/:pack/system/inputs` | `/m/*/p/*/system/inputs/*` | Pack-scoped sources |
| `/m/:gid/p/:pack/system/outputs` | `/m/*/p/*/system/outputs/*` | Pack-scoped destinations |
| `/m/:gid/pipelines` | `/m/*/pipelines/*` | Pipelines, Guard (Sensitive Data Scanner) |
| `/m/:gid/routes` | `/m/*/routes/*` | Routes, Data Hoarder |
| `/m/:gid/lib/jobs` | `/m/*/lib/jobs/*` | Collectors |
| `/m/:gid/packs` | `/m/*/packs/*` | Packs installed and where they came from; also Search packs (`default_search`) |
| `/m/:gid/system/lookups` | `/m/*/system/lookups/*` | Lookup files (Stream and Search) |
| `/m/default_search/search/datasets` | `/m/*/search/datasets/*` | Your own Search datasets, Lakehouse-engine datasets, Detect fallback (`sec_ocsf_*`) |
| `/m/default_search/search/dashboards` | `/m/*/search/dashboards/*` | Dashboards, UI Nerd |
| `/m/default_search/search/saved` | `/m/*/search/saved/*` | Saved searches |
| `/m/default_search/search/notebooks` | `/m/*/search/notebooks/*` | Notebooks, Inspector |
| `/m/default_search/search/query` (GET) | — | Lake activity, searches by people, Detect, apps opened, AI use, Lakehouse searches |
| `/m/default_search/search/jobs` | `/m/*/search/jobs/*` | Polling search results |
| `/products/lake/lakes` | `/products/lake/lakes/*` | Your own Lake datasets, lakehouses |
| `/system/settings/insights` | — | Insights "in use" |
| `/ai/settings/disabled` | — | Stream AI on/off |
| `/system/metrics/query` (POST, read-only) | — | Top 5 fallback ("recently") when the Lake search fails |

## Drop (probe-only or removed from the story)

| Path(s) | Why |
|---|---|
| `/system/info` | Only the scaffold's `hello` endpoint used it. Keep it only if `hello` stays |
| `/system/metrics`, `/insights/metrics/query`, `/insights/inventory/*` | Probes only |
| `/version`, `/version/*` (replaced by the single `/version/count`), `/m/:gid/version*` | Only `/version/count` is used |
| `/m/:gid/system/status/*`, `/system/status/*` | Probes only; activity comes from Lake |
| `/system/users*`, `/products/stream/users`, `/system/teams*` | People data, not on Cloud, Teams removed |
| `/m/default_search/search/usage-groups`, `/m/default_search/system-insights/ttl` | Probes only |
| `/m/default_search/search/dataset-providers*` | Providers removed from the story. **Check first:** the built-in skip uses each dataset's `provider` id, so the list shouldn't be needed |
| `/m/default_search/search/local_search/engines`, `.../federated-search/engines` | Search engines removed; live engines are read from datasets (`engine`, not `engineDeleted`) |
| `/ai/settings/features`, `/ai/workflows*`, `/ai/guard/*`, `/ai/settings/guard/*`, `/ai/sessions/*` | Probes; Guard findings removed; sessions only show the app's own chats |
| `/workspaces/*`, `/cloudConfig` | Not reachable through the proxy; the workspace name comes from the URL |
| All un-prefixed duplicates: `/system/inputs`, `/pipelines`, `/routes`, `/lib/jobs`, `/packs*`, `/system/lookups*`, `/search/*`, `/p/*/...` | The app always calls the `/m/:gid/...` form |
| `/products/*/groups*` (except `/products/stream-ai/groups`), `/products/stream/groups*` | `/master/groups` covers the other groups |
| `/master/workers*` | The filtered summary covers counts |

Down from 107 entries to 40 (24 paths plus 16 item paths).
