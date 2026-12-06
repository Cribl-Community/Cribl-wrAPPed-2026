# Cribl Wrapped 2026

Your workspace's year in Cribl, told as a short scroll story with a shareable recap image.

## Summary

Cribl Wrapped 2026 is a Cribl app that looks back on your workspace's year. It shows how much data you moved and reduced, what you built, which Cribl products you used and what is left to explore, then sums it up in a recap card you can download or copy.

Everything is read-only. The app needs no configuration: install it, share it with your admins and open it.

## What This App Does

* Primary purpose: a year-in-review story of your Cribl workspace, one slide at a time.
* Key capabilities:
  * Year totals for data in and data out, and how much you reduced, from your license usage.
  * What you built: sources, destinations, pipelines, routes, packs, lookups, datasets, dashboards and saved searches.
  * Recent activity, such as your busiest sources and how much you searched, over about the last 30 days.
  * Fun callouts and an archetype for your workspace, starring Ian the goat.
  * Suggestions for Cribl features you have not tried yet, with links to the docs.
  * A square recap image to download, copy or open, for sharing.
* Intended users:
  * Admins and platform owners. Everyone the app is shared with sees the same workspace-wide story.
* Works with:
  * Cribl.Cloud, with Stream, Edge, Search and Lake.

## When To Use This App

* At the end of the year, to celebrate what your team built and moved.
* To share a summary of your Cribl year with your team or leadership.
* To find Cribl features you have not tried yet.

## Before You Install

* Required Cribl product or deployment type: Cribl.Cloud. Activity stats use Cribl Search and the `cribl_metrics` and `cribl_logs` Lake datasets.
* Required permissions or roles: an admin installs the app and shares it. The app reads only the paths it declares (see Permissions).
* Required external systems or APIs: none.
* Required configuration values: none.
* Known limits or prerequisites: the app is designed for desktop browsers and a dark look. Activity stats cover about the last 30 days (see Known Limitations).

### Search Cost

The app runs a few Cribl Search queries on your Lake datasets, which use your Search compute:

* About 1–2 minutes of Search compute on the first visit.
* After that, usually once a day, and only when someone opens the app. Nothing runs on a timer.
* If the workspace has too little data for a story (the "not enough data yet" screen), nothing is saved, so every visit runs the searches again.
* If two people open the app at the same moment, each visit can trigger one refresh.

Results are saved in the app's own storage, so most visits open instantly without searching.

## Installation

Use Marketplace installation as the default path whenever the app is available there. This gives users the easiest install path and makes future upgrades simpler.

### Install From Marketplace or URL
1. Go to Apps in your Cribl environment.
2. Choose the Marketplace or import from URL option.
3. If the app is available in the Cribl Marketplace, install it directly from there.
4. If the app is distributed as a Marketplace-hosted URL, use the URL to import it.
5. Review the app details and complete installation.

### If The App Is Not Yet In The Cribl Marketplace
1. Go to the app's GitHub repository.
2. Open the Releases section.
3. Download the `.tgz` app package for the version you want.
4. In Cribl, go to Apps and choose import from file.
5. Upload the downloaded `.tgz` file.
6. Review the app details and complete installation.

## Configuration

No configuration is needed. The app has no settings.

## How To Use

### Typical Workflow
1. Open the app from the Apps page.
2. The first visit takes a minute or two while the app adds up your year. A progress screen shows what it is reading.
3. Scroll, or use the arrow keys, Page Up and Page Down, to move one slide at a time. The controls on screen also move between slides and pause motion.
4. On the last slide, choose Share to download, copy or open your recap image.

### First-Run Checklist
* Open the app once and wait for the first load to finish. Later visits open instantly.
* Check that the story shows your workspace's numbers.
* Try the Share options on the recap slide.

## Permissions

The app is read-only. It never creates, changes or deletes Cribl configuration. It reads only the Cribl API paths declared in its `policies.yml`, and it does not rely on the signed-in user's own role.

If a read is denied or fails, the app hides that stat instead of showing zero, and the rest of the story still works. If too little data can be read, the app shows a short "not enough data yet" screen.

### Cribl API Endpoints Used

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/system/licenses/usage` | Daily data in and out for the year totals |
| GET | `/api/v1/master/groups`, `/api/v1/products/stream-ai/groups` | Lists Worker and Edge groups |
| GET | `/api/v1/master/summary/workers` | Counts Workers and Edge Nodes |
| GET | `/api/v1/version/count` | Counts configuration commits |
| GET | `/api/v1/m/:gid/system/inputs`, `/api/v1/m/:gid/system/outputs` | Counts sources and destinations, including those in packs |
| GET | `/api/v1/m/:gid/p/:pack/system/inputs`, `/api/v1/m/:gid/p/:pack/system/outputs` | Reads sources and destinations inside packs |
| GET | `/api/v1/m/:gid/pipelines`, `/api/v1/m/:gid/routes` | Counts pipelines and routes |
| GET | `/api/v1/m/:gid/lib/jobs` | Counts collector jobs |
| GET | `/api/v1/m/:gid/packs` | Counts packs |
| GET | `/api/v1/m/:gid/system/lookups` | Counts lookups |
| GET | `/api/v1/m/default_search/search/datasets`, `dashboards`, `saved`, `notebooks` | Counts Search content |
| GET | `/api/v1/m/default_search/search/local_search/engines` | Checks Lakehouse use |
| GET | `/api/v1/m/default_search/search/query`, `/api/v1/m/default_search/search/jobs/*` | Runs and reads the activity searches on `cribl_metrics` and `cribl_logs` |
| GET | `/api/v1/products/lake/lakes/*` | Reads Lake dataset retention, to label activity windows |
| GET | `/api/v1/system/settings/insights` | Checks whether Insights is turned on |
| GET | `/api/v1/ai/settings/disabled` | Checks whether Cribl AI is turned on |
| POST | `/api/v1/system/metrics/query` | Reads recent metrics. Read-only: the body is a query, nothing is written |

In `policies.yml`, each group path is declared in several forms: the unprefixed path (for example `/system/inputs`, `/pipelines`, `/packs`, `/p/*/system/inputs`), the `/m/:gid/...` collection and the `/m/*/.../*` items. In live checks on Cribl Cloud, a group-scoped read returned 403 unless its unprefixed form was also declared, and a collection returned an empty list unless its item paths were declared. All of them are read-only (`GET`).

Search jobs are read-only, but the grant on the search endpoints cannot be limited to this app's own queries. Share the app only with people who may run Searches.

## External API Access

### Default Configuration
* `config/policies.yml`: the read-only Cribl API paths listed above.
* `config/proxies.yml`: empty. The app calls no external services.

### External Endpoints
The app makes no external calls. Links to Cribl documentation open in your browser.

## Data And Storage

* The app saves one snapshot of your year's stats in its own KV store (`stats/v2`), plus a short-lived marker (`stats/refreshing`) so that only one refresh runs at a time.
* The snapshot is shared by everyone who opens the app. It holds numbers and configuration ids (source, destination, Lake dataset and app names, and AI assistant and AI source names): no workspace or org name, people, emails or query text.
* The snapshot refreshes at most about once a day, when someone opens the app. After December 31, 2026 it stops refreshing and keeps your 2026 story.
* The app uses no browser storage.
* The recap image is made in your browser. It contains no workspace, org or person names. The workspace name appears only on screen, on the first slide.

## Support

### Internal Only
This app is a Cribl-built celebration app. Report issues to the app maintainer.

## Known Limitations

* Year totals for data in and out come from license usage. Most other activity stats cover about the last 30 days, which is how long the `cribl_metrics` and `cribl_logs` Lake datasets keep data by default. Changes made earlier in the year cannot be counted, and each slide labels its window.
* Numbers are as fresh as the last refresh. If nobody opens the app for a while, the story shows an "Updated N days ago" note until the next visit's refresh lands.
* The first visit takes a minute or two.
* Designed for desktop browsers. Phones and touch devices are not supported.
* Dark look only.
* Some activity stats read Cribl's own log messages, which can change between Cribl releases.
* In some browsers, Download can be blocked inside Cribl. Copy image and Open image still work, and after Download the app reminds you of these two options.

## Troubleshooting

### The App Opens But Some Features Do Not Work
Possible causes:
* A read was denied or failed. The app hides that stat rather than showing a wrong number.
* Your Lake datasets keep less than 30 days of data, so some activity stats are hidden or cover a shorter window.

### The App Shows "Not Enough Data Yet"
The app could read too little to tell a story. This is common in a brand-new workspace. Try again after the workspace has some activity.

### The First Load Takes A Long Time
The first visit searches your Lake datasets and can take a minute or two. Later visits use the saved snapshot and open instantly.

## Development

```bash
npm install
npm run dev
npm run check
npm run package
```

* `npm run dev` runs the live preview inside Cribl.
* `npm run check` runs the linter, the type check and the tests.
* `npm run package` builds the `.tgz` app package and bumps the version.
* The app is frontend only. Source lives in `src/`; `src/story/` holds the slides and `src/data/` the reads.

## Project Layout

```text
src/
  App.tsx        app entry: loading, story, not-enough screen
  art/           Ian the goat and product marks
  bg/            the animated background
  cache/         the KV snapshot and refresh
  data/          Cribl API and Search reads
  rules/         callouts, archetypes and suggestions
  share/         the recap image and Share menu
  story/         the scroll story and its slides
config/
  policies.yml   Cribl API access grants
  proxies.yml    external domain declarations (none)
README.md
```

## Versioning And Releases

* Versions follow semantic versioning. `npm run package` bumps the version.
* Install tagged releases for reproducible installs.

## Contributing

Open an issue with the app maintainer to suggest changes.

## License

The license is to be confirmed.

## App Metadata

| Field | Value |
|---|---|
| App Name | Cribl Wrapped 2026 |
| App ID | cribl_2026_wrapped |
| Version | 1.0.4 |
| Author | Cribl |
| Support Model | internal-only |
| Support Label | Internal Only |
| Support Contact | App maintainer |
| License | To be confirmed |
| Product Tags | stream, edge, search, lake |
| Category | Insights |
| Audience | admin, platform-owner |
| Availability | preview |
| Requires External Access | no |
| Repository | |
| Documentation | |
| README Schema Version | 1.0 |
