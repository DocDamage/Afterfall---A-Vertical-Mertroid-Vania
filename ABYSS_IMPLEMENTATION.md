# The Abyss: integration checklist

Source package: `../Abyss`, the cumulative edition of The Long Descent with the Living Hell foundation (kept unchanged). `../Descent` and `../The Long Descent - Living Hell.zip` stay archives and were not merged. Nothing of either was in the game before.
Native layer: `src/abyss` with its view (`src/view/abyss`), sound, page and save parts. The supplied files in `src/abyss/kit` and `src/view/abyss/kit` are copied byte for byte, and a test compares them with the package.
`route`, `scenes` and `save` are files `tests/abyss/<name>.test.ts`. A lane is one part of `npm run e2e`, which plays the real page with key presses.

## Rules of the integration

1. No frame, no second engine, no second loop. The layer composes around `src/unbound/hooks.ts`, the way every update composes around the one before.
2. The kit works out the world: ledges, liquids, set pieces, story. The game moves the courier and decides blows, wounds, enemies, rewards and saves.
3. A descent that began without the layer keeps its route and rules. Challenge modes, Quantum, practice and seeded chapters keep the older rooms.
4. Terrain, creatures and gates have one source each. Ledges come from the kit only, creatures from the bestiary only, guardians and Sanctuaries from the older rooms only.
5. Durable progress lives in `Keep.ab`, live state in `Sess.ab`. Saves use format 6 only when they hold one of them.

## Requirements

| Asked for | Where | Evidence |
| --- | --- | --- |
| 30,000 m as the continuous route of new expanded campaigns | `state`, `rooms`, `rows` | `route` "carries thirty thousand metres without a gap or an overlap", lanes `abfirst`, `abroute` |
| Surface above zero, last encounter on the 30,000 m support | `rooms` | `route`, `abyss:witness` legs 0 and 9 |
| Camera travels without a cut across streaming borders | `hooks`, view | lane `abroute` watches every picture of the first circle: 60 stretches, no jump, no curtain, no waiting for files |
| Discrete transitions only for secrets and bosses | `hooks` | lanes `abroute`, `abrooms`. The tale between two circles still covers the way out of a Sanctuary, as before |
| 63 set pieces, each answered in its own way | `tick` | `scenes`: all 54 and the nine great halls are answered with buttons |
| 76 seals, the act of each circle | `tick` | `route` "trials", lane `abseal` |
| Four planes | `tick` | `route` "planes", lane `abkeys` with keyboard and controller |
| Liquids, valves, shocks, moving ground | kit, `tick` | `route` "moving shelves", lane `abkeys`, random play |
| Creatures with the full rules of the game | `mobs` | the recorded descent fights them, random play |
| Guardians, Sanctuaries, story beats, loot, dens, secrets | `rooms`, `hooks` | `route` "guardians", "chapels and the older rooms", lanes `abrooms`, `limbo`, `nadir`, `reaper` |
| Challenge modes and Quantum | `registry` | `route` "older descents and choices", lanes `modes`, `ubmodes`, `quantum` |
| New art and motion in every circle, arenas and side rooms included | `src/view/abyss` | pictures of all set pieces, planes, rooms, seals and relics (`tools/abyss/places.ts`), looked at by eye |
| Controller, rebinding, prompts | `settings`, `words` | lane `abkeys`, `tests/unbound/keys.test.ts` |
| Sound of the kit with captions | `src/audio/abyss.ts` | `npm run assets` compares the files, lane `sound` for the mixer. How it sounds has not been judged by a person |
| Saves in the middle of the shaft | `save`, `store` | `save` in every circle, lane `abfirst`, random play with a reload in the middle, `npm run desktop:play` with real files |
| Legacy runs and replay rules | `store`, `registry` | `npm run replay`, `after:witness`, `living-witness --check`, lanes `older`, `abold` |
| A full route with real player inputs | `tools/abyss/witness.ts` | ten recordings, one descent of a new save from the bridge to the end of the story, about 62 minutes, input frames only |
| Reduced motion and clarity | view | lane `abcalm`, pictures with reduced motion and high contrast together |
| Frame times on this computer | | `docs/PERFORMANCE.md` |

## Decisions

- The last seal of a circle opens the ledge above its guardian. The arena stands at that depth, and the Sanctuary opens into the next circle.
- The old lesson, trial and vault of a circle lie behind its first chapel at local row 12, so their bell, cache, broker, dens and letters keep their places. The vault leads back to the ledge.
- A broken seal is kept in the save and is offered as a start. A defeat never costs more than the way since the last seal.
- What the kit works out with `Math.sin`, `Math.cos` and `Math.exp` is rounded to whole micrometres before the rules use it. These functions differ in the last digit between Edge and Node, and a recording could otherwise end in another state on another computer. Lane `abproof` plays the whole proof in the browser and compares the end of each leg.
- The pale paper around the painted organs was cleared in copies (`tools/abyss/art.mjs`). The package keeps its originals.
- An Echo in the shaft moves to the first room of its circle when the shaft is switched off.

## Found and fixed on the way

- After a visit to a hidden chapel the courier fell through the ledge in front of it. Found by the lane with real keys.
- The end state of a recording differed between Edge and Node in the liquids.
- The list of set pieces could not be walked with the arrow keys.
- An answered glyph lock below row 62 made the save unreadable, because its row was checked against the number of set pieces. Found by random play. Every test of the shaft now reads its state back as a save afterwards.
- The Windows program was packed without the files of the shaft, so play never began there. The web build did not show it. Found by the desktop test, and `tests/unbound/art.test.ts` now compares the package with the media list.
- The first fall from the bridge held up to 117 ms for single pictures. The pictures and the music of the first circle are now opened on the bridge, and the music of every later one in the Sanctuary before it. The pictures of a guardian are asked for four stretches above it.
- The game looked for the pictures of the next place by counting up, which is wrong at guardians, Sanctuaries and the old halls. `after()` in `state` now knows the way.
- The picture of a chosen set piece had no height.

## Open

- No person has played the shaft from start to finish. Difficulty, pacing and the balance of its creatures are a first setting.
- `Abyss/atlas-check.cjs` of the package fails on this computer with `state is not defined`. The other six checks of the package pass. It tests the standalone preview and not the game, and the file was left as supplied.
- The Windows installer of 1.4.0 is made and tested, but not signed and not gathered in `release/` with its checksum (`npm run release`).
- Not tried: a physical controller, a Steam Deck, a weaker computer, macOS and Linux.
