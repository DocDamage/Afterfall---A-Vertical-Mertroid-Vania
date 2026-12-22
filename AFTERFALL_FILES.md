# Files of Afterfall

Compared with the tag `base-1.0.0`: 152 files added, 65 changed, none removed. Nothing in `Plan/`, `Art Direction/`, `Afterfall/` or among the original art and sound was changed.

## Added

### Rules of the expansion
| File | Lines | Purpose |
|---|---|---|
| `src/afterfall/arms.ts` | 822 | Eight weapons, swaps, skills, Supers, executions, Style |
| `src/afterfall/bosses.ts` | 256 | Eight hidden guardians |
| `src/afterfall/commands.ts` | 314 | Everything a page can ask for |
| `src/afterfall/drill.ts` | 53 | Practice figures |
| `src/afterfall/events.ts` | 376 | Seven events |
| `src/afterfall/floors.ts` | 531 | Ten Quantum worlds |
| `src/afterfall/hooks.ts` | 600 | Joins the expansion to the original rules |
| `src/afterfall/kit/combat.ts` | 42 | Supplied, unchanged |
| `src/afterfall/kit/content.json` | 910 | Supplied, unchanged |
| `src/afterfall/kit/fields.ts` | 110 | Supplied, unchanged |
| `src/afterfall/kit/records.ts` | 33 | Supplied, unchanged |
| `src/afterfall/kit/rooms.ts` | 62 | Supplied, unchanged |
| `src/afterfall/kit/rules.ts` | 164 | Supplied, unchanged |
| `src/afterfall/looks.ts` | 22 | Names of places for drawing and sound |
| `src/afterfall/modes.ts` | 591 | Ten modes and practice |
| `src/afterfall/pocket.ts` | 172 | Side rooms and the way back |
| `src/afterfall/powers.ts` | 363 | Nine annex abilities and puzzles, ability costs |
| `src/afterfall/registry.ts` | 240 | Strict reading and joining of the content |
| `src/afterfall/release.ts` | 26 | Bindings to the finished exports |
| `src/afterfall/save.ts` | 131 | Shape and checks of the new save parts |
| `src/afterfall/state.ts` | 100 | Fresh state and small helpers |
| `src/afterfall/station.ts` | 137 | The Last Station |
| `src/afterfall/types.ts` | 285 | Types |
| `src/afterfall/words.ts` | 224 | Story, names and messages |

### Program
| File | Lines | Purpose |
|---|---|---|
| `src-tauri/src/wave.rs` | 500 | Unpacks sound in the desktop program |
| `src/app/after.ts` | 690 | Runs the expansion inside the program |
| `src/app/guide.ts` | 33 | Follows a practice route |
| `src/audio/after.ts` | 314 | Expansion music, effects, captions |
| `src/audio/afterfall.d.ts` | 29 | Types for the supplied file |
| `src/audio/afterfall.js` | 145 | Supplied, unchanged |
| `src/audio/jukebox.ts` | 151 | Music room |
| `src/save/cloud.ts` | 84 | Optional cloud copies |
| `src/sim/hooks.ts` | 75 | Places where the rules may be extended |
| `src/ui/after.ts` | 1180 | Pages of the expansion |
| `src/ui/extra.ts` | 219 | Extra status display |
| `src/ui/locale.ts` | 62 | Languages and direction |
| `src/view/after.ts` | 1663 | Draws expansion rooms, foes and effects |
| `src/view/animation.d.ts` | 23 | Types for the supplied file |
| `src/view/animation.js` | 140 | Supplied, unchanged |
| `src/view/atlas-pack.ts` | 114 | Joins motion pages for the graphics card |
| `src/view/atlas.ts` | 164 | Loads and releases motion pages |
| `src/view/atlas.worker.ts` | 11 | The same work beside the main thread |
| `src/view/cinema.ts` | 130 | Story panels and conversations |
| `src/view/fetch.ts` | 12 | Reads a supplied file again when the first read fails |
| `src/view/furniture.ts` | 592 | Painted furniture |
| `src/view/looks.ts` | 26 | Weapon and form appearance |
| `src/view/story.d.ts` | 11 | Types for the supplied file |
| `src/view/story.js` | 62 | Supplied, unchanged |
| `src/view/traces.ts` | 115 | Dust, footprints, ripples and marks |

### Tests
| File | Lines | Purpose |
|---|---|---|
| `tests/after/arms.test.ts` | 263 | Tests |
| `tests/after/cloud.ts` | 44 | Tests |
| `tests/after/events.test.ts` | 191 | Tests |
| `tests/after/fetch.test.ts` | 30 | Tests |
| `tests/after/files.test.ts` | 175 | Tests |
| `tests/after/forms.test.ts` | 150 | Tests |
| `tests/after/frames.test.ts` | 61 | Tests |
| `tests/after/lessons.test.ts` | 21 | Tests |
| `tests/after/menus.test.ts` | 296 | Tests |
| `tests/after/modes.test.ts` | 249 | Tests |
| `tests/after/player.test.ts` | 163 | Tests |
| `tests/after/quantum.test.ts` | 193 | Tests |
| `tests/after/save.test.ts` | 282 | Tests |
| `tests/after/sound.test.ts` | 91 | Tests |
| `tests/after/story.test.ts` | 188 | Tests |
| `tests/after/util.ts` | 142 | Tests |

### Tools
| File | Lines | Purpose |
|---|---|---|
| `tools/after-capture.ts` | 216 | Pictures of rooms, weapons, forms and guardians |
| `tools/after-fuzz.ts` | 259 | Random descents with saves in between |
| `tools/after-pages.ts` | 143 | Pictures of every page |
| `tools/after-perf.ts` | 244 | Frame time and memory measurements |
| `tools/after-pilot.entry.ts` | 5 | Browser half of the same tool |
| `tools/after-pilot.ts` | 58 | Plays recordings in the browser |
| `tools/after-witness.ts` | 477 | Finds and checks the 66 recordings |
| `tools/e2e.after.ts` | 340 | Scripted play of the expansion |
| `tools/fixtures/saves/base-1.0.0-quantum.json` | 1 | Save written by version 1.0.0 |
| `tools/fixtures/saves/base-1.0.0-rest.json` | 1 | Save written by version 1.0.0 |
| `tools/packed.mjs` | 18 | Packs sound for the desktop program |
| `tools/packer/Cargo.lock` | 7 | Part of the sound packer |
| `tools/packer/Cargo.toml` | 9 | Part of the sound packer |
| `tools/packer/rustfmt.toml` | 1 | Part of the sound packer |
| `tools/packer/src/main.rs` | 106 | Part of the sound packer |
| `tools/strings.ts` | 60 | Collects all texts |

### Documents
| File | Lines | Purpose |
|---|---|---|
| `AFTERFALL_FILES.md` | 185 | This delivery |
| `AFTERFALL_IMPLEMENTATION.md` | 100 | This delivery |
| `AFTERFALL_KNOWN_ISSUES.md` | 23 | This delivery |
| `AFTERFALL_PROGRESS.md` | 40 | This delivery |
| `AFTERFALL_TEST_RESULTS.md` | 90 | This delivery |

### Recordings
66 files in `tools/fixtures/after/`: nine annexes, nine climbs, 40 floors and eight arenas.

### Art and sound
`public/afterfall/` is an exact copy of the supplied exports. It is not in git. `tools/assets.lock.json` holds the fingerprint and `tools/assets.origin.json` the origin of every file.

## Changed
| File | Added | Removed |
|---|---|---|
| `.github/workflows/build.yml` | 1 | 1 |
| `.gitignore` | 2 | 0 |
| `.prettierignore` | 20 | 14 |
| `BUGS.md` | 38 | 22 |
| `CHANGELOG.md` | 18 | 0 |
| `DECISIONS.md` | 63 | 42 |
| `PROGRESS.md` | 16 | 14 |
| `README.md` | 31 | 6 |
| `RELEASE_NOTES.md` | 15 | 6 |
| `TEST_RESULTS.md` | 8 | 4 |
| `eslint.config.js` | 18 | 2 |
| `package-lock.json` | 2 | 2 |
| `package.json` | 9 | 3 |
| `src-tauri/Cargo.lock` | 1 | 1 |
| `src-tauri/Cargo.toml` | 1 | 1 |
| `src-tauri/src/main.rs` | 39 | 0 |
| `src-tauri/src/media.rs` | 31 | 1 |
| `src-tauri/tauri.conf.json` | 13 | 3 |
| `src/app/app.ts` | 273 | 68 |
| `src/app/platform.ts` | 18 | 8 |
| `src/app/settings.ts` | 131 | 41 |
| `src/audio/director.ts` | 101 | 8 |
| `src/content/load.ts` | 4 | 0 |
| `src/content/schema.ts` | 4 | 1 |
| `src/input/devices.ts` | 69 | 13 |
| `src/input/frame.ts` | 8 | 2 |
| `src/input/trace.ts` | 16 | 1 |
| `src/meta/commands.ts` | 27 | 9 |
| `src/meta/profile.ts` | 4 | 0 |
| `src/save/envelope.ts` | 83 | 11 |
| `src/save/shape.ts` | 20 | 3 |
| `src/save/store.ts` | 125 | 26 |
| `src/sim/boss.ts` | 3 | 0 |
| `src/sim/combat.ts` | 22 | 7 |
| `src/sim/foes.ts` | 1 | 0 |
| `src/sim/kit.ts` | 6 | 1 |
| `src/sim/player.ts` | 10 | 0 |
| `src/sim/rooms.ts` | 15 | 5 |
| `src/sim/shots.ts` | 1 | 0 |
| `src/sim/stats.ts` | 3 | 1 |
| `src/sim/step.ts` | 17 | 6 |
| `src/sim/types.ts` | 13 | 5 |
| `src/ui/dom.ts` | 8 | 4 |
| `src/ui/hud.ts` | 53 | 16 |
| `src/ui/screens.ts` | 272 | 58 |
| `src/ui/style.css` | 390 | 12 |
| `src/ui/text.ts` | 4 | 2 |
| `src/view/anim.ts` | 1 | 1 |
| `src/view/assets.ts` | 70 | 34 |
| `src/view/scene.ts` | 255 | 89 |
| `src/world/prover.ts` | 16 | 6 |
| `src/world/route.ts` | 2 | 0 |
| `tests/input.test.ts` | 11 | 0 |
| `tools/assets.lock.json` | 4548 | 0 |
| `tools/assets.origin.json` | 4 | 0 |
| `tools/assets.ts` | 49 | 1 |
| `tools/chains.ts` | 5 | 5 |
| `tools/desktop.ts` | 55 | 3 |
| `tools/e2e.ts` | 21 | 22 |
| `tools/lane.ts` | 46 | 7 |
| `tools/media.mjs` | 3 | 1 |
| `tools/room-pack.schema.json` | 42 | 6 |
| `tools/soak.view.ts` | 1 | 1 |
| `tools/verify.mjs` | 6 | 1 |
| `vite.config.ts` | 3 | 1 |
