# Unbound: progress

Newest entry first. The checklist with the state of every item is `UNBOUND_IMPLEMENTATION.md`.

## 23 December 2026: final pass, version 1.3.0

- Compared the package's documents with the game once more. Four gaps were found and closed: playback of practice inputs with a list of blows, the twelve creatures of the Afterfall chapter in normal play, visible weather that also turns with a visit home, and old figure files that were still lying in the web build.
- Tests added for hunters, legends, all nine controls on keyboard and simulated controller, playback and annex creatures.
- Media lock renewed: 2,435 files. Windows installer built.
- The complete release check passed in one run: 18 of 18.
- The wish for a far deeper, seamless descent with more platforming is written down in `docs/DEPTH_PLAN.md`. Nothing of it is built.
- Reports written: `UNBOUND_REPORT.md`, `docs/CHARACTER_ART.md`, `docs/PERFORMANCE.md`.

## 22 to 23 December 2026: art, sound and speed

- Every character path sent to the painted cast, with a test that refuses the old figures. 48 cut-outs finished, ten clipped drawings completed.
- Eleven preview sheets and the screenshots of `docs/` made from the running game and looked at one by one.
- Character and scenery resolution separated, mipmaps with soft margins, fidelity measured.
- Sound: 15 arrangements and 245 effects beside the older libraries.
- Browser lanes for every system of the layer.

## 22 December 2026: rules, places and pages

- Weapons, techniques, traversal, creatures, guardians, rooms, challenges, home and saves as a layer around the Living World.
- Pages, controls, lessons and display.

If work continues: open points are in `UNBOUND_REPORT.md` under **Not done or not proved**. They need people, hardware or new artwork.

## Baseline (branch `unbound`, from `living-1.2.0`)

- Package on a scratch copy: 14 system tests, the 88-room route, build and verify all pass.
- Host before any change: types clean, ESLint clean. `prettier --check` already reports 13 files. Tests: see below.
