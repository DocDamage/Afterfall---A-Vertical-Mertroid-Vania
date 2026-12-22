# Afterfall progress

Branch `afterfall` in the local git repository of `game/`. Tag `base-1.0.0` is the base game before any expansion work. `public/` is not in git; `tools/assets.lock.json` holds its fingerprints.

## Design
- `G.af` holds everything new and is absent in classic play, so classic recordings and saves stay byte-identical.
- Extended content `X` is the base content plus decoded expansion rooms, worlds, weapons, moves and bosses with its own revision.
- Side rooms use reserved ordinals and a return stack in `G.af`. Expanded Quantum is marked by `run.route = ['expanded']`.
- New weapons use the one existing attack stepper with 40 extra move records.
- Hidden guardians live in `run.boss` and are stepped by `src/afterfall/bosses.ts`.
- Challenge modes run on a cloned state in their own save namespace. Only titles, records and discoveries come back.

## Next
See the first row that is not implemented in `AFTERFALL_IMPLEMENTATION.md`.
