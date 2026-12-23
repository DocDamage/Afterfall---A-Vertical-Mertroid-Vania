# Living World implementation checklist

The update is specified in `LivingWorld/docs/01` to `03`. Status words: **verified** (a named test, recording or inspected picture proves it in the game), **implemented** (code exists and runs, but a named part of the proof is missing), **blocked** (needs something outside this computer).

Evidence in short: `T moves` is `tests/living/moves.test.ts`, and so on for `foes`, `hub`, `places`, `goals`, `death`, `save`, `book`. `E lwroute` is a lane of `npm run e2e` that plays the real page with real keys. `R` is a recording in `tools/fixtures/living`, checked by `node tools/living-witness.ts --check`. `P` is a picture from `node tools/living-capture.ts` that was looked at.
Every `T` for moves, places, station, foes and achievements runs a second time at 30, 60 and 120 pictures a second (`tests/living/frames.*.test.ts`), and so do all recordings.

## 01 · Shared rules
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| A1 | Offered on the Afterfall profile screen, on by default for new expanded campaigns | verified | T save, E lwroute |
| A2 | Classic saves, recordings and competitive seeds keep their own rules | verified | T save (tick for tick), `npm run replay`, `npm run after:witness` |
| A3 | Movement additions are optional, and the campaign is proved without them | verified | T moves, R `plain-*`: surface to Nadir with the additions off |
| A4 | Campaign proved with the additions on | verified | R `route`, `lust` to `nadir` |
| A5 | One label beside the combo display, one moth prompt, nothing over a warning | verified | P foe, iri, hub |
| A6 | Nothing playable above the bridge | verified | T places (every space can be entered and left), T goals 15 |

## 01 · Iri
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| B1 | Eight quiet poses at 5, 12, 25, 45, 90, 180, 300 and 600 seconds | verified | T hub (each at its second, not one tick earlier), P iri |
| B2 | Any input ends a pose on the same tick, without a hold | verified | T hub |
| B3 | Never beside an enemy, in danger, on a moving floor or in a timed climb | verified | T hub, T places |
| B4 | Dream picture for 1,440 ticks, once per rest, with its own music | verified | P iri, E lwsound (music) |
| B5 | Thirteen reactions with a cooldown of 360 ticks | verified | Every trigger and the pause in `tests/living/gestures.test.ts` |
| B6 | Draw, inspect, sheathe and victory for twelve weapons, each with its own gesture | verified | P flourish (all twelve), P iri |
| B7 | Sounds of draw, sheathe, page, glass, leather and bells while inspecting | implemented | Files checked in E lwsound. Not judged by ear |

## 01 · Traversal
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| C1 | Ten moves: bank, thread, skip, surf, phantom, recoil, vault, skim, chain, sling | verified | T moves, one or more tests for each |
| C2 | Longer jump buffer and ledge grace, wall jump keeps momentum, corner help | verified | T moves, R |
| C3 | Lock of 8 ticks, bank empties on a wound | verified | T moves |
| C4 | Marked slopes, water, ringing bells and reinforced walls stand in every circle | verified | T moves (one free place for everything in every room), P terrain |
| C5 | Dust, sparks, splinters, ripples, air ribbons, scarf snap, rope sag | verified | Sparks, splinters and rings in `gestures.test.ts` and photographed. Rope looked at |

## 01 · Combat and foes
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| D1 | Sound by material, hit stop by weapon, recoil, camera impulse with comfort switch | implemented | Rules in R. Sound not judged by ear |
| D2 | Armour cracks, scorch marks, heavy footprints, leaves at a finishing blow, at most 16 marks | verified | P for cracks, marks and footprints |
| D3 | Hesitation, flight, surrender, sparing | verified | T foes |
| D4 | Archers move, shields step in, predators search, guards sleep and wake | verified | T foes |
| D5 | Raised guard after three equal openers, rivals trade one blow | verified | T foes |
| D6 | Liars wait 90 ticks and warn; one stable id per sincere offer | verified | T foes, T goals 12 |
| D7 | Guardians, scripted opponents and ranked seeds unchanged | verified | T save, T goals |

## 01 · Reputation, death and memory
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| E1 | Nine greetings in rotating order, titles, warmth, mercy and fear | verified | T hub, T foes |
| E2 | Seven titles | verified | T hub, T goals |
| E3 | Moth at a death, skipped by an immediate retry | verified | P death, E lwfight |
| E4 | Ghost of the last eight seconds, off switch, hidden near attacks | verified | P ghost |
| E5 | Scars up to three, cause symbol, memento every fifth death, given once | verified | T death |
| E6 | Unsent letters at the first death, every third and a fall over two seconds, paper dream at 3, 6 and 9 | verified | T death for the letters. The dream was seen in P, but no lane plays a third death |

## 02 · Places
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| F1 | Eleven circle details with their own condition | verified | T places, P tell |
| F2 | Eleven rare moments, 1 in 8, certain on the fifth eligible visit | verified | T places, E lwsecret, P rare |
| F3 | No draw on a death, a reload or a walk back, never in a timed climb | verified | T places |
| F4 | Ten secret encounters, 1 in 5, certain on the third chance, rehearsal in the Museum | verified | T places (each by its own condition), E lwsecret, P meet and space |
| F5 | A map mark after two visits | verified | T book |
| F6 | Leaving puts the courier back unchanged, also after Back, death or load | verified | T places, T save |
| F7 | Moth with sixteen gestures, follow distance, hint limit, off in ranked play | verified | P iri, hub, space |

## 02 · Last Station
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| G1 | Six stages of one minute, walking and lifts only, never on a service | verified | T hub |
| G2 | Rescued residents only, second talk remembers the choice | verified | T hub |
| G3 | Travelers every two stages | verified | T hub |
| G4 | Rain and mist behind the windows only, with pennants, puddles and lamps | verified | P weather |
| G5 | Keyboard, desk, residence, garden, three targets, tea table, telescope, railway window | verified | T hub (every place answers), P hub |
| G6 | Train every third return, one silhouette more each time, the scarf at six, the wave at nine | verified | T hub, P hub, E lwsound |

## 02 · Quantum, guardians and quiet sequences
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| H1 | Ten anomalies that never fight | verified | T places, P odd |
| H2 | Observer: three looks at the bridge, no nested world | verified | T goals 15, P space |
| H3 | Two rooms before each hidden guardian, one on a return, shorter for Distance | verified | T goals |
| H4 | Footfalls every four beats, judgment lines, last species, choir losing voices | verified | T goals, P near |
| H5 | The Ninth answers with the most frequent three strikes, warned for 72 ticks or more | verified | T goals |
| H6 | Five quiet sequences with pause, exit and replay | verified | T places, P space |
| H7 | The silent descent is silent | verified | E lwsound measures it |
| H8 | Title grows with the profile | verified | P title stages |

## 03 · Sound
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| J1 | Ten scores of four voices on the shared sound device | verified | `npm run assets:release` (format, loop), E lwsound (each one audible, none above full scale) |
| J2 | Levels by place: letters, orchestra, names, sunrise, train, recursive, chamber | verified | E lwsound for letters, orchestra, train and descent. The others follow the same table |
| J3 | Seventy-five effects | verified | E lwsound opens each and finds sound in it |
| J4 | Combat mix by combo and living enemies, low-pass under water, reflection in large rooms | implemented | Not judged by ear |
| J5 | Parry notes in the key of the music, echo on the next quarter beat | implemented | Not judged by ear |
| J6 | Heartbeat, hum, captions for whispered lines | implemented | Captions seen in P. Not judged by ear |
| J7 | Nine lesson bells, plaques, melody of ten notes, chamber, no timeout option | verified | T goals |

## 03 · Fifteen achievements
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| K1–K8, K10–K15 | Each one step before, at and after its condition | verified | T goals, one test for each |
| K9 | The Wrong Direction | verified | T places (the last step of the stair) |
| K16 | Recorded locally first, once, apart from the 52 journal targets, not in practice | verified | T goals, T save |

## 03 · Interface improvements
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| Q1 | Instant retry | verified | E lwfight |
| Q2 | Seen scenes skip at once | verified | E letter, `npm test` |
| Q3 | Restart checkpoint with a preview and Cancel | verified | T book, E lwfight |
| Q4 | Battery warning | blocked | Shown from the browser's report. No real battery was run down to 15% |
| Q5 | Lost controller | verified | E pad with a simulated controller. No physical one |
| Q6 | Size and visibility of each display | verified | E lwbook |
| Q7 | Damage numbers | verified | Lane `lwcomfort`: all, off. `gestures.test.ts`: strong hits, merging, limit |
| Q8 | Shake slider with preview | verified | Lane `lwcomfort` moves the slider: the row shakes, and stays still with reduced motion |
| Q9 | Enemy bars | verified | Lane `lwcomfort` reads the bar of a wounded creature under three settings |
| Q10 | Three warning colours with contrast outline | verified | E lwbook |
| Q11 | Map notes | verified | E lwquiet (written, kept after a restart, plain text) |
| Q12 | Victory picture, off by default | verified | Lane `lwcomfort` wins, saves and opens the PNG. A folder of one’s own needs a browser or program that offers it |
| Q13 | Recent finds | verified | E lwsecret, T book |
| Q14 | Upgrade comparison | verified | E lwfight |
| Q15 | Training inputs | verified | E lwdrill |
| Q16 | Searchable moves | verified | E lwbook |
| Q17 | Combination previews | verified | T book (64 recordings), E lwbook |
| Q18 | Map of falls | verified | T book, E lwbook |
| Q19 | Personal best and ghost | verified | Rules in `npm test`. Lane `lwcomfort` records an attempt and lets it run beside the next one |
| Q20 | Circle completion in three groups | verified | T book |
| Q21 | Hints off, gentle, direct | verified | E lwbook, T book |

## 03 · Integration
| ID | Requirement | Status | Evidence |
|---|---|---|---|
| L1 | Existing hooks preserved, kit in `src/living`, media in `public/living` | verified | `npm run lint`, `npm run assets:release` compares every file with the kit |
| L2 | Strict optional profile and run parts, bounded, defaults filled | verified | T save |
| L3 | Saves of 1.1.0 open unchanged and finish under their own rules | verified | T save, E older |
| L4 | Hooks only for the enabled revision, never in practice | verified | T save, E lwdrill |
| L5 | Events resolved once per tick, state stored exactly | verified | T save (stored in the middle of everything) |
| L6 | Leisure key that can be changed | verified | T hub, E lwquiet |
| L7 | Tests at 30, 60 and 120 pictures a second | verified | `tests/living/frames.*.test.ts` |
| L8 | Heaven expansion excluded | verified | No file, room, menu or text of it exists in `src`. "Heavenfall" there is an event of Afterfall |
