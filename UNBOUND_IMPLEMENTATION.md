# The Unbound Update: integration checklist

Source package: `../Unbound` (kept unchanged). Native layer: `src/unbound` with its view, sound, page and save parts.
States: `open`, `built` (code exists), `tested` (an automated check covers it), `seen` (looked at in the running game).
An item is finished only when it is `tested` and, for anything visible, `seen`.

## Rules of the integration

1. No iframe, no second engine, no second loop. The layer composes around `src/living/hooks.ts` like that layer composes around Afterfall.
2. A descent that began without the layer keeps its old rules and replays byte for byte. Seeded contests keep the earlier rules.
3. Durable progress lives in `Keep.ub`, live state in `Sess.ub`. Practice never writes progress.
4. Every character drawing comes from `public/painted` or `public/unbound/art`. A test refuses the superseded sets.
5. Heaven is not part of this update.

## Milestone 1: weapons, techniques, traversal and forms

| Id | Item | Source | State |
| --- | --- | --- | --- |
| W1 | 24 weapon families, 12 of them the existing ones, 12 secret relics | content `weapons` | open |
| W2 | 25 technique slots per family, 600 named techniques | content `moves` | open |
| W3 | Light string, heavy string, delayed branch, three charge levels | combat `attack` | open |
| W4 | Launcher, plunge, juggle, sprint, slide, riposte, reversal, backstab, grapple, execution, wall slam, ground bounce | combat `attack`, `strike` | open |
| W5 | 24 weapon arts | combat `art` | open |
| W6 | 24 ultimates with a short scene | combat `judgment` | open |
| W7 | 66 named pairings and every other pair of the 276 | content `pairing` | open |
| W8 | Overdrive | world `tick` | open |
| W9 | 22 guardian powers | world `tick` | open |
| W10 | Input buffer, cancels, hit stop, protection from endless strings | host combat | open |
| T1 | 16 traversal techniques with stamina and chaining into attacks | world `startMove`, `motion` | open |
| T2 | Lessons that teach them on the way down | world `interact` | open |
| F1 | 8 forms: the seven existing ones and Unbound | content `forms` | open |
| F2 | Form traversal skill, form finisher, form mastery | world `tick`, combat | open |

## Milestone 2: creatures and guardians

| Id | Item | Source | State |
| --- | --- | --- | --- |
| E1 | 78 regular species in the nine circles, Quantum and Afterfall places | content `enemies` 0–77 | open |
| E2 | 18 minibosses in own dens | 78–95 | open |
| E3 | 9 hunters that follow through rooms | 96–104 | open |
| E4 | 9 legendary creatures bound to circle and weather | 105–113 | open |
| E5 | 23 behaviours with warning, act and recovery, weakness, drops | foes `think`, `release` | open |
| B1 | 22 guardians with breakable parts, third form and extra attacks | foes `guardian`, `release` | open |
| B2 | Rematch variants | foes `think` | open |
| B3 | Introduction, defeat scene, power reward | foes `dead` | open |

## Milestone 3: places, secrets, home and modes

| Id | Item | Source | State |
| --- | --- | --- | --- |
| P1 | Murals, brass walls, eleven undercrofts with sound seals | world `interact` | open |
| P2 | 11 hidden weapons there, the Red Scarf at the first door | world | open |
| P3 | Passages between neighbouring undercrofts, four inscriptions refill | world | open |
| P4 | Eleven advanced routes with momentum trial, shortcut and prize | request | open |
| P5 | Weather | world `enter` | open |
| H1 | Home with 12 furnishings that can be placed, Kite the fox, visitors, harp, bookcase | world `home`, `place` | open |
| H2 | 6 coats and 6 scarves | content `extras` | open |
| M1 | The 88 letters as an own challenge | world `enter` | open |
| M2 | Training with every species, guardian, weapon and technique, recording and replay | app `training` | open |
| M3 | Survival, Traversal trial, Weapon challenge, Flawless, Eclipse, Boss practice | content `modes` | open |
| M4 | Boss rush, Daily, New Game+, Story replay (exist in Afterfall and Living World, extended) | content `modes` | open |
| J1 | Bestiary, technique lists, records, inscriptions, trophies | app | open |

## Milestone 4: sound, interface, saves, performance and proof

| Id | Item | Source | State |
| --- | --- | --- | --- |
| A1 | 15 arrangements with two layers each, sample-locked, danger layer follows play | sound | open |
| A2 | 245 effects with voice limits and captions | sound | open |
| U1 | Pages: arsenal, techniques, traversal, forms, powers, bestiary, home, challenges, records, options | app | open |
| U2 | 9 new controls with keyboard and controller defaults and remapping | app `keys` | open |
| U3 | HUD for stamina, traversal, power, overdrive, parts, technique names; lessons | app | open |
| U4 | Character quality lock and an off switch for dynamic resolution | request | open |
| S1 | `Keep.ub` with schema, merge, limits; older saves keep working | world `profile` | open |
| S2 | Suspended descents and the live check | request | open |
| R1 | 150 art pages without bleeding, streamed per need | public/unbound/art | open |
| R2 | Character fidelity: size, foot line, mipmaps, edges | request | open |
| R3 | Media lock, provenance, desktop media rules | tools | open |
| R4 | Audit of every character path, automated guard, new preview sheets | request | open |
| V1 | Unit, integration, replay, save and browser tests | request | open |
| V2 | Performance measurement and captures | request | open |
| V3 | Production build, desktop build, documentation, reports | request | open |
