# Vertical Vania

A 2.5D vertical action game. A courier descends a bell-haunted well with one beat of silence. Version 1.4.0 includes the expansion **Afterfall** and its updates, the **Living World**, **Unbound** and the **Abyss**. Git holds the source, tests, tools and desktop shell. The licensed media stays in a separate private snapshot.

Select **New campaign** for the 30,000-metre shaft. Visit the western landmark and defeat the eastern warden in each circle, then descend through the guardian gate. [The campaign guide](OUTER_ROADS.md) covers the first loop, controls and save rooms. Continue keeps the rules of an older descent.

The [director’s cut guide](DIRECTORS_CUT.md) covers the new outer roads, weapon techniques, letters and alternate ending. See [the controls](OUTER_ROADS.md) and [artwork notes](docs/DIRECTOR_ART.md) for more.

## Restoring game media

Keep the private .vvmedia snapshot beside the checkout. Run `npm run media:restore` before the first build, or pass its location with `npm run media:restore -- "path/to/snapshot.vvmedia"`. Node reads the index in tools/assets.lock.json, checks the byte length and SHA-256 of every file and refuses to replace changed files. A second restore verifies the existing tree. Run `npm run assets:release` after installing dependencies.

To capture a new approved media revision, update the lock, review the provenance and run `npm run media:save`. Back up the matching snapshot and Git revision together in private storage. Never publish the snapshot. CI needs an access-controlled HTTPS download in the VV_MEDIA_URL repository secret. Only run media builds in a trusted checkout. Forks without credentials cannot restore private media.

## Run it

```powershell
npm ci
```
```powershell
npm run dev
```

Open the address it prints. Any key or button starts the sound.

To play the finished build instead of the development version:

```powershell
npm run build
```
```powershell
npm run preview
```

On Windows the installer in `src-tauri/target/release/bundle/nsis` needs none of this. See **Desktop build**.

| Action | Keyboard | Controller |
|---|---|---|
| Move, aim | Arrows or WASD | Left stick or D-pad |
| Jump, glide | Space | A |
| Second jump | Space again in the air | A again in the air |
| Attack | J or Z | X |
| Dash | Shift or K | RT |
| Grapple | L or C | RB |
| Super | Q | LB and Y |
| Interact | E | D-pad up |
| Backstep | Left Ctrl or Comma | B |
| Inspect loadout | Tab | Flick right stick down |
| Map | M | View |

With Afterfall active

| Action | Keyboard | Controller |
|---|---|---|
| Change weapon | R | Right stick click |
| Take on a form | T | Left stick click |
| World ability | G | LB and RB |
| Hidden technique | Hold G and press J | Hold both bumpers and press X |
| Finish a staggered enemy | F | D-pad up |
| Weapon skill, weapons 5 to 12 | V, or Grapple and Attack together | RB and X together |

With the Living World:

| Action | Keyboard | Controller |
|---|---|---|
| Quiet actions (tap), soft steps (hold) | B | LB and D-pad right |
| Photo mode | F8 | LB and Menu |

With Unbound:

| Action | Keyboard | Controller |
|---|---|---|
| Heavy attack, hold to charge | U | Y |
| Weapon art | X | LB and X |
| Traversal technique | I | LB and A |
| Next traversal technique | O | LB and B |
| Overdrive | N | LB and LT |
| Form finisher | Y | LB and right stick click |
| Guardian power | P | LB and RT |
| Form step | Left Ctrl or Comma | B |
| Guard and parry | H | LT |

With the Abyss:

| Action | Keyboard | Controller |
|---|---|---|
| Cross to the nearer plane | 1 | LB and D-pad up |
| Cross to the farther plane | 2 | LB and D-pad down |
| Turn the valve | 3 | LB and D-pad left |

With any weapon, aim and tap Grapple to pull, or hold to swing. Steer left and right, reel with Up and Down, and jump to launch from the swing. After release you can catch another ring in a quarter second. These controls are the defaults for new players. Existing layouts stay with their saves.

With the Styx Chain-Whip, tap X or J to crack the chain. Aim with the stick, D-pad or movement keys. You can strike diagonally, sweep low on the ground or lash straight down in midair. Hold through the crack to let the chain hang. Steer to swing it into enemies and break fragile shots. A loose chain deals lighter damage and does not earn extra Soul. Hold an upward strike at a grapple ring to catch it, swing left or right, and climb or descend with Up or Down. Release to carry momentum or jump off. Hold Y or U for a charged attack.

The first four weapons have four more moves on the attack button: a second and a third stroke in the air, a heavy end to a string on the ground, and a stroke right after a wall kick. The move list under Practice shows every move of the weapon in hand.

Press **View** or **M** for the map. Pan with the stick, D-pad or arrows. Use LT / RT or − / + to zoom and A or Enter to centre. Mark a ledge with X. Use Menu or G for the regional view and RB or R for travel.

The two sides of each circle branch from the shaft at different heights. Strike the western mechanism and defeat the eastern warden in either order. The pause screen tracks both objectives. Optional courts, hidden chambers, letters and bridges reward detours.

Step through a red arch to save at a chapel. The bridge is your first save and sanctuaries after guardians are safe too. Death restores the entire last save, including the equipment, experience and map you had then. **System → Return to title** lets you continue from where you left off without moving that checkpoint.

Hold down in the air to fall. Release down before pressing Jump for a second jump.

Everything can be rebound under Settings.

The **Living World** is on for new expanded campaigns. Its movement and each of its parts can be switched off under Settings → Living World.

**Unbound** is on for new expanded campaigns and has its own page under Settings. It needs no menu to begin: the first inscription hangs near the lesson of the first circle. A descent that was started without it finishes under its old rules.

The **Abyss** makes the descent of new expanded campaigns one shaft of thirty thousand metres. The switch **The long shaft** under Settings → Unbound brings the older rooms back. Challenge modes and Quantum are unchanged, and a descent that is under way keeps its route.

**The couriers' school** walks a new player through everything in nine halls: running and both jumps, dashes and walls, the rope, every kind of blow, machines, falling and the planes, water and gravity, the map and the quiet actions, and three opponents at the end. A new save is asked about it before the bridge. Every hall can be left at any time, single exercises can be skipped, and the title opens each hall again. Nothing in it touches the save.

**The soundtrack** has forty more pieces. One piece plays at a time and gives way to the next as danger grows, passes or the place changes. Settings → Sound brings the original score back.

In a fresh campaign, open Equipment on the bridge to change traveller or equip the Styx Chain-Whip.

## Commands

| Command | What it does |
|---|---|
| `npm run dev`, `desktop:dev` | Browser or desktop development with reload |
| `node --expose-gc tools/abyss/memory.ts` | Replay all ten legs in one process and measure retained heap and save size |
| `npm run build` | Type check, web bundle and media in `dist/` |
| `npm run verify` | Types, lint, content, assets, unit tests, recordings, web build and a browser smoke test |
| `npm run release:check` | `verify` plus the whole play test, the soak, release asset rules, version and package checks |
| `npm test` | Unit, rules, route, chain, save, pack and menu tests |
| `npm run validate` | Content against the plan, room rules, pack fixtures and recordings |
| `npm run replay` | Replays the stored recordings, one recording, or compares two |
| `npm run assets`, `assets:release` | Presence, dimensions, references, fingerprints and origin of every asset |
| `npm run e2e` | Plays the real game in Edge with key presses. Add lane names to run only some, `--built` for the finished build |
| `node tools/ost.mjs`, `node tools/ost-check.ts` | Brings the forty pieces from `OST/` into `public/ost`, and listens in Edge whether they fade into each other as they should |
| `node tools/road/school.ts` | Walks through the starter area in Edge, from the first question to the last hall |
| `npm run perf -- --minutes 10` | Frame, simulation, draw and texture measurements of recorded play |
| `npm run soak` | 100 simulated and 10 displayed Quantum loops with memory measurements |
| `npm run witness`, `chains` | Search again for the route and weapon-chain recordings after a rules or room change |
| `npm run after:witness`, `after:fuzz` | Checks the 66 recordings of the expansion, and plays random descents with saves in between |
| `node tools/living-witness.ts --check` | Checks the 20 recordings of the Living World, with and without its movement |
| `node tools/living-capture.ts OUT --only hub,iri` | Pictures of its places, gestures, encounters and pages |
| `node tools/unbound-fuzz.ts all 7` | Random play through the Unbound layer with any seed. Checks numbers, bounds and saves |
| `node tools/unbound-capture.ts OUT --only arms,moves,foes` | Pictures of weapons, techniques, forms, creatures, guardians, rooms and home |
| `node tools/fidelity.ts` | Measures how close a drawn figure comes to its painted source |
| `npm run abyss:witness` | Checks the recorded descent from the surface to 30,000 m, played with input frames only. `node tools/abyss/witness.ts` searches it again after a change of rules, `--renew` plays the same presses under the new ones |
| `npm run abyss:fuzz -- 7` | Random play in every circle of the shaft with a reload in the middle |
| `npm run abyss:capture -- OUT --legs 0,4` | Pictures along the recorded descent. `node tools/abyss/places.ts OUT` takes every set piece, room and seal |
| `node tools/perf.ts --abyss` | Frame times in four parts of every circle of the shaft |
| `node tools/road/campaign.ts --check`, `ui.ts`, `strain.ts` | Checks of the four-hour descent. All of its tools are listed in [its guide](docs/THE_LONG_ROAD.md#checks) |
| `node tools/road/descent.ts` | Replays a fresh nine-circle campaign with a virtual gamepad and checks saves, collectibles, guardian phases and the ending. See the [controller playtest](CONTROLLER_PLAYTEST.md). |
| `node tools/road/pad.ts` | Checks controller polling, movement, the map and pause menus in a separate Edge profile |
| `node tools/road/times.ts FOLDER` | Reads the diaries in exported saves of testers and compares them with the plan |
| `node tools/perf.ts --road` | Frame times on every stretch and giant of the long road |
| `node tools/perf.ts --unbound` | Frame times of recorded Unbound fights, guardians and routes |
| `node tools/sheets.mjs`, `node tools/gallery.mjs` | Makes `docs/previews` and `docs/screenshots` again |
| `node tools/previews.ts` | Records the watched combinations again after a change of rules |
| `npm run after:pages`, `after:capture` | Pictures of every expansion page, and of its rooms, weapons, forms and guardians |
| `node tools/after-perf.ts frames`, `memory`, `station` | Frame times, half an hour of Infinite Descent, and 50 visits to the Station |
| `npm run strings` | Collects every text a player can see |
| `npm run pack -- list` | Room packs: `list`, `scaffold ROOM OUT.json`, `export ROOM OUT.json`, `validate FILE.json` |
| `npm run desktop:test`, `desktop:build`, `desktop:play` | Tests of the desktop shell, the native package for this computer, and a play test of it |
| `node tools/clean.mjs` | Setup, first start, desktop test, update and uninstall in Windows Sandbox, a throwaway Windows that never had the game |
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
| `src/unbound` | Rules, weapons, traversal, creatures, rooms and modes of Unbound |
| `src/abyss` | Rules, route, seals, creatures and rooms of the shaft. `kit` holds the supplied files unchanged |
| `docs` | Art audit, performance, preview sheets and screenshots |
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

`ABYSS_IMPLEMENTATION.md` every requirement of the Abyss with its evidence and what is open. `UNBOUND_REPORT.md` what the Unbound update brought, how complete each part is and what is open. `UNBOUND_IMPLEMENTATION.md` its checklist with evidence. `docs/CHARACTER_ART.md` the audit of every figure. `docs/PERFORMANCE.md` measurements. `LIVING_IMPLEMENTATION.md` every requirement of the Living World with its evidence. For Afterfall: `AFTERFALL_IMPLEMENTATION.md` every requirement of the expansion with its evidence, `AFTERFALL_PROGRESS.md`, `AFTERFALL_TEST_RESULTS.md`, `AFTERFALL_KNOWN_ISSUES.md`, `AFTERFALL_FILES.md`, `PROGRESS.md` status by task, `TEST_RESULTS.md` evidence and what is still pending, `DECISIONS.md` choices, `BUGS.md` faults, `RELEASE_NOTES.md` installation, saves and known issues.
