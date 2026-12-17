# Cribl Wrapped 2026

Your data had a big year. It's time it got a party.

Meet **Ian the goat**, your tour guide through a year in Cribl. He has crunched your numbers, read your configs and possibly eaten a few of your log files. Now he wants to show you around: how much data you moved, how much you squished, what you built, and which Cribl products you've been hanging out with. A few slides are just Ian, in costume, cheering you on.

At the end, you find out what kind of Cribl creature you are. Then you get a shiny recap card to download, copy and post wherever proud data people post things.

## Summary

* **A scroll story, one slide at a time.** Big numbers, bright colors and a goat with a lot of costumes.
* **Your year in data:** data in, data out, and how much you reduced it, all from your license usage.
* **What you built:** sources, destinations, pipelines, routes, packs, lookups, datasets, dashboards and saved searches.
* **What you've been up to lately:** your busiest sources, your searches and your AI assistant chats, over about the last 30 days.
* **Callouts and an archetype:** fun awards for how you use Cribl, and a drumroll reveal of which archetype you are.
* **Things to try next:** Cribl features you haven't met yet, with links to the docs.
* **A recap card to share:** a square image to download, copy or open.

It's read-only, it needs no setup, and Ian promises not to touch anything.

## Before You Install

* **Cribl.Cloud only.** Activity stats use Cribl Search and the `cribl_metrics` and `cribl_logs` Lake datasets.
* **An admin installs it and shares it.** Everyone it's shared with sees the same workspace-wide story.
* **Best on a desktop browser.** It's dark-themed only, and phones aren't supported.

### Search Cost

The app runs a few Cribl Search queries, which use your Search compute:

* About 1–2 minutes of Search compute on the first visit.
* After that, at most about once a day, and only when someone opens the app. Nothing runs on a timer.
* If there isn't enough data for a story yet, nothing is saved, so each visit searches again.

## Installation

1. In Cribl, go to **Apps**.
2. Install it from the Marketplace if it's there. If not, download the `.tgz` file from this repository's **Releases** page, then choose **import from file** and upload it.
3. Share the app with your admins, and open it. The first visit takes a minute or two while Ian does the math.

## Permissions

The app is read-only. It never creates, changes or deletes Cribl configuration, and it calls no services outside Cribl. It reads only the Cribl API paths declared in `config/policies.yml`, not the signed-in user's own role.

If a read fails or is denied, that stat is hidden instead of showing a wrong number, and the rest of the story still works.

| Reads | For |
|---|---|
| `/system/licenses/usage` | Data in and out for the year |
| `/master/groups`, `/master/summary/workers`, `/products/stream-ai/groups` | Worker and Edge groups, Workers and Edge Nodes |
| `/version/count` | Configuration commits |
| Sources, destinations, pipelines, routes, collector jobs, packs and lookups in each group | What you built |
| Search datasets, dashboards, saved searches, notebooks and engines | What you built in Search |
| `/m/default_search/search/query` and `/search/jobs/*` | The activity searches on `cribl_metrics` and `cribl_logs` |
| `/products/lake/lakes/*` | Lake retention, to label each slide's time window |
| `/system/settings/insights`, `/ai/settings/disabled`, `/system/metrics/query` | Whether Insights and Cribl AI are on, and recent metrics |

Every grant is `GET` except `/system/metrics/query`, which is a `POST` that only sends a query. The grant on the search endpoints can't be limited to this app's own searches, so share the app only with people who may run Cribl Search.

## Data And Storage

* The app saves one snapshot of your year's stats in its own KV store (`stats/v2`), plus a marker (`stats/refreshing`) so only one refresh runs at a time. It uses no browser storage.
* Everyone who opens the app shares that snapshot. It holds numbers and configuration names (sources, destinations, Lake datasets, apps, and AI assistants and sources). It holds no workspace or org name, no people or emails, and no query text.
* The snapshot refreshes at most about once a day, when someone opens the app. After December 31, 2026, it stops refreshing and keeps your 2026 story.
* The recap card is made in your browser. It contains no workspace, org or person names. The workspace name appears only on screen, on the first slide.

## Known Limitations

* Data in and out covers the whole year. Most other activity covers about the last 30 days, which is how long the `cribl_metrics` and `cribl_logs` Lake datasets keep data by default. Each slide labels its time window.
* The numbers are as fresh as the last refresh. If nobody opens the app for a while, the story shows an "Updated N days ago" note until the next visit refreshes it.
* Some activity stats read Cribl's own log messages, which can change between Cribl releases.
* Some browsers block Download inside Cribl. Copy image and Open image still work.

## Troubleshooting

* **A stat is missing.** A read was denied or failed, or your Lake datasets keep less than 30 days of data. The app hides what it can't count rather than guess.
* **"Not enough data yet."** Common in a brand-new workspace. Come back after it has done some work.
* **The first load is slow.** The first visit searches your Lake datasets and can take a minute or two. Later visits open instantly.

## Development

```bash
npm install
npm run dev       # live preview inside Cribl
npm run check     # lint, type check and tests
npm run package   # build the .tgz and bump the version
```

## License

Apache License 2.0. See [LICENSE](LICENSE).
