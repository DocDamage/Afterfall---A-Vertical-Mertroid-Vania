# Afterfall test results

Measured on 22 December 2026 with version 1.1.0 on one computer: Intel i7-1185G7, Iris Xe graphics, 16 GiB, Windows 11 Pro, Node 26.15, Microsoft Edge. "Finished build" means the files of `npm run build`, "package" the program made by `npm run desktop:build`.

## Release check
`npm run release:check` on the package built from the final source, in a clean checkout beside the game folder. All 16 checks passed in 309 seconds.

The play test had failed now and then before this. Most failures were the test program mishandling the pause that follows a long gap. Three were faults in the game and are fixed: a lost file read left a picture missing, the artwork error page could return after a successful retry, and a key pressed again right after a pause could stay dead. They are in `BUGS.md`.

| Check | Result |
|---|---|
| content | pass: content revision 3c4ea529f54fda029a26886d |
| assets | pass: every asset is present, unchanged and accounted for |
| lint | pass: lint and formatting are clean |
| types | pass |
| unit tests | pass: 350 tests in 24 files |
| texts | pass: 1462 texts, 0 shared keys |
| new recordings | pass: 66 recordings, 0 problems |
| recordings | pass: every recording ends in its stored state |
| random play | pass: 59 saves written and read, slowest read 13.1 ms |
| web build | pass |
| media copy | pass: 1241 media files in dist, 0 copied, 0 removed |
| play test | pass: 620 checks, 0 lanes with failures |
| soak | pass: 10 loops, process 504.3 → 502.5 MiB, script memory 13.5 → 14.0 MiB, page nodes 172 → 172, listeners 53 → 53, textures 388.1 → 388.1 MiB |
| versions | pass |
| Windows package | pass |
| desktop play | pass: 60 checks |

## Commands of the request
| Command | Result |
|---|---|
| `typecheck`, `lint`, `test`, `validate`, `assets`, `replay`, `e2e`, `soak`, `build`, `verify` | pass, each is part of the release check |
| `witness` | pass, a full new search found all 18 routes in 4 min 15 s. The stored recordings were kept |
| `chains` | pass, all 48 routes found again, stored results unchanged |
| `perf` | pass, one minute of the original recordings at 1920×1080: 16.7 / 16.9 / 17.0 ms per frame, 33.4 ms at most |
| `desktop:test` | pass, 13 of 13 for the program and 3 of 3 for the sound packer |
| `desktop:build` | pass, `Vertical Vania_1.1.0_x64-setup.exe`, 1,002 MB, unsigned. Version 1.0.0 was 1,217 MB |
| `desktop:play` | pass, part of the release check |

## What proves the expansion
| Subject | How | Result |
|---|---|---|
| Nine annexes, nine climbs, 40 floors, eight arenas | A search over the real rules found an input recording for each, from a save without upgrades. Each is replayed and must reach its goal | 66 of 66 |
| The same recordings at 30, 60 and 120 displayed frames a second and at 60% speed | `tests/after/frames.test.ts` | identical end states |
| Original game | 18 recordings of 1.0.0 | identical end states |
| Eight optional lessons | Search with starter equipment | 8 of 8 |
| Random play with saves and loads in between | `npm run after:fuzz` | 207 descents, 186,300 ticks, 59 saves written and read, no problem |
| 40 techniques, 132 ordered weapon pairs, 7 forms × 12 weapons | `tests/after/arms.test.ts`, `forms.test.ts` | pass |
| Seven events, ten modes, eight hidden guardians, three endings | `tests/after` | pass |
| Saves of 1.0.0 | Two saves written by 1.0.0 are opened, played on, compared and taken back. One is upgraded inside the packaged program | pass |
| Pages | Every page is opened, has unique rows, explains each refusal and takes the focus. Pictures at 100% and 150% text, in the longer test language and mirrored | pass |
| Real browser, by key presses | 21 lanes of `npm run e2e` | 620 checks, no lane fails |

Pictures of every room, weapon, form, guardian and page were made with `npm run after:capture` and `after:pages` at 1280×800, 1920×1080, 3440×1440 and 5120×1440 and inspected during development.

## Performance of the finished build
Frame times at normal speed over two minutes of Infinite Descent, medium quality:

| | 1280×800 | 1920×1080 | Budget |
|---|---|---|---|
| Frame interval, median / 95% / 99%, ms | 16.7 / 16.9 / 17.0 | 16.7 / 16.9 / 17.0 | 16.7 |
| Longest frame, ms | 83, in the first room | 67, in the first room | |
| Frames later than 20 ms | 1 of 7,182 | 1 of 7,182 | |
| Processor time per frame, median / 99%, ms | 0.70 / 1.30 | 0.70 / 1.40 | 14 |
| Simulation per frame, median / 99%, ms | 0.20 / 0.40 | 0.20 / 0.40 | 4 |
| Draw calls, most | 33 | 32 | |
| Texture memory, most | 206 MiB | 166 MiB | |

An earlier run on a nearly identical build had a first frame of 183 ms and 22 late frames of 7,110 at 1280×800.

Memory, measured before the last small fixes to file reading and keys:

| Run | Result |
|---|---|
| Infinite Descent for 30 minutes of play, 145 rooms down to loop 5, at four times speed | Whole program +0.7%, script +4.4%, page nodes −1.3%, listeners 0%, textures 0% between the settled first part and the last. The limit is 5%. The script part was the input recording, which now has a limit |
| 50 visits to the Station, 100 changes of place | Script +0.2%, page nodes, listeners and textures 0%. A change took 9 ms at the median and 1.4 s at most |

Before the expansion, ten minutes of the original game at 1920×1080 gave 16.7 / 16.9 / 17.0 ms, 66.5 ms at most, 0.50 ms of processor time at the median and 270 MiB of textures at most.

## Before integration
| Check | Result |
|---|---|
| Expansion package `npm test`, `check`, `bridge`, `production/verify.mjs` | pass: 13 tests, strict types, eight lessons load, 43 rigs, 753 clips, 5,294 frames, 88 stems, 190 effects |
| Base unit tests | 160 of 160 |
| Base recordings | 18 of 18 reproduce |
| Base play test on the finished build | 12 of 12 lanes, three times in a row |
| Base desktop program | 35 of 35 checks |

## Not tested
Play by people, a Steam Deck, a physical controller, macOS, Linux, a signed installer and any online service. `AFTERFALL_KNOWN_ISSUES.md` says what stands in for each.
