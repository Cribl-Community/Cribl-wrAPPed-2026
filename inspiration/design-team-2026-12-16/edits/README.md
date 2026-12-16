# Owner-approved edits to the design team's art

A PNG here replaces the original of the same name in the parent folder when
`node scripts/ian-art/build.mjs` builds `src/assets/ian/`. The originals are never changed.
If the design team delivers a fixed version, put it in the parent folder and delete the edit.

| File | Why | How |
|---|---|---|
| `Edge Ranger.png` | The original was delivered on a solid white background (the only one of the 18). Approved by the owner on 2026-12-16. | `scripts/ian-art/remove-white-bg.py`: the pure-white background is cleared from the border inwards, plus the enclosed pure-white gap between the legs and the holes of the "0" glyphs; edge pixels are un-mixed from white. Ian's fur is off-white and untouched. |
