<!-- @cribl/apps:managed:begin -->
@AGENTS.md

## Claude Code — Capra pages

You do not have Capra memorized. Before any UI/page work:
1. WebFetch <https://capra.cribl.io/llms.txt>
2. Follow the absolute Page Templates URL from that index (WebFetch it).
3. Follow the absolute URL for the chosen template page.

Do not implement a page from generic React/frontend patterns. If the template is unclear, ask.

If WebFetch is unavailable, fall back to `curl -fsSL <url>` via Bash for the same fetches.
<!-- @cribl/apps:managed:end -->

## Cribl Wrapped 2026: app context

Read these first: the design doc in `docs/superpowers/specs/` (the authority for the build), then `APP_DEFINITION.md` (probe results and how decisions were reached) and `docs/HANDOFF.md`. **Where they conflict, the design doc wins (owner, 2026-12-05).** **The owner approved the design on 2026-12-06.** Next step: write the implementation plan from it, then build. `src/prototype/` is a throwaway reference, not the base for the real app.

**Owner overrides of the defaults above:**
- **Capra is opted out for this app's visuals.** It is a dark-only, Cribl-branded scroll story; there is no theme switcher.
- Platform rules in `AGENTS.md` still apply: KV store only, fetch proxy, `policies.yml`, read-only.
- Logos must be the **official files** from `inspiration/brand` and `inspiration/svg`. Ian the goat is the design team's finished art in `inspiration/design-team-2026-12-16/`, built into `src/assets/ian/` by `node scripts/ian-art/build.mjs` (owner, 2026-12-16); owner-approved edits live in its `edits/` folder. All other `inspiration/` art is reference only.

**Learned in the live preview (2026-12-04):**
- **App id must be lowercase** (`cribl_2026_wrapped`). The platform lowercases ids, and a mixed-case `package.json` name makes every preview API call fail with "Unknown App".
- **Live preview** runs with `npm run dev` at `https://main-infallible-woger-fhvvwq3.cribl.cloud/apps/a/__local__`. The owner signs in.
- **Editing `config/policies.yml` reinstalls the preview app.** If the install fails validation, every call returns "Unknown App". Check the `POST /api/v1/apps` response for the reason.
- **Policies need both the collection and the item path.** For example, declare `/packs` plus `/m/*/packs/*`. Otherwise `/m/:gid/...` lists return 403, or 200 with an empty list.
- **`/apps` paths are rejected** in `policies.yml`, so the app cannot list installed apps. `/system/users` is not available on Cloud.
- **`/system/licenses/usage` works on Cloud.** It gives 365 daily in/out rows and is the only year-long volume source. `/system/metrics/query` keeps only about 1–2 days.
- `/version` returns the latest 100 commits. `/version?count=N` returns 403 through the proxy.
- **Probing from an agent:** use the ego-browser skill. Attach to the `localhost:5173` iframe target with `Target.attachToTarget` (`flatten: false`), send `Runtime.evaluate` through `Target.sendMessageToTarget`, and read replies from `page.events()`. Calls made this way go through the real app proxy and policies.
- **Long-lived per-source activity:** the `cribl_metrics` Lake dataset keeps about 30 days (its retention setting), compared with 2 days in Monitoring and System Insights. Query it with `GET /m/default_search/search/query?query=…&earliest=-30d`, then poll `/m/default_search/search/jobs/{id}/results`, which returns NDJSON (a header line, then rows). Fields: `metric`, `value`, `input`, `output`, `worker_group`.
- **Search job list:** `GET /m/default_search/search/jobs` returns 400 unless `offset` is sent whenever `limit` is. The list keeps only hours of history. For a 30-day count, query Lake `cribl_logs` for `channel=="SearchAuditLogger"` and `message=="search finished"`, and exclude rows with an app `stats.appId` (including this app's own searches).
