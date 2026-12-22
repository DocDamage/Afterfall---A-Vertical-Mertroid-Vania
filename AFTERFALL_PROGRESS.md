# Afterfall progress

All milestones are built and joined to the game. What each requirement rests on is in `AFTERFALL_IMPLEMENTATION.md`, results are in `AFTERFALL_TEST_RESULTS.md`, limits in `AFTERFALL_KNOWN_ISSUES.md`.

Branch `afterfall` in the local git repository of `game/`. Tag `base-1.0.0` is the base game before any expansion work. `public/` is not in git; `tools/assets.lock.json` holds its fingerprints. Nothing has been pushed or published.

## Milestones
| Milestone | State |
|---|---|
| Baseline, branch, rollback point | done |
| Decoder, registry, revision, build switch | done |
| Save format 3, upgrade, snapshots, cloud interface | done, no cloud provider connected |
| Limbo annex, letter and rescue, then the eight other branches | done |
| The Last Station and its facilities | done |
| Eight weapons, 40 techniques, swaps, Style, executions, mastery | done |
| Seven forms | done |
| Ten Quantum worlds, 40 floors, eight hidden guardians | done |
| Seven events | done |
| Ten modes, practice, records, photo, ghost | done |
| Art, motion, conversations, three endings | done |
| Music, sound, captions, vibration | done |
| Controls, assistance, text size, contrast, language tests | done |
| Web build and Windows package | done, unsigned |
| Players, Steam Deck, macOS, Linux | not available here |

## Design
- `G.af` holds everything lasting and `G.run.af` everything of one descent. Both are absent in classic play, so classic recordings and saves stay identical to 1.0.0.
- Extended content is the base content plus decoded expansion rooms, worlds, weapons, moves and guardians with its own revision. A run keeps the revision it began with.
- The rules call the expansion through `src/sim/hooks.ts`. The base folders never import `src/afterfall`.
- Side rooms use ordinals from 2,000,000 and a return stack with at most two parents. Expanded Quantum is marked by `run.route = ['expanded']`.
- New weapons use the one existing attack stepper with 40 extra move records.
- Hidden guardians live in `run.boss` and are stepped by `src/afterfall/bosses.ts`.
- Challenge modes run on a cloned state in their own part of the save. Only titles, records and discoveries come back.
- Pages, art and sound of a place load when the place is near and are released afterwards.

## Continue from here
1. `npm run verify` shows the state of everything automatic in about a minute.
2. After a change to rules or rooms run `node tools/after-witness.ts --refresh`, which keeps each recording that still reaches its goal, and search again for the rest with `node tools/after-witness.ts PART`.
3. After a change to source run `npm run desktop:build -- --bundles nsis`, then `npm run release:check`.
4. Open work needs people or hardware. It is listed in `AFTERFALL_KNOWN_ISSUES.md`.
