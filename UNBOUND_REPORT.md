# The Unbound Update in Vertical Vania 1.3.0

The package `../Unbound` is part of the game now. It runs in the game's own simulation, drawing, sound, menus and saves. There is no frame, second window or second engine. Item by item with evidence: `UNBOUND_IMPLEMENTATION.md`.

## What was added

| Area | In the game | Where a player finds it |
| --- | --- | --- |
| Weapons | 24 families, 12 of them hidden relics, 25 techniques each | Nine undercrofts, the depths of Quantum, the Station, and the Red Scarf at the first door |
| Combinations | 66 named pairs, an answer for all 276 | Swap in the middle of a string. Listed under Arsenal → Pairs |
| Traversal | 16 techniques, chained into attacks | Inscriptions near the lesson of each circle |
| Forms | The seven known ones and Unbound, each with a step, a finisher and mastery | Forms page. The eighth after mastery of the seven |
| Creatures | 78 species, 18 minibosses, 9 hunters, 9 legends | Circles, Quantum, annexes, dens, inscriptions, and stars in the right weather |
| Guardians | 22 with three parts that break, more attacks in the last form, a power each, rematches | Their places in the story, Quantum and behind the seals |
| Places | 11 undercrofts, 18 dens, 11 hidden routes, passages between them, home | Murals, brass walls, small doors |
| Challenges | The 88 Letters, Survival, Traversal Trial, Weapon Challenge, Flawless, Eclipse, Letter of the Day, story chapters | Challenge board |
| Practice | Every weapon, technique, creature already met, den and guardian. Playback of your own inputs, list of every blow | Pause page of the practice ring |
| Sound | 15 arrangements in two layers, 245 effects with captions | Everywhere, under the existing volume settings |
| Pages | Arsenal, traversal, forms, powers, codex, wardrobe, home, options | Station, pause page, home |

## The four milestones

| Milestone | Items | State |
| --- | --- | --- |
| 1 Weapons, techniques, traversal, forms | 14 | All implemented and tested |
| 2 Creatures and guardians | 8 | All implemented and tested |
| 3 Places, secrets, home, challenges | 12 | All implemented and tested |
| 4 Sound, pages, saves, performance, proof | 15 | All implemented. Listening, a physical controller and human play are open |

## How complete it is

**Fully implemented**: every weapon, technique, pair, traversal technique, form, power, species, guardian, room, challenge, page, sound and save rule of the package's registries works in normal play and has an automated test.

**Implemented with a limit that you can see**

- **Animation.** The 600 techniques are 600 different rules, not 600 different animations. Every weapon has twelve drawings. Techniques differ by the order of the drawings, timing, body movement, light, range and effect. Creatures and the last forms of guardians have four drawings each.
- **Creature behaviour.** 114 creatures combine 23 behaviours with ten traits. No two of one chapter fight alike, but relatives in different chapters share building blocks.
- **Places.** Undercrofts, dens and hidden routes use the paintings of their circle with their own layouts. The package holds three new paintings, not one for every place.
- **Pairs without a name** share one finisher whose damage, reach and effect follow both weapons.
- **Seeded contests** keep the earlier rules on purpose.

**Not done or not proved**

- Nobody has played this version from start to finish. Recorded and random inputs prove that rooms can be cleared and nothing breaks. They say nothing about difficulty, pacing or fun, so the balance is a first setting.
- Nobody has listened to the new sound. Levels, loops, layers and missing files were checked by measurement.
- No physical controller, Steam Deck, macOS or Linux computer was tried. The installer is not signed.
- The artwork gaps are listed in `docs/CHARACTER_ART.md`.
- Heaven is not part of this version, as asked.

## Saves

- Saves of 1.0.0, 1.1.0 and 1.2.0 open. Their progress, equipment and unfinished descent stay as they were.
- A descent that is under way keeps its old rules to the last value. The next one has Unbound.
- The save from before is kept beside the new one: **Save slots → Older copies → Save from before Unbound**.
- An older version calls a 1.3.0 save newer and leaves it alone.
- Damaged records are refused, never guessed.
- Proof: `tests/unbound/save.test.ts`, all recordings of the three earlier versions, and random descents that are stored and continued in the middle.

## Where to read on

| Subject | File |
| --- | --- |
| Checklist with evidence | `UNBOUND_IMPLEMENTATION.md` |
| Every character path, fidelity, artwork gaps | `docs/CHARACTER_ART.md` |
| Frame times and memory | `docs/PERFORMANCE.md` |
| Test results | `TEST_RESULTS.md` |
| Pictures | `docs/previews`, `docs/screenshots` |
| Starting and building the game | `README.md` |
| Choices that differ from the package | `DECISIONS.md`, section Unbound |
| Faults found and fixed | `BUGS.md` |
