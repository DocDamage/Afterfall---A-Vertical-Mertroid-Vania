# Vertical Vania

A 2.5D vertical action game. A courier descends a bell-haunted well with one beat of silence. Version 1.2.0 includes the expansion **Afterfall** and its update, the **Living World**. This folder holds the whole product: source, supplied art and sound, tests, tools and the desktop shell.

## Run it

```powershell
npm ci
```
```powershell
npm run dev
```

Open the address it prints. Any key or button starts the sound.

| Action | Keyboard | Controller |
|---|---|---|
| Move, aim | Arrows or WASD | Left stick or D-pad |
| Jump, glide | Space | A |
| Attack | J or Z | X |
| Dash | Shift or K | RT |
| Grapple | L or C | RB |
| Super | Q | LT |
| Interact | E | Y |

With Afterfall, once its letter is accepted:

| Action | Keyboard | Controller |
|---|---|---|
| Change weapon | R | Right stick click |
| Take on a form | T | Left stick click |
| World ability | G | B |
| Finish a staggered enemy | F | Y |
| Weapon skill | V, or Grapple and Attack together | RB and X together |

With the Living World:

| Action | Keyboard | Controller |
|---|---|---|
| Quiet actions (tap), soft steps (hold) | B | From the map page, or any button you assign |

Everything can be rebound under Settings.

The **Living World** is on for new expanded campaigns. Its movement and each of its parts can be switched off under Settings → Living World.

**Afterfall** begins with a sealed letter beside the first Sanctuary bell, after the first guardian. A save that has finished the story also finds it on the title screen.

## Commands

| Command | What it does |
|---|---|
| `npm run dev`, `desktop:dev` | Browser or desktop development with reload |
| `npm run build` | Type check, web bundle and media in `dist/` |
| `npm run verify` | Types, lint, content, assets, unit tests, recordings, web build and a browser smoke test |
| `npm run release:check` | `verify` plus the whole play test, the soak, release asset rules, version and package checks |
| `npm test` | Unit, rules, route, chain, save, pack and menu tests |
| `npm run validate` | Content against the plan, room rules, pack fixtures and recordings |
| `npm run replay` | Replays the stored recordings, one recording, or compares two |
| `npm run assets`, `assets:release` | Presence, dimensions, references, fingerprints and origin of every asset |
| `npm run e2e` | Plays the real game in Edge with key presses. Add lane names to run only some, `--built` for the finished build |
| `npm run perf -- --minutes 10` | Frame, simulation, draw and texture measurements of recorded play |
| `npm run soak` | 100 simulated and 10 displayed Quantum loops with memory measurements |
| `npm run witness`, `chains` | Search again for the route and weapon-chain recordings after a rules or room change |
| `npm run after:witness`, `after:fuzz` | Checks the 66 recordings of the expansion, and plays random descents with saves in between |
| `node tools/living-witness.ts --check` | Checks the 20 recordings of the Living World, with and without its movement |
| `node tools/living-capture.ts OUT --only hub,iri` | Pictures of its places, gestures, encounters and pages |
| `node tools/previews.ts` | Records the watched combinations again after a change of rules |
| `npm run after:pages`, `after:capture` | Pictures of every expansion page, and of its rooms, weapons, forms and guardians |
| `node tools/after-perf.ts frames`, `memory`, `station` | Frame times, half an hour of Infinite Descent, and 50 visits to the Station |
| `npm run strings` | Collects every text a player can see |
| `npm run pack -- list` | Room packs: `list`, `scaffold ROOM OUT.json`, `export ROOM OUT.json`, `validate FILE.json` |
| `npm run desktop:test`, `desktop:build`, `desktop:play` | Tests of the desktop shell, the native package for this computer, and a play test of it |
| `node tools/release.mjs` | Collects packages, checksums and notes in `release/` |

The browser tools use the installed Microsoft Edge. Nothing here uploads anything.

## Web build

`npm run build` fills `dist/`. All addresses in it are relative, so the folder can be placed anywhere on a static web server. It does not work when `index.html` is opened directly as a file.

## Desktop build

`npm run desktop:build -- --bundles nsis` packs the sound without loss and makes the Windows installer in `src-tauri/target/release/bundle/nsis`. It needs Rust and the Visual Studio C++ build tools. The first build downloads crates and the NSIS packaging tool. `npm run desktop:play` then plays the finished program in a throwaway data folder. Set `VERTICAL_VANIA_DATA` to a full folder path to keep saves somewhere else.

macOS and Linux use the same command with `--bundles app` or `--bundles appimage` on their own systems. `.github/workflows/build.yml` describes all four targets. It has not been run.

## Layout

| Folder | Owns |
|---|---|
| `src/content` | Catalog, rooms, techniques, story text and their validation |
| `src/sim` | The 120 Hz deterministic rules |
| `src/world` | Routes, room geometry, pack checks and the route search |
| `src/meta` | Shops, relics, Echo, summaries and other commands |
| `src/input`, `src/save` | Devices and recordings, durable storage |
| `src/view`, `src/audio`, `src/ui` | Drawing, sound, menus and status display |
| `src/afterfall` | Rules, places, guardians, events and modes of the expansion |
| `src/living` | Rules, places, encounters and achievements of the Living World |
| `src/app` | Connects the parts |
| `src-tauri` | Desktop window, save files and read-only media |
| `public` | Supplied art and sound. Treated as read-only |

`npm run lint` enforces which folder may import which.

## Without the expansion

```powershell
$env:VITE_AFTERFALL = 'off'; npm run build; Remove-Item Env:VITE_AFTERFALL
```

This makes a build of the original game alone. It opens the copy that is kept of every save from before Afterfall and leaves newer saves untouched. The git tag `base-1.0.0` holds the source from before the expansion.

## Room packs

The game brings one pack of eight alternative lessons, switched off. A pack is one JSON file with up to 16 alternative lessons and trials for circles II to IX. `tools/room-pack.schema.json` describes it for editors.

```powershell
npm run pack -- scaffold lust.lesson my-room.json
```
```powershell
npm run pack -- validate my-room.json
```

Import it in the game under Settings.

## Toolchain used

| Tool | Version |
|---|---|
| Node | 26.15.0 |
| TypeScript | 6.0.3 |
| Vite, Vitest | 8.4.5, 5.1.2 |
| Three.js, Rapier 2D, Zod | 0.188.0, 0.21.0, 4.6.7 |
| Tauri CLI, API | 2.13.1, 2.13.0 |
| Rust | 1.100.1 |
| Windows | 11 Pro, x64, Visual Studio 18 build tools |

## More

`LIVING_IMPLEMENTATION.md` every requirement of the Living World with its evidence. For Afterfall: `AFTERFALL_IMPLEMENTATION.md` every requirement of the expansion with its evidence, `AFTERFALL_PROGRESS.md`, `AFTERFALL_TEST_RESULTS.md`, `AFTERFALL_KNOWN_ISSUES.md`, `AFTERFALL_FILES.md`, `PROGRESS.md` status by task, `TEST_RESULTS.md` evidence and what is still pending, `DECISIONS.md` choices, `BUGS.md` faults, `RELEASE_NOTES.md` installation, saves and known issues.
