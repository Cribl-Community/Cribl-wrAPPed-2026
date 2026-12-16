# Cribl Wrapped 2026: Design

Status: **DRAFT for owner approval.** Cleaned up 2026-12-05, then revised the same day after two independent reviews (an Opus agent and an external agent).

**This doc is the authority for the build (owner, 2026-12-05).** Where it conflicts with [`APP_DEFINITION.md`](../../../APP_DEFINITION.md) or `APP_BRIEF.md`, this doc wins. `APP_DEFINITION.md` remains the record of probes, raw results and how each decision was reached.

Nothing in the final product is built yet. A throwaway prototype in `src/prototype/` was used to test the look, the data rules and the feel with the owner; it is reference, not the starting code. The project is not a git repo.

App id: `cribl_2026_wrapped` (display name "Cribl Wrapped 2026"). It must stay lowercase: the platform lowercases app ids, and a mixed-case `package.json` name made every live-preview API call fail with "Unknown App".

## Intent and why

A Spotify-Wrapped-style story for Cribl.Cloud admins about how their workspace used Cribl this year. Three purposes, in this order:

1. A delight moment customers want to open.
2. A brag moment: admins share the final recap as an image.
3. A gentle nudge: a "still to explore" slide that points at newer Cribl products the workspace hasn't tried.

Audience: Cribl.Cloud admins only. Everyone who opens the app sees the same workspace-wide story; there is no per-user filtering. "Admin only" is enforced by who the admin shares the app with, not by checks inside the app. The app runs as a Cribl app (cloud only) in a sandboxed iframe and can only see the workspace it runs in.

## Goals

- A vertical, paged scroll story of about 10–16 full-screen slides that build as each slide arrives: mask reveals, odometer and scramble numbers, animated SVG, a drifting grainy shader background.
- Bold, dark and polished, in the spirit of Spotify Wrapped, in Cribl's colors and fonts.
- Playful callouts, each its own large page with Ian the goat in a costume, driven by a rule list.
- An inviting "still to explore" slide.
- One shareable image: the closing recap.
- Point-in-time stats are fine, because usage changes quickly. The only year-long series is ingest and delivery from billing data; most other activity covers about 30 days.
- **The story is pinned to 2026 (owner, 2026-12-05):** Jan 1 – Dec 31, 2026, UTC. After Dec 31 the daily job stops refreshing and the final 2026 snapshot stays as it is.

## Non-goals

- No light theme and no theme switcher.
- No peer comparisons or "top X%" lines against other customers, ever.
- No stats across multiple workspaces, and no on-prem support.
- No social-network integrations or share links.
- No writes to Cribl configuration; the app only reads.
- No admin settings page and no per-user settings.
- No Capra components or page templates for the visuals (owner opt-out).

## Anti-goals (a failure even if it technically works)

- Importing art from `inspiration/`, except the official logos, the two owner-approved marks and the design team's Ian art (turned into `src/assets/ian/` by `scripts/ian-art/build.mjs`), all listed in the Art plan.
- A redrawn Cribl or product logo instead of the official file.
- A gray or white rectangle behind Ian or any share image.
- The org name, workspace name, or any person's name or email on a share image. There is no toggle.
- Red or warning styling on the "still to explore" slide or on nudges (the brand reserves red for negatives).
- Fabricated or placeholder numbers shown to a real customer. If a stat can't be read, hide it.
- Treating a failed read (403, error, timeout) as "zero" or "not used".

## Constraints

- Platform rules in `AGENTS.md` apply: persist only to the app KV store (no localStorage, cookies or IndexedDB); call Cribl through `fetch(CRIBL_API_URL + ...)`; declare every Cribl API path, frontend or backend, in `config/policies.yml` (`policiesOnly`); never overwrite or delete automatically.
- Read-only toward Cribl: GET calls, plus the read-only `POST /system/metrics/query` and Search queries (`/m/default_search/search/query`). Never PUT, PATCH or DELETE on Cribl config.
- The only write is the app's own stats cache in KV (see Architecture: written by the page in the build plan, or by a scheduled backend job if the platform team confirms backend dataset access). **Overwrite rule:** `AGENTS.md` requires confirmation before automatically overwriting existing data. This design reads that rule as protecting customer configuration and data, not an app's own derived cache, which holds no user input and is rebuilt from Cribl every day. Confirm this reading with the platform owner; the fallback is dated snapshot keys (for example `stats/2026-12-05`) with only the last 7 kept.
- Sandboxed iframe without `allow-same-origin`. All libraries are npm dependencies bundled by Vite; fonts are bundled so share images can use them.
- The platform asks apps to follow the shell theme. This app is dark only by the owner's decision; confirm the exception with whoever owns platform guidelines.
- Brand colors in `inspiration/brand/colors.md`, fonts in `inspiration/brand/fonts.md`.
- Respect `prefers-reduced-motion` with a static version of the story.
- No GSAP (owner, 2026-12-06): motion is CSS only, so there is no third-party motion license to confirm.
- No `fetch()` calls outside Cribl, so `config/proxies.yml` stays empty. "Docs" links are plain navigation in a new tab.

## Approaches chosen

- **Structure:** a vertical, paged scroll story (owner's choice) rather than a tap-through player.
- **Background:** one full-screen OGL (WebGL) shader with colors shifting per slide. The spike confirmed WebGL2 works in the iframe. A CSS blob with `feTurbulence` grain is the fallback when WebGL isn't available.
- **Share image:** a separate square 1080×1080 card for the closing recap, composed on a 2D canvas with bundled fonts and a still frame of the shader, not a DOM screenshot. The owner found the tall format doesn't suit the design.
- **Share delivery:** `<a download>` is blocked in the live-preview iframe, while copy and open-in-new-tab work, so the control offers **Download**, **Copy image** and **Open image**. The owner confirmed keeping all three.
- **Art:** new flat SVG drawn in code, with a thick dark-teal outline and separate parts so they can animate and swap. A design-team-drawn set is the upgrade path.
- **Callouts:** a rule list, so adding a callout is a data change, not new UI.

## Experience

### Slides, in order

| # | Slide | Content | Shareable |
|---|---|---|---|
| 1 | Cover | "Your 2026 in the *main* workspace" with a huge multi-color year and Ian. The workspace name shows on screen only | No |
| 2 | Ingested | Calendar-year total, one extra-large number, plus the busiest day; a quiet background graph of the running total (see `docs/MOTION_BRIEF.md`) | No |
| 3 | Reduced | Percent reduced (extra-large) and data saved; a quiet background graph of data in vs out, with the saved band between them | No |
| 4 | Top 5 busiest | Sources and destinations by bytes, labeled with the window used. Placed after Reduced, with slightly larger list text and faint background bars of the real top-5 volumes, in kumquat so it differs from the cyan Hoofprint slide that follows (owner, 2026-12-05) | No |
| 5 | Your hoofprint | Stream worker groups, Edge fleets, Stream workers, Edge nodes (connected now), as four extra-large numbers across the full width; Ian's hoofprints walk across behind them | No |
| 6 | What you built | Each stat is a name with a smaller sub-label (owner, 2026-12-05): Sources (ingesting within 30 days), Destinations (receiving within 30 days), Pipelines, Routes, Collectors, Packs (from Dispensary / Uploaded / Built / Preinstalled), Lookup files, Commits (all time). Was: active sources and destinations (30 days), pipelines, routes, collectors, packs installed with where they came from, lookup files, config changes (all time); slowly turning gears behind them | No |
| 7 | Search & Lake | In this order (owner, 2026-12-05), each with a short sub-label: searches run (by people, 30 days), Lakehouse engines, dashboards, **alerts** (saved searches with notification targets set up and not turned off), notebooks, saved searches (not Cribl's library examples), Search datasets, Lake datasets (both not counting built-ins). A magnifying glass glides over faint log lines behind them | No |
| 8 | AI assistant | Its own slide (owner, 2026-12-05): AI conversations (extra-large), "…and the assistant did 945K tokens of work for you", then Requests and Assistants used (named in the sub-label), last 30 days. A friendly outline robot waves and "types" in a chat bubble behind them | No |
| 9 | Products in use | The **official logos** (owner, 2026-12-05) for Stream, Edge, Search, Lake (including Lakehouse), Insights, Stream AI, Guard, Detect: all 8 always show, used products first and bright, the rest dim and gray. A product whose read failed is dimmed too (owner, 2026-12-08); it never counts as used, and its screen-reader label says "not confirmed", never "not in use". "N of 8 Cribl products are working for you" | No |
| – | Callouts | One large page per callout earned (see Callouts) | No |
| – | Still to explore | Up to 7 products not used yet, each with a **Docs link only** for now (owner, 2026-12-05; Learn more links kept in the table below for later). An outline rocket lifts off behind the list | No |
| – | Drumroll | "Who were you this year?" with a mystery silhouette of Ian in the user's archetype costume; no name, no color (see Archetype reveal and closing recap) | No |
| – | Closing recap | **The reveal:** archetype and level, the trail with the next stop, up to 3 bright spots and the callout badges (see Archetype reveal and closing recap) | **Yes, the only one** |

A slide or stat with no readable data is hidden. If fewer than 3 **stat slides** (slides 2–9 above) have data, a friendly "not enough data yet" screen replaces the story.

- **Reduced** (and a Reduced bright spot) is hidden when the percent is 0 or below, for example when data fans out to several destinations, or when nothing was ingested. It never brags "0% reduced".
- **The AI assistant slide** is hidden when there were no AI conversations.
- **Recap badges show callout names only**, never the evidence behind them (for example never `in_syslog_tls → S3Test`). If every read fails, that screen adds a calm, no-blame note pointing to the app's **Permissions** settings tab.

### Callouts

Each callout earned gets its own fun, large page: the name in huge gradient letters next to Ian in that callout's costume. Ian springs in with a squash-and-stretch landing and a burst of sparkles, keeps bouncing with a little sway, makes a bigger move every few seconds (a hop with a wiggle, or his own: a dash, a lunge, a pose, a beat) while a few sparkles drift around him; Ian is the design team's art, so the whole image moves and the parts don't (owner, 2026-12-16; see Art plan). All motion stops under reduced motion. Previously (2026-12-05): Ian bobs, waves his prop and blinks. Each callout also becomes a badge on the closing recap. Callouts and archetypes are separate (owner, 2026-12-05): callouts are the fun pages, and the archetype is a ranked journey level, shown on its own reveal slide and on the recap.

Names and thresholds are final (owner, 2026-12-05). Exact rules are in `APP_DEFINITION.md`.

| Callout | Earned when | Window | Ian's costume |
|---|---|---|---|
| Pack Rat | 10+ packs installed | Now | A huge hiking backpack stuffed with gear (bedroll, first-aid kit, water bottle) |
| Inquisitor | 30+ searches run by people (not apps) | 30d | Standing with a hand on his chin, big "?" marks around him |
| UI Nerd | 6+ dashboards | Now | Round glasses and a bow tie, at a laptop (Cribl sticker) with little app windows |
| Inspector | 5+ notebooks | Now | Trench coat and hat, a satchel, taking notes in a notebook |
| Lord of the Edge | 11+ Edge nodes connected | Now | Powdered wig, ermine-trimmed robe and a gold scepter |
| Bleating Edge | Detect on, or Stream AI in use | Now | Leaping mid-bleat, "BAAAA" lettering and a ground shadow |
| Speedy Searcher | A person searched a dataset on a live Lakehouse engine | 30d | Racing goggles and an orange jersey, sprinting with speed streaks |
| Data Conductor | 4+ destinations with data, still enabled, not devnull | 30d | Tailcoat and red bow tie, baton raised at a music stand |
| Data Hoarder | A source sent straight (no pipeline or passthru) to a storage destination | Now | Utility vest and goggles, surrounded by stacks of storage drives |
| AI Agent | An AI source (`anthropic_compliance`, `anthropic_enterprise_analytics`, `openai`, `openai_compliance_logs`, `bedrock_s3`) with data, or the `ai-observability` or `ai-infrastructure` app opened | 30d | Trench coat and sunglasses |
| App Enthusiast | 3+ apps opened, not counting this app or dev builds | 30d | Sunglasses, hoodie and backpack, holding up a phone full of app tiles |
| Bot Buddy | 5+ AI assistant conversations | 30d | Sunglasses and headphones, with a little hovering robot waving beside him |

**Nudges (owner, 2026-12-05: keep a few).** A nudge is a friendly, inviting note on the relevant stat slide when a callout's count is **0** (a successful read showing none), for example "No packs yet? Browse the Packs Dispensary" on What you built. Nudges are small notes, not full callout pages, and never appear on the recap. They use Kumquat, never red. A failed read never triggers one. If a nudge would repeat a "still to explore" item, only the explore item shows. **Agreed list (owner, 2026-12-05):**

| Nudge | Shown when | Where | Link |
|---|---|---|---|
| Pack Rat | 0 packs installed | What you built | marketplace.cribl.io (packs.cribl.io now redirects there; confirm the Packs page) |
| Bot Buddy | AI is on and 0 AI conversations | Products | the AI assistant (docs.cribl.io/stream-ai/) |
| Data Hoarder | No source goes straight to storage | What you built | docs.cribl.io/lake/ |
| UI Nerd | 0 dashboards (and Search is otherwise in use) | Search & Lake | docs.cribl.io/search/ |

### Archetype reveal and closing recap (owner, 2026-12-05)

**Why:** the closing recap is the one thing people share, so it has to feel special. It should show where they really shine and where they are on their Cribl journey. It should celebrate when they're killing it and invite them to grow, **never make them feel bad**. This replaces the old recap (Ingested and Reduced tiles plus badges). It also revisits the 2026-12-04 "no archetype" decision: callout pages stay exactly as they are, and the archetype is something new, shown on a reveal slide and on the recap.

#### The ladder

People usually adopt Cribl in this order, so the archetypes are rungs on one ranked ladder (owner):

| Rung | Archetype | Product step | Stats this rung adds to the level |
|---|---|---|---|
| 1 | Pipeline Pro | Stream | Data ingested (year), active destinations (30 days), pipelines, packs, percent reduced (year) |
| 2 | Edge Ranger | Edge | Edge nodes connected, Edge fleets, data ingested (year) |
| 3 | Data Sleuth | Search | Searches run by people (30 days), dashboards, alerts |
| 4 | Token Tamer | AI and apps | AI assistant conversations (30 days), AI data sources with data (30 days), apps opened (30 days) |
| 5 | Telemetry Titan | Detect and notebooks | Notebooks, searches run by people (30 days) |

Names are working names; the owner may still rename them. "Edge Ranger" is the author's rename, because "Lord of the Edge" is already a callout and showing it twice with two meanings would confuse people.

**Archetype = the highest rung reached.** Skipping a rung is normal (owner): many of the strongest customers never use Edge but have massive Stream and Search, so they're Data Sleuths. Someone with Stream and Edge but no real Search is an Edge Ranger, which ranks above Pipeline Pro.

**Reaching a rung** means clearing its entry bar, so a toggle or a single test search doesn't promote anyone:

| Rung | Entry bar (placeholder) |
|---|---|
| Pipeline Pro | Everyone starts here; it's the floor, even with no data |
| Edge Ranger | 1+ Edge node connected |
| Data Sleuth | 10+ searches by people in 30 days, **or** 1+ dashboard |
| Token Tamer | 1+ AI assistant conversation, **or** 1+ AI data source with data, **or** 1+ app opened (not this app) |
| Telemetry Titan | Detect on, **and** (1+ notebook **or** 10+ searches by people in 30 days) |

#### The level (approach 1A: average of steps)

- **The level covers every rung they've reached (owner, 2026-12-05),** not just the archetype's own rung. The archetype says how far up the ladder they are; the level says how far they've taken the whole journey. So moving up a rung can never lower the level: a customer with huge Stream and Search who opens one app becomes a Token Tamer without dropping to Level 1.
- Each stat earns a step of 0–5: the highest placeholder bar it clears (0 when it clears none).
- For each rung reached, take its steps; when that rung has 4 or more stats, drop its weakest step first, so one gap (for example no packs) doesn't drag it down.
- The level is the rounded average of all the remaining steps from every rung reached, with a floor of 1. A stat shared by two rungs (data ingested; searches run) counts once.
- **Never lower on moving up (found while building, 2026-12-05):** a plain average *can* drop when a new rung arrives with weak stats (one app opened adds a step of 1). So rungs are added in ladder order and the level is the **best** rounded average seen along the way. Reaching a higher rung can only keep or raise it.
- Skipped rungs don't count, so not using Edge never lowers anyone's level.
- **A stat whose read failed is left out**, never counted as 0. If every stat on the rungs reached failed, the level is not shown (the archetype still is).
- **Floor:** any stat above 0 gives at least Level 1. There is no level only when every value read is 0 (the author's call).

**Placeholder bars** (made up, owner, 2026-12-05; tune during the build and before release):

| Stat | Step 1 | Step 2 | Step 3 | Step 4 | Step 5 |
|---|---|---|---|---|---|
| Data ingested (year) | 100 GB | 1 TB | 10 TB | 100 TB | 1 PB |
| Active destinations (30d) | 1 | 2 | 4 | 8 | 16 |
| Pipelines | 1 | 5 | 15 | 40 | 100 |
| Packs | 1 | 3 | 6 | 10 | 20 |
| Percent reduced (year) | 5% | 15% | 30% | 50% | 70% |
| Edge nodes connected | 1 | 10 | 50 | 250 | 1,000 |
| Edge fleets | 1 | 2 | 4 | 8 | 16 |
| Searches run by people (30d) | 10 | 50 | 200 | 1,000 | 5,000 |
| Dashboards | 1 | 3 | 6 | 12 | 25 |
| Alerts | 1 | 3 | 6 | 12 | 25 |
| AI conversations (30d) | 1 | 5 | 20 | 60 | 200 |
| AI data sources with data (30d) | 1 | 2 | 3 | 4 | 5 |
| Apps opened (30d, not this app) | 1 | 2 | 3 | 5 | 8 |
| Notebooks | 1 | 3 | 6 | 12 | 25 |

#### Bright spots (owner: fixed bars, their top numbers as fallback)

- **Candidates:** every stat in the bar table above.
- **A bright spot** is a stat at step 3 or higher. They're ranked by how far past the step-3 bar they are (value ÷ step-3 bar), highest first, and the card shows up to 3.
- **Fallback:** if fewer than 3 stats reach step 3, the rest are filled with their strongest other stats, ranked by value ÷ step-1 bar. A stat at 0 or with a failed read never shows. Reduced never shows at 0% or below.
- Each bright spot shows the number, a short label and its window when it isn't the year (for example "48 searches · 30 days").

**Unknown and partial reads (the author's call).** The archetype is the highest rung that can be **confirmed**. An entry bar fed by a failed read, or by a window shorter than 7 days or an incomplete result (the same coverage rule as Still to explore), can't promote anyone. Bright spots and steps use the real window when it's shorter, and the label says so (for example "· 12 days"). Detect "unknown" never counts as on.

#### Room to grow

- **Next stop** = the next rung above their archetype (an Edge Ranger is invited to Search, a Data Sleuth to AI). A Telemetry Titan sees "You've walked the whole trail" instead.
- It's phrased as an invitation ("Next stop: Token Tamer"), never as a miss.
- A Pipeline Pro's next stop is Edge Ranger, following the ladder.
- **Next stop is hidden** when the rung above can't be ruled out (its entry-bar reads failed or had too little coverage), so a heavy Search user whose search read failed is never invited to Search (the author's call).

#### The trail

The ladder is drawn as a trail of stops. It shows **only the rungs they reached, plus the next stop** glowing faintly. A skipped rung never appears, so nobody sees a gap. The Stream stop lights only when Stream is in use, so a Search-only customer's trail starts at Search (the author's call):

```
Edge Ranger:   ● Stream ── ● Edge ── ○ Search
Data Sleuth:   ● Stream ── ● Search ── ○ AI            (Edge never shown)
Both:          ● Stream ── ● Edge ── ● Search ── ○ AI
```

#### The drumroll and the reveal (owner, 2026-12-05)

The owner wants the build-up and the reveal split: the slide before the recap is the **drumroll**, and the **recap is the reveal**. (A first version revealed the archetype on its own slide; the owner found it repeated the recap.)

**Drumroll slide** (right after Still to explore):
- "One more thing…", then "Who were you this year?" with the letter reveal, then "We added it all up. Your Cribl type is ready." and "Drumroll, please…" with bouncing dots.
- A **silhouette of Ian in the user's own archetype costume (owner, 2026-12-16)**, glowing at the edges and trembling like a drumroll, with "?" marks floating around him. There are five drumroll silhouettes, one per archetype, and the slide shows the one the recap is about to reveal, so the silhouette's shape matches the Ian who springs in on the recap.
  - **Why:** the design team's new archetype art (`inspiration/design-team-2026-12-16/`) gives each archetype a very different outline (hard hat and vest, cape and fountain, and so on). A plain-Ian silhouette no longer lines up with the Ian revealed on the recap.
  - **Trade-off, accepted by the owner:** the shape is a hint. Someone who has seen other people's recaps may guess the archetype from the outline. The owner prefers a silhouette that matches the reveal.
  - **How it's made (the author's call):** the silhouette is generated from the same archetype image the recap shows: its transparent shape is filled with the fixed violet (for example a CSS mask), not drawn as separate art. A new or replaced archetype image then gets a matching silhouette for free. The costume's colors and details never show.
  - Previously (2026-12-05): a silhouette of plain Ian, so the outfit couldn't spoil it.
- It still gives away no name and no color: no archetype name and a **fixed violet palette** (the archetype's own color would hint at it). The outline is the only hint.
- Reduced motion: still silhouette and still "?" marks. Not shareable.

**The recap is the reveal:** "You were a…" leads in, the archetype name builds letter by letter while Ian springs in wearing the costume, "Level N" pops in last (about 1.1 s), then the one-line description for the archetype, the trail, bright spots and badges.

#### Ian's archetype costumes (approach 2A: five new costumes)

| Archetype | Costume (as delivered by the design team, 2026-12-16) |
|---|---|
| Pipeline Pro | Hard hat and hi-vis vest with a tool belt |
| Edge Ranger | Ranger hat and uniform, a camping backpack and rope, with binary digits floating behind him |
| Data Sleuth | Deerstalker cap and a checked cape, a magnifying glass at his hooves |
| Token Tamer | Top hat, gold sunglasses and a red ringmaster coat with epaulettes, glowing rings around him |
| Telemetry Titan | A flowing cape, standing on a fountain |

They are the design team's finished images, used as delivered, like the callout costumes (owner, 2026-12-16). The delivered art has a chest mark. Previously (2026-12-05): five costume layers on the shared code-drawn Ian rig, always happy, with no logos. The proposed costumes were: Pipeline Pro hard hat and wrench; Edge Ranger ranger hat and compass; Data Sleuth deerstalker and magnifying glass; Token Tamer lion-tamer jacket and a whip of glowing tokens; Telemetry Titan armored shoulder pads and a cape with a radar dish.

#### The closing recap and share card

What's on it, top to bottom (square 1080×1080; no workspace, org or person names):

```
              MY 2026 IN CRIBL
         [ Ian in archetype costume ]
           DATA SLEUTH · LEVEL 4
   ● Stream ── ● Search ── ○ AI   next stop: Token Tamer
   ─────────────────────────────────────────
     2.1 TB         1,240           12
     ingested       searches        dashboards       ← bright spots
                    · 30 days
   ─────────────────────────────────────────
   [Pack Rat] [Inquisitor] [UI Nerd]                 ← callout badges
```

- **Ingested and Reduced** are no longer automatic tiles; they appear only as bright spots.
- **Callout badges** stay, names only (the author's call).
- **The level** shows as "Level N" with no "of 5", so a level 1 never reads as a low score (the author's call).
- The on-screen recap and the share image show the same content.

#### Edge cases

- Too little data for the story ("not enough data yet"): no reveal and no recap, as today.
- Pipeline Pro with every value at 0: the archetype still shows, with no level, no bright spots and no next stop. The recap leans on the callout badges or a warm "Your journey starts here" line. Nothing on it is a 0.
- No callouts earned: the badge row is hidden.

### Still to explore

Newer functionality and full products only (owner, 2026-12-05), in this order. An item appears only when its read succeeded and showed no use.

**Negative claims need full coverage.** An item that depends on a log or metrics window (Search, Lake searches, Apps, AI assistant use) shows only when:
- the dataset's actual history covers at least 7 days;
- the search finished completely, with no truncated results;
- every input to the rule was read successfully.

The window is labeled with the real coverage (for example "last 12 days"). If any part is missing, the item is hidden. A customer with short retention gets fewer suggestions, never wrong ones.

| Item | Shown when | Learn more | Docs |
|---|---|---|---|
| Cribl Search | No searches by people in 30 days and no dashboards | cribl.io/products/search/ | docs.cribl.io/search/ |
| Cribl Edge | No Edge nodes connected (the same rule that marks Edge "in use") | cribl.io/products/edge/ | docs.cribl.io/edge/ |
| Cribl Lake and Lakehouse engines | No Lake datasets of their own, no lakehouses, and no Lakehouse-engine dataset searched | cribl.io/products/lake/ | docs.cribl.io/lake/ |
| Cribl Apps | No apps opened in 30 days besides this one | cribl.io/products/apps/ | docs.cribl.io/apps/ |
| Cribl Guard | No pipeline uses the Sensitive Data Scanner | cribl.io/resources/op/cribl-guard/ | docs.cribl.io/stream/guard-function/#guard (owner, 2026-12-05) |
| Cribl Detect | Detect is off (never shown when unknown) | cribl.io/products/detect/ | docs.cribl.io/detect/ |
| Cribl Stream AI | Stream AI not in use: AI turned off, or no Stream AI group | cribl.io/products/streamai/ | docs.cribl.io/stream-ai/ |

Link check, 2026-12-05: all seven cribl.io product pages and the Guard one-pager load. Every docs.cribl.io link returned 404 that day, confirmed by the owner in a normal browser. **Release rule:** re-check before release; any Docs link still broken is dropped. **With Docs-only links (owner, 2026-12-05) that item would have no link at all**, so either the links are fixed or Learn more comes back for that item.

### Loading

When stats aren't cached (first visit after install, or a cache miss), show a branded loading screen rather than a blank background. It has:
- the title "Wrapping your {year}";
- rotating Cribl-flavored lines;
- a progress bar;
- a checklist of the real load steps with live details, for example "121 sources and 15 destinations to check".

After about 20 seconds, it adds a line saying the first visit is slow and the saved snapshot makes later visits instant. In the test workspace the full live load took about 49 seconds, most of it the 30-day Lake activity search, which starts first and runs in parallel with the other reads. The load runs once, even under React StrictMode.

### Controls and sharing

A progress indicator, ↑/↓ controls and a **pause motion** control are always visible. A single **Share** button appears only on the closing recap and offers Download, Copy image and Open image. If a download is blocked, a gentle inline message points to the other two.

### Accessibility (required, not left to the builder)

The story takes over scrolling, so these are requirements:
- **Screen readers get final values.** Split letters, odometers and scrambles are hidden from assistive tech (`aria-hidden`), with the final text on the parent (`aria-label` or visually hidden text).
- **Pause control (WCAG 2.2.2):** pauses the shader drift, text sheen, Ian's idle motion and floating props, separately from `prefers-reduced-motion`.
- **Reduced motion** covers everything: shader (a still frame), sheen, odometers and scrambles (final value), Ian (still), smooth scroll (jumps), builds (final state).
- **Keyboard:** each arriving slide gets focus (`tabindex="-1"`, with its heading as the label). Space and Page Down are left alone when a button or link has focus. All controls are reachable and visible on focus.
- **Contrast:** gradient and colored text meets WCAG AA against the darkest and brightest point of the glow behind it; otherwise use a solid fallback color.
- **Ian and marks** have text alternatives; decorative floaters are hidden from assistive tech.

### Scrolling and slide transitions

Paged scrolling: one slide per deliberate gesture, never resting between slides. The owner approved the prototype's feel; these numbers are the **target behavior**, and the builder chooses the mechanism:
- **Threshold:** about 60px of wheel travel before moving, so small nudges do nothing.
- **One gesture, one slide:** after a move, the rest of the gesture (trackpad momentum) is ignored. A gesture ends after about 220ms with no wheel events.
- **Minimum gap:** about 750ms between moves.
- **Keyboard:**
  - ↓, Page Down and Space go forward;
  - ↑ and Page Up go back;
  - Home and End go to the first and last slides.
- **Touch:** a swipe of more than 50px moves one slide.
- **Inner scrollers** (such as a long list) scroll on their own until they reach an edge.
- **Build and un-build:**
  - A slide starts building when about 25% of it is on screen, while the move is still happening.
  - It un-builds quickly, with no stagger, once it's under about 8% visible.
  - Coming back replays the build.
- **Reduced motion:** moves jump instead of scrolling smoothly, and builds show their final state.
- A CSS snap safety net for scrollbar drags is fine if it doesn't fight the main mechanism.

Use one navigation mechanism, not several that compete: a hand-written wheel, key and touch handler, plus a CSS snap safety net (no GSAP Observer and no Lenis; owner, 2026-12-06).

## Visual system

- **Colors:** base Coal Lump `#020E1B`, with Obscurity `#002432` for lifted areas. Glow colors are Cribl Teal, Cyan, Violet, Kumquat and Lime, with one dominant per slide. Red is never used for nudges.
- **Type:**
  - big numbers: Wix Madefor Display 700–800;
  - eyebrows and labels: Space Grotesk with +10–20% tracking;
  - body and buttons: Wix Madefor Text;
  - code-like values: Source Code Pro.

  Heavy weights for hero numbers go against the brand's "lighter weights" guidance; confirm with brand.
- **Text color:** not all white. Brand-color gradients with a slow animated sheen go on big numbers, callout titles and the cover year. Key words in body lines get their own color, for example "built" in teal, "moved" in violet and "tamed" in kumquat. Check that colored text stays readable over a glow of the same color.
- **Text motion:**
  - letter-by-letter and line-by-line mask reveals;
  - numbers that roll like an odometer or scramble, then resolve;
  - colored highlight words;
  - quick staggered exits.

  Write these into a short motion brief (timings, easing, rules) so every slide feels consistent.
- **Motion library:** none: CSS animations and transitions driven by IntersectionObserver, with the motion brief's tokens as CSS custom properties in `src/story/motion/`, and native smooth scroll (no GSAP, no Lenis; owner, 2026-12-06). All motion goes through `src/story/motion/`, so a library could be added there later. Codrops GSAP-Scroll and Museum of Motion are recipe inspiration, not code to copy.
- **Share cards:** a white-to-accent gradient on the main numbers. Export as JPEG at 0.92 (about 0.5 MB); a PNG with the grain was about 3.5 MB. Copy-to-clipboard uses PNG, because the clipboard requires it.

## Art plan

- **Ian the goat (owner, 2026-12-16):** the design team's finished art, used as delivered: 18 PNGs in `inspiration/design-team-2026-12-16/` (one per callout, one per archetype, and a plain Ian), each a full-body goat seen from the side on a transparent background. Exception: Edge Ranger came on solid white; the owner approved removing it by script (2026-12-16), and the edited copy lives in `inspiration/design-team-2026-12-16/edits/` (see its README).
  - **Pipeline:** `scripts/ian-art/build.mjs` converts them with `cwebp` (1000 px wide, alpha kept, about 2 MB in all) into `src/assets/ian/<costume-id>.webp`. The generated files are committed, so a normal build doesn't need `cwebp`. Swapping in a revised PNG means rerunning the script, not changing code. This folder is an exception to the `inspiration/` import rule, like the official logos.
  - **In the app:** `src/art/ianArt.ts` maps each costume to its image, its motion (`ground` or free, and its big move) and a lazily loaded `data:` URL. The sandbox has an opaque origin, so CSS masks and canvas drawing can't read a normal asset URL; the drumroll silhouette and the share card use the `data:` URL instead. `<Ian costume label>` renders the image inside motion wrappers (squash-and-stretch landing, a continuous bounce with sway, a big move every 5 to 7 seconds, sparkles in the slide's palette colors). Telemetry Titan (fountain), Bleating Edge (ground shadow), App Enthusiast, Inspector and Edge Ranger (shadows) and Data Sleuth (glass on the floor) sway and squash in place and never hop (the last four found in the live-preview check, 2026-12-16). Reduced motion: still, no sparkles.
  - **No blinking or waving:** the art is a flat image, so parts don't move. Layered files from the design team (SVG or Lottie) could bring them back later without touching the slides.
  - **Chest mark:** the delivered art has a chest mark and keeps it. Previously (2026-12-04): "no logo chest marks (owner: simpler)". Superseded, owner 2026-12-16.
  - **Plain Ian's label** is "Ian the goat" (it said "waving hello" before; the new art doesn't wave).
  - Previously (2026-12-04): a code-drawn SVG rig (front-facing bust with white fur, a dark-teal outline, two-tone teal horns, a blinking happy face and a waving arm that held a prop) with twelve costume layers. It is gone from the code. Ian always looks happy.
- **Ian references:** `inspiration/ian/` is old reference only; never import or trace it. The design team's folder above is the one import exception.
- **Logos:**
  - Always the official files, never redrawn.
  - The Cribl logo and mark are in `inspiration/brand/`. Stream, Edge, Search, Lake, Lakehouse, Detect, Stream AI and Cloud marks are in `inspiration/svg/`. On the dark background, use the White or 2C-White variants.  Insights and Guard have only a mark (below), so on Products their name sits beside the mark.
  - **Insights:** no standalone file exists, so the lightbulb mark was cut from the hero diagram on cribl.io/products/insights/ into `inspiration/svg/Cribl-Insights-Mark-cropped.png` (133 px, transparent corners). It's a raster stopgap; ask brand for an SVG before release.
  - **Guard:** part of Stream, with no product logo. It uses `PROTECT.SECURITY.svg`, a lock in a shield, from the official icon set in `inspiration/Icons/` (owner, 2026-12-05).
  - Copy only the files actually used into `src/assets/`.
- **Stat icons:** none. The stat slides show numbers and labels only, as in the prototype (owner, 2026-12-06: the icons were distracting). Files in `inspiration/` other than the logos and the design team's Ian art are reference only.

## Data

All sources were probed from inside the live-preview app frame, through the app proxy, so the results reflect `policiesOnly` access. Full tables and rules are in `APP_DEFINITION.md`.

**Config and inventory (snapshots):**
- `/master/groups` and `/products/{stream,edge,search,lake,outpost}/groups`.
- **Node counts:** `/master/summary/workers` filtered by `info.cribl.distMode` (`worker` for Stream workers, `managed-edge` for Edge nodes). This returns counts only.
- **Per group (`/m/:gid/...`):**
  - inputs (with `connections`), outputs, pipelines, routes, collectors (`lib/jobs`), packs, lookups;
  - pack-scoped inputs and outputs (`/m/:gid/p/:pack/system/inputs|outputs`).
- **Search (`/m/default_search/search/...`):** datasets, dashboards, saved searches, notebooks, Search packs and lookups.
- **Lake:** `/products/lake/lakes/default/datasets` and `/lakehouses`.
- **"In use" signals:**
  - Insights: `/system/settings/insights`;
  - AI on/off: `/ai/settings/disabled`;
  - Guard: an enabled `sensitive_data_scanner` function in any pipeline.
- **Config history:** `/version/count` (all time). Only the latest 100 commits are readable, so changes this year can't be counted.
- **Workspace name:** from the `CRIBL_API_URL` host prefix (`main-…` → `main`).

**Year-long volume:** `/system/licenses/usage`, a rolling 365 daily rows, filtered to Jan 1 – Dec 31, 2026, UTC. This feeds Ingested, Reduced and the busiest day (a UTC date). If the rows don't reach back to Jan 1, label the real window.

**Activity from Lake (about 30 days, the dataset retention):** query with `GET /m/default_search/search/query`, then poll `/m/default_search/search/jobs/{id}/results`, which returns NDJSON.
- `cribl_metrics`:
  - `total.in_bytes` and `total.out_bytes` by input or output, for active sources and destinations and the Top 5;
  - `pack.in_events`, for packs with data.

  Monitoring (`/system/metrics/query`, about 1–2 days) is the fallback, labeled "recently".

**Rules for every Lake query:**
- **Aggregate in the query** and return only counts and ids, never raw rows, query text or user fields.
- **Completeness:** a result that reaches the row limit is treated as unknown, not as a count.
- **Coverage:** record the earliest timestamp seen per dataset, and label each window with the real coverage.
- **Deadline:** each search has a deadline (for example 120 seconds) and a polling interval (about 2 seconds); a timed-out search makes its stats unknown.
- `cribl_logs`:
  - **searches run by people:** SearchAuditLogger "search finished" with no app id, of type `standard` or `dashboard` (scheduled searches are excluded). The app's own searches must carry an app id so they never count as people's. Searches the page runs are tagged with the app id (proven in the probes); a backend's would need re-checking;
  - **Lakehouse-engine searches:** the same log's query text matched **inside the query** to datasets on a live engine, as whole tokens (`main` must not match `main_logs`). Only per-dataset counts leave the query;
  - **Detect on/off:** Detect's own backend messages, with the `sec_ocsf_*` datasets as a fallback;
  - **apps opened:** `plugins` "Serving app" with `appId`. This app (all its ids, including `__dev__` builds) is excluded; system apps such as Detect (`__cribl_security`) count;
  - **AI assistant use:** `service:ai` "Agent usage" with `sessionId`, tokens and the assistant name, and no people or prompt text. **Conversations are one global `dcount(sessionId)`**, so a chat that used two assistants counts once.

**Counting rules (owner):**
- **Sources and destinations** count only if they had data **and** are still enabled. Devnull and datagen never count; collector runs, rows with no group and deleted items don't count.
- **Partial failures:** a stat that sums across groups (sources, destinations, pipelines, routes, packs, Guard) is **unknown if any group's read failed**, never a lower number. Callouts and explore items that depend on it are then hidden.
- **Rate limits (found 2026-12-05):** the platform answers bursts of app requests with **429 Too Many Requests**. In `main` (12 groups), sending every per-group read at once (about 80 requests) failed 35–49 reads per load, and the summed stats came out lower each time (pipelines 56, 66, 76). Cap requests in flight (the prototype uses 6) and retry a 429 with backoff (honor `Retry-After`; up to 4 retries). With both, three loads in a row had no failed reads and steady totals (133 pipelines). Large workspaces need this most.
- **Product "in use":**
  - Stream: a Stream worker group exists;
  - Edge: at least one Edge node connected;
  - Search: a Search group exists and at least one search by a person or one dashboard;
  - Lake: datasets of their own, a lakehouse, or a Lakehouse-engine dataset searched;
  - Insights: enabled;
  - Stream AI: AI on, and a provisioned Stream AI group (`type: "stream_ai"`), read from **`/products/stream-ai/groups`** (Cloud doesn't list it in `/master/groups`; probed 2026-12-05). These groups are also added to the per-group config reads, so their pipelines, routes and other config count on What you built, and the Guard check scans their pipelines too. They aren't counted as Stream worker groups on Your hoofprint. AI assistant chats **don't** count (owner, 2026-12-05: they made `main` show Stream AI before it was provisioned);
  - Guard: an enabled Sensitive Data Scanner function;
  - Detect: on (unknown hides it).
- **Packs:** count installed packs. Copies a group inherits from its fleet don't count, but the same pack installed separately in two groups counts twice. Where each pack came from is read from its `source` field.
- **Datasets:** Search and Lake datasets count only the customer's own. Built-in providers, the six built-in Lake datasets, the `*_flowlogs` samples and engine-managed datasets are skipped.

**Not available:**
- **Installed app list (`/apps`):** blocked by the platform. Apps people opened are visible by id only.
- **Users:** not available on Cloud.
- **Workspace list:** not reachable through the app proxy.
- **AI conversation list (`/ai/sessions/*`):** only shows the app's own chats.

**`policies.yml`:** declare the collection path **and** the item path `.../*`; a collection grant alone returns empty lists. The current file is a broad probe set. Trimming it to exactly the paths used is a build task, not a later cleanup.

**Cost:** the Lake searches use the customer's Search compute, about 1–2 minutes of searching at most once a day (one refresh per day, see Architecture). Disclose this in the Marketplace `README.md`. Cap concurrent per-group reads (for example 6 at a time) and give the whole load a deadline.

Every stat follows the hide-on-failure rule.

## Architecture sketch

- **Story shell:** a scroll container with a hand-written paged-navigation handler (plus a CSS scroll-snap safety net), IntersectionObserver builds, a progress indicator, ↑/↓ and pause controls.
- **Shader background:** one fixed WebGL canvas with per-slide color uniforms and a capped DPR. A static frame is used for reduced motion, and the CSS-blob fallback when WebGL isn't available.
- **Slides:** one component per slide. Callout pages are generated from the rule list, with Ian's art for each callout's costume.
- **Share renderer:** a fixed square 1080×1080 canvas composition of the recap, with bundled fonts and a still shader frame. It never includes the org or workspace name. It offers Download, Copy image and Open image.
- **Logic:** pure, separately tested modules:
  - the data layer, which turns typed fetchers into one `WrappedStats` object that records which stats are available;
  - the callout engine;
  - the explore list.
- **Stats cache: the page computes it and saves it (build plan, owner, 2026-12-05).** The backend spike showed an app's backend can't search Lake: Search datasets grant access to users, and the app isn't one ("All the datasets addressed in this query are disallowed by permissions"). The page, running as the signed-in admin, can. So:
  - **No backend in the build.** Delete `config/backend.yml`, `config/schedules.yml`, `backend/` and `tsconfig.backend.json` (and its reference), as `AGENTS.md` says for frontend-only apps.
  - **On each visit, the page reads the cache key** (`stats/v{version}`):
    - **No cache, or the wrong `version`:** compute everything in the browser behind the loading screen (about 85 seconds in `main` with the request cap; measured 2026-12-05), show it, then save it if it passes the publish rule.
    - **Cache under 24 hours old:** show it instantly. No searches run.
    - **Cache over 24 hours old:** show it instantly, then refresh it quietly in the background and save the result if it passes the publish rule. The story on screen doesn't change mid-visit; the next visit gets the new numbers. If the cache is more than 2 days old, show a small "updated N days ago" note.
  - **One refresh at a time:** before refreshing, the page writes a `stats/refreshing` key with a start time. Another visit that sees a refresh started under 4 minutes ago (longer than the 150 s load deadline plus the save; a start more than a minute in the future, from a skewed clock, is ignored) doesn't start its own: with no cache it waits on the loading screen and polls for the cache; with a stale cache it just shows it.
  - **Freeze:** after Dec 31, 2026 (UTC) the page never refreshes; it shows the last 2026 cache. With no cache at all, it computes for display only, filtered to 2026, and saves nothing.
  - **The refresh is read-only toward Cribl** and writes only the app's own keys, so it needs no confirmation (see the overwrite rule in Constraints, a release gate). It never runs on a timer: only when a person opens the app.
  - **Searches the page runs are tagged with the app id** in the search audit log (proven), so they never count as searches by people.
- **Cache record:** one org-wide KV entry holding `version`, `year` (2026), `computedAt`, `WrappedStats`, and per-stat availability and window coverage. It never holds the workspace or org name, people, emails or query text. Save it as plain text JSON (`content-type: text/plain`; the spike showed a JSON body comes back as `[object Object]`).
- **When a refresh may publish:**
  - only if at least 3 stat slides have data;
  - and either it has at least as many available stats as the current cache, or the current cache is more than 2 days old.

  Otherwise keep the current cache. A refresh where everything failed never replaces a good cache.
- **Keep the stats code portable.** The data layer takes a `fetch` function and returns `WrappedStats`, with no browser-only code, so it could later move into a scheduled backend job without a rewrite.
- **Upgrade path, if the platform team confirms backend dataset access:** add back a daily scheduled `refresh-stats` endpoint (explicit `timeout`, for example 300 seconds) that runs the same data layer and publishes under the same rule; the page then refreshes only when the cache is missing or more than 2 days old. Re-run the spike first to confirm the backend's searches are tagged with the app id.

## Quality gates: lint, type check, tests (owner, 2026-12-04)

A wrong counting rule shows a customer a wrong number, so the real build is held to more than the prototype was.

1. **One check command:** `npm run check` runs `oxlint`, `tsc -b` (frontend only; the backend was removed) and the tests. It must pass after every task. Lint warnings are fixed, not ignored.
2. **Test framework first:** the first build task adds Vitest, with `npm test` and `npm run check`, before any feature code.
3. **Test-driven logic:** stats, callout and explore logic is pure code, written test-first, with one test per owner rule:
   - sources and destinations count only with data **and** still enabled; devnull and datagen never count;
   - pack-scoped items match as `type:<pack>.<id>`, and a disabled pack disables its items;
   - syslog `:tcp`/`:udp` rows merge into their source;
   - collector runs, rows with no group and deleted items don't count;
   - packs installed skip inherited group copies; where each pack came from is classified correctly;
   - Search and Lake datasets skip built-ins and samples;
   - the calendar-year filter, the busiest day and the reduction percent (clamped at 0);
   - node counts by `distMode`;
   - each of the 12 callout triggers, at and just below its threshold, and each agreed nudge at 0;
   - each of the 7 explore items, and that a failed read, short coverage (under 7 days) or a truncated result never shows one;
   - a partial group failure makes the summed stat unknown, not lower;
   - Edge "in use" and the Edge explore item never both apply;
   - Detect on, off and unknown, including the `sec_ocsf_*` fallback;
   - App Enthusiast exclusions (this app's ids and `__dev__` builds);
   - Speedy Searcher whole-token matching (`main` vs `main_logs`);
   - Bot Buddy counts a conversation once across assistants;
   - year pinning: Jan 1 – Dec 31, 2026, UTC, the busiest day in UTC, and the job freezing after Dec 31;
   - Reduced hidden at 0% or below;
   - cache `version` and staleness handling, and the publish rule;
   - the AI assistant totals, and Stream AI "in use" only from a Stream AI group (assistant use alone must not count);
   - archetype: highest rung reached, skipped rungs (Stream + Search with no Edge is a Data Sleuth; Stream + Edge is an Edge Ranger), each entry bar, Telemetry Titan needing Detect on;
   - level: steps per stat, averaged across every rung reached (skipped rungs excluded, shared stats counted once), dropping each rung's weakest when it has 4+ stats, the floor of 1, failed reads left out (never 0), and moving up a rung never lowering the level;
   - bright spots: step 3+ ranked by value ÷ step-3 bar, the fallback fill, never a 0 or failed stat, Reduced never at 0% or below;
   - the trail shows only reached rungs plus the next stop, and the Telemetry Titan end state;
   - recap badges, hidden when none;
   - byte and token formatting, and the workspace name from `CRIBL_API_URL`.
4. **Fixtures from real responses:** saved, anonymized copies of real API responses and Lake NDJSON from the test workspace. Scrub names, emails, user ids, search query text, prompt text, commit authors and hostnames before saving. Tests never call a live Cribl.
5. **Cache tests:**
   - the saved record has the agreed format, `version` and `year`;
   - fresh (under 24 hours), stale (background refresh) and missing (loading screen) caches each take the right path;
   - the publish rule: a worse result never replaces a healthier cache under 2 days old;
   - a refresh already in progress (under 4 minutes) isn't duplicated;
   - after Dec 31, 2026 nothing is refreshed or saved;
   - a failed Lake search falls back to the recent window, with the right label;
   - a failed read leaves that stat empty, not zero, and nothing partial or fake is saved.
6. **Failure-path tests:**
   - too little data (fewer than 3 stat slides) shows the "not enough data" screen;
   - no cache, or a cache with the wrong `version`, shows the loading screen, then the live result;
   - a 403 on one stat hides only that stat;
   - a 403 on every read shows the "not enough data" screen with the Permissions note;
   - a failed KV read is treated like no cache.
7. **Accessibility check:** an automated pass (axe) in the tests or preview, plus a keyboard-only and screen-reader walk-through of the whole story before a release.
8. **Checked by hand, not unit-tested:** the WebGL background, motion, gradients, Ian, share-card rendering and the share options. Check these in the live preview, including reduced motion and the pause control, before a visual task counts as done.

## Risks

1. **Download in production** is untested. The spike showed downloads are blocked in the live preview, while copy and open work. Re-test after the first real deploy.
2. **Performance on weaker hardware.** The spike ran on an Apple M4 Max at about 119 fps. Test on a typical laptop, cap DPR, and keep the static reduced-motion version.
3. **About 30 days of activity.** Most activity signals depend on Lake retention, which customers can change. Label windows honestly. Changes this year can't be counted.
4. **Slow first load (about 49 seconds).** Only the first visit ever (or after a `version` change) waits; every later visit shows the cache instantly, and stale caches refresh in the background.
5. **Freshness depends on visits.** With no backend, the cache refreshes only when someone opens the app; an app nobody opens for a week shows week-old numbers (with the "updated N days ago" note) until the next visit's background refresh lands. The backend upgrade path fixes this if the platform allows it.
6. **Search compute cost** for the customer, daily and on each cache miss. Disclosed in the README.
7. **Log-based signals can change.** Searches, Detect, apps, AI use and Lakehouse searches read Cribl's own log messages and could change between Cribl releases. Cover them with fixture tests and re-check on upgrades.
8. **Brand approval** is needed for the new Ian art, the heavy display weights, the cropped Insights mark and the Guard icon. GSAP licensing is resolved: no GSAP (owner, 2026-12-06).
9. **Dark only** conflicts with the platform theming guidance. This is a **release gate**: get the exception confirmed, or define how the story behaves in the light shell theme.
10. **Docs links** returned 404s on 2026-12-05. Re-check them before release.

## Open items

**Before approval:**
1. ~~Backend spike~~ **Done, 2026-12-05.** On the installed app:
   - ✅ the schedule fires;
   - ✅ a scheduled call with no signed-in user gets the `policies.yml` grants;
   - ✅ the backend can write KV (as plain text) and the page can read it;
   - ❌ the backend **cannot search Lake**: datasets grant access to users, not apps.

   Result: the page computes and saves the cache (see Architecture). The question "how does an app backend get Search dataset access?" is with the platform team; a yes enables the upgrade path.
2. ~~Owner approval of this design.~~ **Approved by the owner, 2026-12-06.** Next: the implementation plan (`docs/superpowers/plans/`).

**Release gates (before shipping, not before building):**
- dark-only exception confirmed, or light-theme behavior defined;
- the KV overwrite reading confirmed with the platform owner (the page's background refresh replaces the app's own cache without asking), or dated snapshots used;
- the throwaway spike removed (`backend/spike.ts`, its `backend.yml` entry and schedule).
- brand approval of Ian, heavy display weights, the cropped Insights mark and the Guard icon;
- every docs link re-checked;
- archetype placeholder bars and entry bars tuned by the owner (they're made up today), and the archetype names and Ian's five archetype costumes confirmed;
- Search cost disclosed in the README.

Everything else is decided. For the record, decisions closed on 2026-12-04 and 2026-12-05 cover:
- the counting rules;
- the 12 callouts (names, thresholds and Ian costumes);
- callout pages, plus a separate archetype reveal and recap (2026-12-05);
- the "in use" rules;
- the "still to explore" list and links;
- the stats inventory review (`docs/STATS_INVENTORY.md`);
- the Insights and Guard marks;
- square share images with no toggle;
- the loading screen;
- paged scrolling.

## Decisions log

**Confirmed by the owner:**
- **Audience:** admin only; everyone sees the same workspace-wide story.
- **Failed reads:** unknown means hidden, never zero. A product is "not used" only when its read succeeds and shows no use. Exception (owner, 2026-12-08): Products in use shows every logo, so an unknown product appears dimmed there, labeled "not confirmed" for screen readers.
- **Minimum story:** fewer than 3 stat slides with data shows the "not enough data yet" screen.
- **Development fixtures:** a dev-only mock data layer is allowed, excluded from production. Production never shows fixture numbers.
- **Share:**
  - square 1080×1080, on the closing recap only;
  - Download, Copy image and Open image;
  - no org or workspace name, and no toggle.

- **Year:** pinned to 2026 (UTC), frozen after Dec 31 (owner, 2026-12-05).
- **Authority:** this design doc wins over the definition and brief (owner, 2026-12-05).
- **Nudges:** Pack Rat, Bot Buddy, Data Hoarder and UI Nerd (owner, 2026-12-05).

**Still the author's call (the owner can change these):**
- **Coverage rule:** 7 days of history as the minimum before any "not used" claim.
- **Cache publish rule:** 3 stat slides minimum, never replace a healthier cache unless it's more than 2 days old.
- **Motion library:** resolved: no GSAP (owner, 2026-12-06). Motion code still goes through `src/story/motion/`, so a library could be added later.

## Left to the builder

File layout, component and hook names, shader details, exact timings and easing, the navigation mechanism (within the behavior targets), and accessibility details beyond the required list.
