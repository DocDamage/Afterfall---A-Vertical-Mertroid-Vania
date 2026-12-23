# Verification of the UI, effects and Abyss update

The tested source is commit `80d737c` on Windows. The build is suitable for playtesting. The browser memory check is still open.

| Check | Observed result |
| --- | --- |
| Source verification | All 16 groups passed, including recorded play, randomized play, saves, content and browser smoke tests |
| Unit suite | 1,236 tests across 52 files passed |
| Final web build | 372 checks passed across first, pad, pages, sound, abfirst, abold, abseal, abcalm and abkeys |
| Windows | Three packer tests, 13 Rust tests and 69 checks on the extracted NSIS application passed |
| Private media | Restored and rechecked 3,070 files in a clean directory. Offline npm ci, asset validation and shell compilation passed with an archive of the commit |
| Missing permissions | With both permissions disabled in the temporary copy, release validation rejected both packs |
| Continuous descent | All ten consecutive states matched through tick 447,592. Retained simulation heap ranged from 21.74 to 25.33 MiB |
| Quantum simulation | 100 loops, 103,200 ticks. Heap went from 15.0 to 15.3 MiB |
| Quantum browser soak | Failed the process growth limit. See below |

The original opening test hid movement timeouts. The first replacement found the closed seal and later missed a timed drop under load. The final test strikes the two bells, waits for control to return, holds down and jump until the courier falls, and verifies the next landing and restart. Four browser lanes reported 18 stalls in total while running concurrently with other jobs. These runs do not establish a normal frame rate.

## Browser memory

Run the following from the game directory after dependency installation and media restoration.

~~~powershell
npm run build
node tools/soak.ts --view 10 --built
node --expose-gc tools/abyss/memory.ts
~~~

The built browser test replays quantum-refraction-272, returns to the title and collects garbage after each loop. The isolated run measured the following values.

| Measure | Loop 2 | Loop 10 |
| --- | ---: | ---: |
| Renderer private memory, MiB | 604.0 | 674.5 |
| Script heap, MiB | 18.1 | 18.7 |
| Texture estimate, MiB | 400.1 | 400.1 |
| Page nodes | 242 | 242 |
| Event listeners | 57 | 57 |

Private memory grew 11.7%. The existing threshold remains 10%. A separate 20-loop diagnostic run measured 633.4 MiB at loop 2 and 707.2 MiB at loop 20, with the last eight samples between 688.8 and 707.2 MiB. A separate comparison with the new pack playback, pack rendering, menu sparks and scene transitions disabled also exceeded the limit. With a two-second delay on the title screen, process memory went from 451.3 to 510.8 MiB. None of these comparisons identifies the allocator responsible or proves unbounded growth. Capture native allocation traces in Edge and WebView2 before changing cache policy.

## Test boundaries

The Windows test launched the extracted application and its packaged resources using disposable saves. It did not run setup or uninstall on a clean OS. No macOS, Linux, signing, remote CI, or independent human playtest was performed. Use [the session sheet](PLAYTEST.md) to collect feedback before changing encounter difficulty.
