# Cribl Wrapped 2026: release checklist

Everything here must be checked before the app ships. The release gates come from the design doc (`docs/superpowers/specs/2026-12-04-cribl-wrapped-design.md`, "Release gates" and "Risks"); the rest come from the build.

**Desktop only (Ruling R28):** the owner waived phone, touch and pinch support, so this list has no phone or touch gates.

## Release gates from the spec

- [ ] Dark-only exception confirmed with the platform team, or the story's behavior in the light shell theme defined.
- [ ] KV overwrite reading confirmed with the platform owner: the page's background refresh replaces the app's own cache without asking. Otherwise, use dated snapshots.
- [x] Throwaway spike removed: `backend/spike.ts`, its `backend.yml` entry and its schedule. (The app is frontend only; `backend/`, `config/backend.yml` and `config/schedules.yml` are gone.)
- [ ] Brand approval of the new Ian art, the heavy display weights, the cropped Insights mark and the Guard icon (spec Risk 8).
- [x] GSAP: not used (CSS-only motion, owner 2026-12-06).
- [ ] Every docs link re-checked; they returned 404s on 2026-12-05. This covers the Explore links and any links in the README.
- [ ] Archetype placeholder bars and entry bars tuned by the owner (they are made up today), and the archetype names and Ian's five archetype costumes confirmed.
- [x] Search cost disclosed in the README.

## Accessibility

- [x] Automated axe check with no violations on every slide (each checked while it is the active, non-inert slide), for the `full`, `sparse`, `titan`, `fresh` and `nudges` mocks, and with the Share options open (`src/a11y.test.tsx`; color contrast is not checked in jsdom).
- [ ] Keyboard-only walk-through of the whole story (re-run after fix round 1: off-screen slides are `inert`, and unbuilt scrollers no longer overflow): each slide takes focus as it arrives, every control is reachable and visibly focused, Space and Page Down are left alone while a button or link has focus, and the Share menu opens, moves and closes from the keyboard.
- [ ] Screen-reader walk-through of the whole story (VoiceOver): it reads final numbers and words, not split letters or odometer digits, Ian and the product marks have text alternatives, and the floaters are silent.
- [ ] Color contrast checked by hand: gradient and colored text meets WCAG AA against the darkest and brightest point of the glow behind it.
- [ ] Pause motion stops the shader drift, text sheen, Ian's idle motion and the floaters; reduced motion shows every slide in its final state.

## Installed mode (after the first real deploy)

- [ ] Download re-tested in installed mode. In the sandboxed live preview a download produced no file and the inline hint showed; Copy image and Open image worked.
- [ ] Mixed-content logo warnings re-checked in installed mode. They appear in dev only.
- [ ] Performance on a typical laptop, not only the M4 Max (spec Risk 2): smooth paging, and the static reduced-motion version works.

## Permissions

- [ ] **Search permission scope.** The app's grant on `/m/default_search/search/query` and `/m/*/search/jobs/*` cannot be limited to the app's own queries, so anyone the app is shared with could run other searches through it from the browser console. Confirm this is acceptable for an admin-only app.
- [ ] Follow up on the platform-team question about backend dataset access. A yes moves the searches to a backend.

## Owner sign-off

- [ ] Ian's costumes, including the Token Tamer top hat, which is not in the spec.
- [ ] The Explore heading copy "Your next adventure", which comes from the prototype.
- [ ] Nudge copy, and the nudge-to-Explore duplicate map.

## Listing

- [ ] README Support section and App Metadata confirmed: support model, support contact, repository and documentation links.
- [ ] License: to be confirmed (Ruling R40). The README says "to be confirmed" and has no LICENSE link; add the license and a LICENSE file once it is chosen.
- [x] `tags.product` in `package.json` matches the README's product tags (`stream`, `edge`, `search`, `lake`).

## Build

- [x] The DEV-only `?costume=` switch removed.
- [x] The production build contains neither the `?mock=` nor the `?costume=` switch (`grep -rE "mock=|costume=" dist` finds nothing, and there is no mock-stats chunk).
- [ ] `npm run check` and `npm run build` pass on the release commit.
