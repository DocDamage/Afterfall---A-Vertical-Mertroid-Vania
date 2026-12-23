# Test results

## Version 1.3.0 with Unbound · 23 December 2026 · Windows 11, Node 26.15
Taken on branch `unbound` with `node tools/verify.mjs --release`, which runs everything in one go. The browser is Microsoft Edge.

| Check | Result |
|---|---|
| Types, lint, formatting | clean |
| `npm test` | 1,069 of 1,069 pass in 46 files |
| Recordings of 1.0.0, 1.1.0 and 1.2.0 | all end in their stored state |
| `node tools/unbound-fuzz.ts all 7` and further seeds | no findings |
| Random descents of Afterfall | 59 saves written and read |
| `npm run validate`, `npm run strings` | no problem, 2,281 texts |
| `npm run assets:release` | 2,435 files present, unchanged, with recorded origin |
| Play test in the finished web build | 1,062 checks in 38 lanes, none failed |
| `npm run soak` | 100 simulated and 10 displayed loops: memory, page nodes, listeners and textures stay level |
| Packaged Windows program | 62 of 62 checks: first start, play, hard stop, closing, damaged save, a save of 1.0.0, expansion rooms |
| `node tools/perf.ts --unbound --built` | 1920×1080, medium and high, Intel Iris Xe: median 16.7 ms, 99% within 17.0 ms, longest 33.5 ms |

Faults of the tests themselves that were found on the way: four lanes pressed a key or listened too early on a busy computer, one of them also accepted any result for a slash, and the desktop test still expected the save format of 1.1.0. All were corrected. The last complete run after that had no failure.

Looked at by eye in the running game: every weapon stance, form, creature, guardian, technique, page, route and home, in `docs/previews` and `docs/screenshots`.

Not checked for this version: how it sounds and feels to a person, its difficulty, a physical controller, a Steam Deck, macOS and Linux, a weaker computer. The installer is not signed.

## Version 1.2.0 with the Living World · 22 December 2026 · Windows 11, Node 26.15
Taken on branch `living-world` from the source, in Microsoft Edge. No package was made of this version.

| Check | Result |
|---|---|
| Types, lint | clean |
| `npm test` | 543 of 543 pass in 37 files |
| Rules of the Living World at 30, 60 and 120 pictures a second | same end state in every test and in all 20 recordings |
| `node tools/living-witness.ts --check` | 20 of 20: surface to Nadir with the movement additions and again without them |
| `npm run replay` | every recording of 1.0.0 ends in its stored state |
| `npm run after:witness` | 66 of 66 recordings of Afterfall |
| `npm run after:fuzz` | 207 random descents, 59 saves written and read |
| `npm run validate`, `npm run strings` | no problem |
| `npm run assets:release` | 1,739 files present, unchanged, with recorded origin |
| `npm run e2e` | 804 checks in 29 lanes. One lane failed through the timing of its own keys. It was corrected and passes |
| `node tools/perf.ts --living` | 1920×1080, medium, Intel Iris Xe: median 16.7 ms, 99% under 17.0 ms. Three longer frames, up to 100 ms, on entering the first rooms |
| `npm run soak` | 100 simulated and 10 displayed loops: memory, page nodes, listeners and textures stay level |

Not checked for this version: how it sounds and feels to a person, a physical controller, a Steam Deck, a real battery at 15%, the desktop program and its installer.

## Version 1.1.0
The results are in `AFTERFALL_TEST_RESULTS.md`. They cover the original game as well as the expansion.

## Version 1.0.0 · 22 December 2026 · Windows 11, Node 26.15
Taken again just before the expansion was added, on the tag `base-1.0.0`.

| Check | Result |
|---|---|
| `npm test` | 160 of 160 pass |
| `npm run witness` | 18 of 18 routes completed from starter equipment |
| `npm run e2e` on the finished build | 12 of 12 lanes, three times in a row |
| Packaged desktop program | 35 of 35 checks |
