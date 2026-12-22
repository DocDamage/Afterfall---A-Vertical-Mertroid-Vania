# Afterfall implementation checklist

Status words: **pending**, **in progress**, **implemented** (code exists and runs), **verified** (a named test or an inspected play session proves it in the running game), **blocked** (needs something outside this computer).
Evidence is in `AFTERFALL_TEST_RESULTS.md`. Open faults are in `AFTERFALL_KNOWN_ISSUES.md`. How to resume is in `AFTERFALL_PROGRESS.md`.

## 06 · Integration and gates
| ID | Requirement | Status |
|---|---|---|
| I1 | Baseline recorded, branch and rollback point | in progress |
| I2 | Kit sources in `src/afterfall`, byte-identical to the kit | pending |
| I3 | Strict expansion decoder beside the untouched base schema | pending |
| I4 | Registry for 12 weapons, 100 moves, 64 practice routes, worlds, hidden bosses | pending |
| I5 | Expansion revision on runs, proofs, saves and ghosts. Missing pack keeps the run | pending |
| I6 | Build switch: off loads original profiles and reproduces old recordings | pending |
| I7 | Save format 3 with a preserved v2 original, pure migration, a live v2 run finishes under its own rules | pending |
| I8 | Staged write, three verified snapshots, recovery, idempotent transactions | pending |
| I9 | Cloud interface with compare-and-swap, conflict split, retry queue, disabled with an explanation | pending |
| I10 | 32-bit input masks, recording format 2, format 1 intact | pending |
| I11 | Expansion hooks in the fixed tick order, once per event batch | pending |
| I12 | Side rooms with a return stack, depth limit two, exact restoration | pending |
| I13 | Solver recordings for 9 annexes, 9 climbs, 40 floors, 8 arenas | pending |

## 01 · Story and routes
| ID | Requirement | Status |
|---|---|---|
| S1 | Sealed letter at the first Sanctuary after Limbo and at the load screen of a cleared save; decline leaves it | pending |
| S2 | Three opening panels, captions, hold to skip, captions kept in the journal | pending |
| S3 | Nine permanent abilities from guardian wins, also on earlier saves | pending |
| S4 | Vault latches: locked cutout with source, ability opens the lift, lasting environmental change | pending |
| S5 | Nine annexes with their own puzzle, harmless failure and exit without solving | pending |
| S6 | Nine residents, recovered lines, two answers with visible consequence preview, committed once | pending |
| S7 | Lift menu revisit, onward, return; reciprocal lift; undiscovered destinations stay closed | pending |
| S8 | 18 consequences visible in the Station | pending |
| S9 | Moth companion in three forms, points to unsolved doors, never triggers anything | pending |
| S10 | Last Station: 48 × 22, two lifts, nine facilities, silhouettes, bell list with the same functions, clock door | pending |
| S11 | Workshop: mastery, respec, three relic loadouts with refusal reasons | pending |
| S12 | Training: three dummies, discovered bosses by phase, unlimited Soul, input history, hitboxes, restored on exit | pending |
| S13 | Portals and route map, practice arrivals write nothing | pending |
| S14 | Garden, residence, museum, research, music room | pending |
| S15 | Station growth at 1, 3, 6 and 9 letters | pending |
| S16 | Letter desk, three endings with choice panels, skip returns to the desk, playable save afterwards | pending |

## 02 · Combat
| ID | Requirement | Status |
|---|---|---|
| C1 | New inputs swap, transform, ability, execute, photo with conflict picker | pending |
| C2 | Eight weapons, 40 techniques with supplied timing, volumes, price and damage | pending |
| C3 | Eight skills and eight Supers with their own effects | pending |
| C4 | Two weapon slots, swap window, queue, momentum, all 132 ordered pairs | pending |
| C5 | Directional parry, reflection, perfect dodge | pending |
| C6 | Executions, air grapple, spikes, breakable rails | pending |
| C7 | Style grades, combo, last four moves, distinct bonus | pending |
| C8 | Mastery with five nodes on twelve weapons, respec | pending |
| C9 | Seven forms with benefit, drawback, overlay, sounds, HUD and expiry | pending |
| C10 | Eight learned boss techniques | pending |
| C11 | 16 practice routes | pending |

## 03 · Quantum and hidden bosses
| ID | Requirement | Status |
|---|---|---|
| Q1 | Expanded or Classic choice, locked per run, thirteen-world bag | pending |
| Q2 | Ten world laws and powers in 40 rooms, snapshot reset, two casts | pending |
| Q3 | Beats, side rewards and hidden entrances | pending |
| Q4 | Teleport validation, safe-pose history, checkpointed floor state | pending |
| Q5 | Eight hidden arenas with unlock conditions, 18 patterns, three phases, seals, rematch | pending |

## 04 · Events and modes
| ID | Requirement | Status |
|---|---|---|
| E1 | Red lever, leg schedule, warning, preview with Skip, pause and forfeit rules | pending |
| E2 | Seven events with objective, reward once, stamp on repeat | pending |
| M1 | Challenge board with locks, separate namespaces, resume or abandon | pending |
| M2 | Ten modes from start to finish, titles and records | pending |
| M3 | Share codes without executable input | pending |

## 05, 07 · Art and sound
| ID | Requirement | Status |
|---|---|---|
| A1 | `public/afterfall` copied unchanged, lazily loaded, unused pages released | pending |
| A2 | Twelve couriers, 40 techniques, swaps, defence, executions from the finished motion exports | pending |
| A3 | Form overlays in three layers | pending |
| A4 | Eight bosses, nine residents, four event actors, moth, objects, signals | pending |
| A5 | Plates with mid and near layers, wide plates above 16:9 | pending |
| A6 | Hair, scarf and coat, shadow, reflection, bend, dust, prints, ripples, marks | pending |
| A7 | 24 story panels, 27 portraits with mouths, conversations | pending |
| A8 | 22 scores with four stems, 12 ambiences, 190 effects, captions, rumble, ducking, one shared voice limit | pending |

## 06 · Player-facing requirements
| ID | Requirement | Status |
|---|---|---|
| P1 | Remapping with two slots per device, inversion, dead zone, swap/replace/cancel, prompt glyphs | pending |
| P2 | Assists: damage, speed, guard window, ledge grace, hold to repeat, aim, puzzle reset | pending |
| P3 | Visibility: HUD and caption size, speakers, direction, shapes, contrast, flash, shake, parallax, particles | pending |
| P4 | Ultrawide and Deck sizes with an inner safe area | pending |
| P5 | Rumble strengths and limits | pending |
| P6 | Text keys, pseudo-locale +40%, right-to-left check | pending |
| P7 | Bestiary, journal with 52 items, ten achievements, statistics | pending |
| P8 | Photo mode, speedrun clocks and ghost, practice mode | pending |
| P9 | 60 frames per second budgets, 30 minutes of Infinite, 100 Station transitions | pending |
| R1 | Release checks, desktop package, rollback instructions | pending |
