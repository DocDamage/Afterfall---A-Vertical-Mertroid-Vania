# The Unbound Update: integration checklist

Source package: `../Unbound` (kept unchanged). Native layer: `src/unbound` with its view, sound, page and save parts.
States: `open`, `built` (code exists), `tested` (an automated check covers it), `seen` (looked at in the running game).
An item is finished only when it is `tested` and, for anything visible, `seen`.
Names like `arms` are files `tests/unbound/<name>.test.ts`. A lane is one part of `npm run e2e`, which plays the real page. Pictures are in `docs/screenshots`.

## Rules of the integration

1. No iframe, no second engine, no second loop. The layer composes around `src/living/hooks.ts` like that layer composes around Afterfall.
2. A descent that began without the layer keeps its old rules and replays byte for byte. Seeded contests keep the earlier rules.
3. Durable progress lives in `Keep.ub`, live state in `Sess.ub`. Practice never writes progress.
4. Every character drawing comes from `public/painted` or `public/unbound/art`. A test refuses the superseded sets.
5. Heaven is not part of this update.

## Milestone 1: weapons, techniques, traversal and forms

| Id | Item | Source | State | Evidence and limits |
| --- | --- | --- | --- | --- |
| W1 | 24 weapon families, 12 of them the existing ones, 12 secret relics | content `weapons` | tested, seen | `arms` (arsenal on paper), 24 stances in `docs/previews/Weapons.jpg` |
| W2 | 25 technique slots per family, 600 named techniques | content `moves` | tested, seen | `arms`: every one of the 600 has its own record and hurts. **Limit:** 12 drawings per weapon serve 25 techniques, so they are not 600 separate animations |
| W3 | Light string, heavy string, delayed branch, three charge levels | combat `attack` | tested, seen | `arms` plays each string of each weapon to its end, lane `ubarms` with real keys |
| W4 | Launcher, plunge, juggle, sprint, slide, riposte, reversal, backstab, grapple, execution, wall slam, ground bounce | combat `attack`, `strike` | tested, seen | `arms` "answers every other situation", pictures `weapon-*` |
| W5 | 24 weapon arts | combat `art` | tested, seen | `arms`, lane `ubarms` |
| W6 | 24 ultimates with a short scene | combat `judgment` | tested, seen | `arms`, pictures `super-*` |
| W7 | 66 named pairings and every other pair of the 276 | content `pairing` | tested, seen | `arms`: 66 named, 276 answered. **Limit:** unnamed pairs use one shared finisher whose damage and effect follow both weapons |
| W8 | Overdrive | world `tick` | tested, seen | `arms`, lane `ubarms` |
| W9 | 22 guardian powers | world `tick` | tested, seen | `arms`, `progress` (one for each guardian, once) |
| W10 | Input buffer, cancels, hit stop, protection from endless strings | host combat | tested | `arms` "never lets a string hold a creature for good", base combat tests |
| T1 | 16 traversal techniques with stamina and chaining into attacks | world `startMove`, `motion` | tested, seen | `travel` (each technique), lane `ubmoves`, pictures `technique-*` |
| T2 | Lessons that teach them on the way down | world `interact` | tested, seen | `progress`, lane `ubsecret` |
| F1 | 8 forms: the seven existing ones and Unbound | content `forms` | tested, seen | `progress` forms, `docs/previews/Forms.jpg` |
| F2 | Form traversal skill, form finisher, form mastery | world `tick`, combat | tested, seen | `progress` forms, pictures `judgement-*` |

## Milestone 2: creatures and guardians

| Id | Item | Source | State | Evidence and limits |
| --- | --- | --- | --- | --- |
| E1 | 78 regular species in the nine circles, Quantum and Afterfall places | content `enemies` 0–77 | tested, seen | `foes`: all 78 meet the player in normal play: six in each circle, twelve in Quantum, twelve in the annexes and, once a letter is home, in its circle. `docs/previews/Enemies.jpg` |
| E2 | 18 minibosses in own dens | 78–95 | tested, seen | `foes`, pictures `miniboss-*` |
| E3 | 9 hunters that follow through rooms | 96–104 | tested, seen | `foes`, `progress`: each of the nine wakes, follows, keeps its wounds and gives up after seven rooms. Pictures `hunter-*` |
| E4 | 9 legendary creatures bound to circle and weather | 105–113 | tested, seen | `foes`, `progress`: each of the nine wakes at its star in its own weather. Pictures `legendary-*`. Weather turns with a descent and a visit home |
| E5 | 23 behaviours with warning, act and recovery, weakness, drops | foes `think`, `release` | tested, seen | `foes`: warning, reach and pause of every creature. **Limit:** creatures share 23 behaviours in different pairs with ten traits, and have four drawings each |
| B1 | 22 guardians with breakable parts, third form and extra attacks | foes `guardian`, `release` | tested, seen | `foes` for each of the 22: own attacks after a warning, parts that break. Lane `ubboss`, pictures `guardian-*`. **Limit:** last forms have four drawings |
| B2 | Rematch variants | foes `think` | tested, seen | `progress` practice and Flawless, page Practice |
| B3 | Introduction, defeat scene, power reward | foes `dead` | tested, seen | Lane `ubboss`: defeat scene, power, seal, journal. Introductions are those of the earlier versions |

## Milestone 3: places, secrets, home and modes

| Id | Item | Source | State | Evidence and limits |
| --- | --- | --- | --- | --- |
| P1 | Murals, brass walls, eleven undercrofts with sound seals | world `interact` | tested, seen | `progress`, lane `ubsecret`, picture `chamber-heresy` |
| P2 | 11 hidden weapons there, the Red Scarf at the first door | world | tested | `progress` for each relic, and the scarf only for an owner of every power and form |
| P3 | Passages between neighbouring undercrofts, four inscriptions refill | world | tested | `progress`: passages, way out of every room, no passage around a guardian |
| P4 | Eleven advanced routes with momentum trial, shortcut and prize | request | tested, seen | `travel`: each route is run from recorded inputs in `tests/unbound/routes`, pictures `route-*`. **Limit:** the routes and dens are variations of side rooms in the paintings of their circle, not eleven unique paintings |
| P5 | Weather | world `enter` | tested, seen | `progress`, wind and ash drawn in the room, wind lifts the parachute |
| H1 | Home with 12 furnishings that can be placed, Kite the fox, visitors, harp, bookcase | world `home`, `place` | tested, seen | `progress`, lane `ubhome`, pictures `home-*` |
| H2 | 6 coats and 6 scarves | content `extras` | tested, seen | `progress`, page Wardrobe, picture `home-dyed-coat` |
| M1 | The 88 letters as an own challenge | world `enter` | tested, seen | `progress` letters, lane `ubmodes` |
| M2 | Training with every species, guardian, weapon and technique, recording and replay | app `training` | tested, seen | `progress` practice, lane `ubtape`: playback ends on the same state to the last value, damage list |
| M3 | Survival, Traversal trial, Weapon challenge, Flawless, Eclipse, Boss practice | content `modes` | tested, seen | `progress` challenges, lane `ubmodes` |
| M4 | Boss rush, Daily, New Game+, Story replay (exist in Afterfall and Living World, extended) | content `modes` | tested, seen | `progress`, tests of Afterfall for Boss Rush, Daily and New Game+. Seeded contests keep the earlier rules on purpose |
| J1 | Bestiary, technique lists, records, inscriptions, trophies | app | tested, seen | Lane `ubpages`, pictures `page-*` |

## Milestone 4: sound, interface, saves, performance and proof

| Id | Item | Source | State | Evidence and limits |
| --- | --- | --- | --- | --- |
| A1 | 15 arrangements with two layers each, sample-locked, danger layer follows play | sound | tested | `sound`, lane `lwsound`, `tools/unbound-sound.ts`. **Not judged by ear** |
| A2 | 245 effects with voice limits and captions | sound | tested | `sound`: every effect is used and present. **Not judged by ear** |
| U1 | Pages: arsenal, techniques, traversal, forms, powers, bestiary, home, challenges, records, options | app | tested, seen | Lane `ubpages` with arrow keys alone, pictures `page-*` |
| U2 | 9 new controls with keyboard and controller defaults and remapping | app `keys` | tested | `keys`: each of the nine by key and by simulated controller, no shared control, remapping. **No physical controller tried** |
| U3 | HUD for stamina, traversal, power, overdrive, parts, technique names; lessons | app | tested, seen | Lanes `ubarms`, `ubmoves`, pictures |
| U4 | Character quality lock and an off switch for dynamic resolution | request | tested, seen | Settings page, `docs/CHARACTER_ART.md` |
| S1 | `Keep.ub` with schema, merge, limits; older saves keep working | world `profile` | tested | `save`: 1.0.0 to 1.2.0 fixtures open, damaged records are refused |
| S2 | Suspended descents and the live check | request | tested | `save`: a descent continues exactly in the middle of everything, `tools/unbound-fuzz.ts` |
| R1 | 150 art pages without bleeding, streamed per need | public/unbound/art | tested, seen | `npm run assets`, `docs/previews` |
| R2 | Character fidelity: size, foot line, mipmaps, edges | request | tested, seen | `tools/fidelity.ts`, `docs/CHARACTER_ART.md` |
| R3 | Media lock, provenance, desktop media rules | tools | tested | `npm run assets:release` |
| R4 | Audit of every character path, automated guard, new preview sheets | request | tested, seen | `art` tests, `docs/CHARACTER_ART.md`, `docs/previews` |
| V1 | Unit, integration, replay, save and browser tests | request | tested | `TEST_RESULTS.md` |
| V2 | Performance measurement and captures | request | tested, seen | `docs/PERFORMANCE.md`, `docs/screenshots` |
| V3 | Production build, desktop build, documentation, reports | request | tested | `TEST_RESULTS.md`: the packaged program is played by `tools/desktop.ts` |
