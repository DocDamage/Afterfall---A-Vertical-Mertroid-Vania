# Afterfall implementation checklist

Status words: **pending**, **in progress**, **implemented** (code exists and runs), **verified** (a named test or an inspected play session proves it in the running game), **blocked** (needs something outside this computer).
Evidence is in `AFTERFALL_TEST_RESULTS.md`. Open faults are in `AFTERFALL_KNOWN_ISSUES.md`. How to resume is in `AFTERFALL_PROGRESS.md`.

## 06 · Integration and gates
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| I1 | Baseline recorded, branch and rollback point | verified | Tag `base-1.0.0`, branch `afterfall`, baseline in `AFTERFALL_TEST_RESULTS.md` |
| I2 | Kit sources in `src/afterfall`, byte-identical to the kit | verified | `src/afterfall/kit` and the three supplied adapters compared byte for byte: `tests/after/files.test.ts` |
| I3 | Strict expansion decoder beside the untouched base schema | verified | `src/afterfall/decode.ts`, run by `npm run validate`; the base schema is unchanged and still reads the base files |
| I4 | Registry for 12 weapons, 100 moves, 64 practice routes, worlds, hidden bosses | verified | `tests/after/lessons.test.ts` (optional lessons), `tests/after/arms.test.ts`, `tests/after/player.test.ts`, `npm run validate`. The 60 original moves, 48 routes and their numbers stay as they were |
| I5 | Expansion revision on runs, proofs, saves and ghosts. Missing pack keeps the run | verified | `tests/after/save.test.ts`, e2e lanes `packs` and `older` |
| I6 | Build switch: off loads original profiles and reproduces old recordings | verified | `npm run replay` ends in the stored states of version 1.0.0; `tests/after/save.test.ts` opens a kept original in a build without the expansion |
| I7 | Save format 3 with a preserved v2 original, pure migration, a live v2 run finishes under its own rules | verified | `tests/after/save.test.ts` on two saves written by version 1.0.0; e2e lane `older`; `npm run desktop:play` upgrades one in the packaged program |
| I8 | Staged write, three verified snapshots, recovery, idempotent transactions | verified | `tests/after/save.test.ts`, `tests/store.test.ts`, Rust tests, hard stop in `desktop:play` |
| I9 | Cloud interface with compare-and-swap, conflict split, retry queue, disabled with an explanation | implemented | Interface, conflict split and retry queue tested against a stand-in: `tests/after/save.test.ts`. No provider is connected, and the page says so. A real two-device test is **blocked** by missing platform credentials |
| I10 | 32-bit input masks, recording format 2, format 1 intact | verified | `tests/after/files.test.ts` (controls), `npm run replay` for format 1, `npm run after:witness` for format 2 |
| I11 | Expansion hooks in the fixed tick order, once per event batch | verified | 66 new recordings and 18 old ones end in the stored state; `npm run after:fuzz` compares repeated random descents; `tests/after/frames.test.ts` plays all 66 at 30, 60 and 120 frames a second |
| I12 | Side rooms with a return stack, depth limit two, exact restoration | verified | `tests/after/story.test.ts` (the descent waits unchanged), e2e lane `letter` |
| I13 | Solver recordings for 9 annexes, 9 climbs, 40 floors, 8 arenas | verified | `npm run after:witness`: 9 annexes, 9 climbs, 40 floors, 8 arenas |

## 01 · Story and routes
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| S1 | Sealed letter at the first Sanctuary after Limbo and at the load screen of a cleared save; decline leaves it | verified | e2e lane `letter`: offered, declined, still there, accepted; title entrance for a cleared save |
| S2 | Three opening panels, captions, hold to skip, captions kept in the journal | verified | e2e lane `letter`, captures of the opening at 1280×800 and 5120×1440 |
| S3 | Nine permanent abilities from guardian wins, also on earlier saves | verified | `tests/after/story.test.ts`, older saves in `tests/after/save.test.ts` |
| S4 | Vault latches: locked cutout with source, ability opens the lift, lasting environmental change | verified | `tests/after/story.test.ts`, captures of open and closed latches |
| S5 | Nine annexes with their own puzzle, harmless failure and exit without solving | verified | `tests/after/story.test.ts`, e2e lane `letter`, nine recordings |
| S6 | Nine residents, recovered lines, two answers with visible consequence preview, committed once | verified | `tests/after/story.test.ts` (a letter is answered once), `npm run after:pages` shows all nine conversations |
| S7 | Lift menu revisit, onward, return; reciprocal lift; undiscovered destinations stay closed | verified | `tests/after/story.test.ts`, e2e lane `letter` |
| S8 | 18 consequences visible in the Station | verified | Station captures with both answers of every letter at 1920×1080 |
| S9 | Moth companion in three forms, points to unsolved doors, never triggers anything | verified | `tests/after/quantum.test.ts` (sign for the lantern), Station and floor captures |
| S10 | Last Station: 48 × 22, two lifts, nine facilities, silhouettes, bell list with the same functions, clock door | verified | `tests/after/story.test.ts` (facilities, lifts, harmless), e2e lane `letter` |
| S11 | Workshop: mastery, respec, three relic loadouts with refusal reasons | verified | `tests/after/story.test.ts`, `tests/after/menus.test.ts` |
| S12 | Training: three dummies, discovered bosses by phase, unlimited Soul, input history, hitboxes, restored on exit | verified | `tests/after/menus.test.ts` (practice page), e2e lane `extras` |
| S13 | Portals and route map, practice arrivals write nothing | verified | `tests/after/modes.test.ts` (practice is a copy), `tests/after/menus.test.ts` |
| S14 | Garden, residence, museum, research, music room | verified | `tests/after/menus.test.ts`, `tests/after/sound.test.ts` (music room), e2e lane `extras` |
| S15 | Station growth at 1, 3, 6 and 9 letters | verified | `tests/after/story.test.ts` (growth), captures at 1, 3, 6 and 9 letters |
| S16 | Letter desk, three endings with choice panels, skip returns to the desk, playable save afterwards | verified | `tests/after/story.test.ts` (three endings), e2e lane `endings` |

## 02 · Combat
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| C1 | New inputs swap, transform, ability, execute, photo with conflict picker | verified | `tests/after/files.test.ts` (controls), `tests/after/save.test.ts` (older settings), e2e lanes `first` and `older` |
| C2 | Eight weapons, 40 techniques with supplied timing, volumes, price and damage | verified | `tests/after/arms.test.ts`: 40 of 40 from their real control, on the ground or in the air as written |
| C3 | Eight skills and eight Supers with their own effects | verified | `tests/after/arms.test.ts`, e2e lane `arms`, captures of every skill and Super |
| C4 | Two weapon slots, swap window, queue, momentum, all 132 ordered pairs | verified | `tests/after/arms.test.ts`: 132 of 132 ordered pairs, and refusal after a miss |
| C5 | Directional parry, reflection, perfect dodge | verified | `tests/after/arms.test.ts` |
| C6 | Executions, air grapple, spikes, breakable rails | verified | `tests/after/arms.test.ts`, `tests/after/player.test.ts` (rail and spikes) |
| C7 | Style grades, combo, last four moves, distinct bonus | verified | `tests/after/modes.test.ts` (Style Trials), HUD captures |
| C8 | Mastery with five nodes on twelve weapons, respec | verified | `tests/after/story.test.ts` (practice buys one side of the fork) |
| C9 | Seven forms with benefit, drawback, overlay, sounds, HUD and expiry | verified | `tests/after/forms.test.ts`: 7 × 12 combinations and each benefit and price, captures of all seven |
| C10 | Eight learned boss techniques | verified | `tests/after/arms.test.ts` |
| C11 | 16 practice routes | verified | `tests/after/player.test.ts` and `tests/after/menus.test.ts`: 16 new routes beside the 48 old ones, chosen in practice and shown step by step, e2e lane `extras` |

## 03 · Quantum and hidden bosses
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| Q1 | Expanded or Classic choice, locked per run, thirteen-world bag | verified | `tests/after/quantum.test.ts` |
| Q2 | Ten world laws and powers in 40 rooms, snapshot reset, two casts | verified | `tests/after/quantum.test.ts`, all 40 recordings end in their goal, e2e lane `floors` plays one floor of each world in the browser |
| Q3 | Beats, side rewards and hidden entrances | verified | `tests/after/quantum.test.ts`, `tests/after/menus.test.ts` (picture pieces in the archive), captures of the 40 rooms |
| Q4 | Teleport validation, safe-pose history, checkpointed floor state | verified | `tests/after/quantum.test.ts`, `npm run after:fuzz` saves and reloads in the middle of floors |
| Q5 | Eight hidden arenas with unlock conditions, 18 patterns, three phases, seals, rematch | verified | `tests/after/quantum.test.ts`, e2e lanes `arenas` and `arenas2` |

## 04 · Events and modes
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| E1 | Red lever, leg schedule, warning, preview with Skip, pause and forfeit rules | verified | `tests/after/events.test.ts`, `tests/after/menus.test.ts` (letting an event pass) |
| E2 | Seven events with objective, reward once, stamp on repeat | verified | `tests/after/events.test.ts`, captures of all seven |
| M1 | Challenge board with locks, separate namespaces, resume or abandon | verified | `tests/after/modes.test.ts`, `tests/after/menus.test.ts`, e2e lane `modes` |
| M2 | Ten modes from start to finish, titles and records | verified | `tests/after/modes.test.ts` for rules and results of all ten, e2e lanes `modes` and `nadir`. Nobody has played a whole mode by hand |
| M3 | Share codes without executable input | verified | `tests/after/modes.test.ts` |

## 05, 07 · Art and sound
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| A1 | `public/afterfall` copied unchanged, lazily loaded, unused pages released | verified | `npm run assets:release` equals the supplied checksums; `reports/after-memory.md`, `reports/after-station.md` |
| A2 | Twelve couriers, 40 techniques, swaps, defence, executions from the finished motion exports | verified | `tests/after/files.test.ts` (every binding), captures of every weapon |
| A3 | Form overlays in three layers | verified | Captures of all seven forms |
| A4 | Eight bosses, nine residents, four event actors, moth, objects, signals | verified | `tests/after/files.test.ts`, boss, Station and event captures |
| A5 | Plates with mid and near layers, wide plates above 16:9 | verified | Captures at 1280×800, 1920×1080, 3440×1440 and 5120×1440 |
| A6 | Hair, scarf and coat, shadow, reflection, bend, dust, prints, ripples, marks | implemented | Seen in captures and in motion. No automatic check measures cloth or foliage |
| A7 | 24 story panels, 27 portraits with mouths, conversations | verified | `npm run after:pages`, e2e lanes `letter` and `endings` |
| A8 | 22 scores with four stems, 12 ambiences, 190 effects, captions, rumble, ducking, one shared voice limit | verified | `tests/after/files.test.ts` (sound), `tests/after/sound.test.ts`, e2e lanes `sound` and `extras`. Balance was set by level measurements, not by ear |

## 06 · Player-facing requirements
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| P1 | Remapping with two slots per device, inversion, dead zone, swap/replace/cancel, prompt glyphs | verified | `tests/after/files.test.ts`, `tests/after/player.test.ts`, e2e lanes `first` and `pad` |
| P2 | Assists: damage, speed, guard window, ledge grace, hold to repeat, aim, puzzle reset | verified | `tests/after/player.test.ts` |
| P3 | Visibility: HUD and caption size, speakers, direction, shapes, contrast, flash, shake, parallax, particles | verified | `npm run after:pages` with larger text, high contrast and pseudo-locale; colorless captures |
| P4 | Ultrawide and Deck sizes with an inner safe area | implemented | Captures at all five sizes in the list. **Blocked** on a real Steam Deck, none is available |
| P5 | Rumble strengths and limits | implemented | `tests/after/menus.test.ts` tests strength, length and stopping against a stand-in. No physical controller was held |
| P6 | Text keys, pseudo-locale +40%, right-to-left check | verified | `tests/after/files.test.ts` (language), `npm run after:pages` with `pseudo` and `mirror`, e2e lane `extras`. English is the only shipped language |
| P7 | Bestiary, journal with 52 items, ten achievements, statistics | verified | `tests/after/player.test.ts` (records), `tests/after/menus.test.ts` |
| P8 | Photo mode, speedrun clocks and ghost, practice mode | verified | e2e lane `extras`, `tests/after/menus.test.ts` |
| P9 | 60 frames per second budgets, 30 minutes of Infinite, 100 Station transitions | implemented | Finished build at 1280×800 and 1920×1080: 16.7 ms per frame at the median, 17.0 ms at 99%, processor 1.4 ms at 99%, simulation 0.4 ms at 99%. 30 minutes of Infinite, played at four times speed, and 100 Station changes stay within 5%. Numbers in `AFTERFALL_TEST_RESULTS.md`. Not measured on a Steam Deck |
| R1 | Release checks, desktop package, rollback instructions | verified | `npm run release:check`: 16 of 16 checks, with the packaged program played from the finished build. Upgrade and the way back are in `RELEASE_NOTES.md`. The installer is unsigned, because no certificate is available |
