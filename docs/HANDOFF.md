# Handoff: Cribl Wrapped 2026

> **Update 2026-12-04:** `APP_DEFINITION.md` (repo root) now records the owner's answers from `/app-questions` and the live-environment data probe. **Where this file conflicts with it, `APP_DEFINITION.md` wins.** Key corrections:
> - `/system/licenses/usage` **does work on Cloud**. It returns 365 daily rows and is the year-long volume source.
> - Official logos **must** be used, from `inspiration/brand` and `inspiration/svg`. Other inspiration art is still off limits.
> - The org-name toggle is **not remembered**. Only a daily stats cache lives in KV.
> - Share appears only on brag slides.
> - Peer comparisons are permanently out.
> - The cover names the workspace.
> - The app id is lowercase `cribl_2026_wrapped`.

> **Update 2026-12-16 (Ian art):** Ian is now the design team's finished art, not a code-drawn rig. The 18 PNGs in `inspiration/design-team-2026-12-16/` are the source; `node scripts/ian-art/build.mjs` (needs `cwebp`) writes `src/assets/ian/<costume-id>.webp`, and `src/art/ianArt.ts` maps costume to image, motion and a lazy `data:` URL (used by the drumroll silhouette and the share card, because the sandbox has an opaque origin). Owner-approved edits in `inspiration/design-team-2026-12-16/edits/` replace their original at build time (only Edge Ranger, whose white background was removed). The script and `src/art/ianArt.test.ts` fail on any image with a solid background. This is the one import exception to "everything in `inspiration/` is reference only" below. Spec: `docs/superpowers/specs/2026-12-16-ian-art-swap-design.md`.
>
> **Release gate (installed mode, from main):** the drumroll shows the VIOLET outline (not black), and Share > Open image includes Ian. Owner confirmed the violet outline in installed mode (v1.0.7, 2026-12-16). The built lazy `?inline` chunks only run in installed mode; the live preview serves dev modules.

Written 2026-12-04 for the next agent. Read this first, then the design doc.

## One-paragraph summary

We are designing (not yet building) a Spotify-Wrapped-style scroll story for Cribl.Cloud admins showing how their org uses Cribl: data ingested and reduced, workspaces, products used, what they built, an Ian-the-goat archetype, and a "still to explore" slide. It is dark, bold, animated, in Cribl brand colors and fonts, with per-slide downloadable share images (org name hidden by default). Brainstorming is nearly done. The full design doc is a DRAFT and has NOT been approved.

## Hard rules for this project

- **Do not build** (no product code, scaffolding, dependency installs, new projects) until the owner approves the design doc. After approval, the next step is the `superpowers:writing-plans` skill, and nothing else.
- Capra is explicitly opted out for the visuals (the owner said so). Platform rules in `AGENTS.md` still apply (KV store only for persistence, fetch proxy, every Cribl API path in `config/policies.yml`, GET only, no destructive calls).
- Everything in `inspiration/` is reference only (except the design team's Ian art; see the 2026-12-16 note). Never import, copy into the app, or trace it. Other new art is drawn fresh as SVG.
- Dark only. No theme switcher.
- Never show fabricated numbers to a real customer. A dev-only mock data layer is allowed but must be excluded from production.
- Project is not a git repo.

## Files that matter

- `docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md`: the draft design doc (intent, goals, non-goals, anti-goals, constraints, approaches chosen, slide arc, visual system, art plan, data, architecture, risks, "Author's calls").
- `inspiration/brand/colors.md` and `fonts.md`: Cribl palette and type (Wix Madefor Display/Text, Space Grotesk accent, Source Code Pro for code).
- `inspiration/` also holds product logo SVGs, a 143-icon line set, Ian mascot images, and a README. Reference only. The official product marks are assumed usable as-is on the products slide (unconfirmed).
- `openapi.json`: Cribl API spec (12 MB). `config/policies.yml` currently declares only `/system/info`.
- Memory: `~/.claude/projects/-Users-cbreshears-Dev-Cribl-2026-Wrapped/memory/` (see `project_wrapped_decisions.md`).

## Decisions made (by the owner)

- Audience: Cribl.Cloud admins (apps are cloud only). Customer-facing delight, shareable brag screenshots, plus a gentle "missed opportunities" nudge.
- Look: dark, Spotify-Wrapped structure (grainy glow blobs, one huge number per slide), blended with a Snowhouse-style vertical scroll story and word-by-word reveals. Mellower than lilfrogeth.com.
- Point-in-time stats are fine; not limited to the past year.
- Background: one OGL (WebGL) shader behind the story. Share images: a separate fixed-size share card per slide (SVG/canvas, fonts embedded, baked shader frame), rasterized to PNG. Not a DOM screenshot.
- Art: build new SVG art in code, with a swappable Ian rig (separable parts and costume layers), so the design team can replace it later. Ian always looks happy.
- Share = PNG download only. Org name hidden by default, with a toggle.

## Author's calls (the owner has not yet confirmed these)

See the "Author's calls" section of the design doc: WebGL spike is a gate with a CSS-blob fallback; "year" is calendar 2026 to date with honest labels if retention is shorter; a 403 hides a stat and never counts as "not used"; fewer than 3 stat slides shows a "not enough data yet" screen; dev-only fixtures allowed; GSAP behind a thin helper; share size 1080x1920 portrait; audience admins only.

## Outstanding questions (the owner's to answer)

1. **Data sources.** The owner said they will send data sources and links. Which endpoints, and is real year-long volume history available or only current counts? This decides which slides exist. Also: OK to build against dev-only mock data meanwhile?
2. **Missed opportunities.** The product and feature list, and the rule for "not using it". Default proposed: no groups or resources of that product exist.
3. **Archetypes (the owner's current focus: "the types and the logic behind them").** Proposed starting set: caped hero (heavy data reducers), wizard (pipeline builders), astronaut (Cloud/Edge explorers), detective (Search users), chef (many mixed sources), plus an everyday-Ian fallback for too little data. Needs: the final list and names, the scoring rules and the data each rule reads, tie-breaking, and what happens on thin data. Each archetype is its own piece of costume art, so the count sets art scope.
4. Confirmations still pending: the official product logos used as-is; the dark-only exception vs platform theming guidance; heavy display font weights vs the brand's "lighter weights" guidance; GSAP licensing; brand approval for the new Ian art.

## New information from the owner

Cribl lets the owner view the app in a live environment while it is being worked on, so real data and real endpoints can be used to test things. Use that for the data work: probe the candidate endpoints (`/system/metrics/query`, `/insights/metrics/query`, `/master/groups`, `/products/{product}/summary`, `/products/{product}/groups`, `/system/inputs`, `/system/outputs`, `/pipelines`, `/search/usage-groups`) to learn what really comes back and how far back metrics go. ~~`/system/licenses/usage` is on-prem only~~ (wrong: it works on Cloud; see APP_DEFINITION.md). Remember to declare each path in `config/policies.yml` (GET only). Ask the owner how they run the live environment (likely `npm run dev` inside their Cloud org).

## Suggested next steps

1. Work through the archetype types and scoring logic with the owner (their stated priority). Record the result in the design doc.
2. With the live environment, probe real endpoints and write down what data exists, then trim the slide arc to what is backed by real data. Update the "Data" section.
3. Get the missed-opportunities product/feature list and "not used" rule.
4. Update the design doc, show the owner a short list of the author's calls to check, and get explicit approval.
5. After approval only: invoke `superpowers:writing-plans`. The plan should put the WebGL and export spike first.

## Tooling notes

- Per the owner's global preference, use the `ego-browser` skill for opening and operating websites (run `ego-browser skill` first). Close the browser task space when done.
- The plain web fetch returns text only and was blocked (403) by Codrops; for visual references use the real browser. The Codrops and Snowhouse references were already studied; the useful ones are the GitHub repos `AntoineW/Codrops-GSAP-Scroll` and `johnpolacek/museum-of-motion` (both MIT; use as recipe inspiration, not copied code).
- Of the 12 Ian PNG screenshots in `inspiration/ian/`, only 6 plus the keychain SVG were actually viewed. The bartender image looks like a different (probably generated) style and should be treated as off-style.
