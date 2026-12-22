# Afterfall known issues

No known fault loses progress, stops the game or blocks an ending.

## Not verified, because it cannot be done on this computer
| What | What is missing | What stands in for it |
|---|---|---|
| Difficulty, pacing and reading time | People who play. Nobody has played the expansion from beginning to end | Recorded inputs clear every annex, climb, floor and arena. Whole modes are checked by rules and by scripted play |
| Steam Deck | The device | 1280×800 captures and frame times on an Intel Iris Xe laptop |
| Controllers and vibration | A physical controller | Simulated pad in the browser. Strength and length limits are in code |
| Musical balance | A listener | Level measurements, loop checks and captions |
| macOS and Linux packages | Those systems | Build instructions and a CI file that has never run |
| Signed installer | A signing certificate | The package is marked unsigned and has a checksum |
| Cloud saves, platform achievements, shared rankings | A platform account and its credentials | The interface is tested against a stand-in and stays switched off with an explanation. Achievements wait in a queue. Rankings are marked local |
| Contributor names | The names | The credits name the packs |

## Limits
- The first room after loading can show one or two long frames, up to 183 ms in the slowest measurement, while pictures reach the graphics card. Play waits at the door for the main pictures.
- Vertical scroll in long lists follows the focus. With 150% text and the test language, which adds 40% to every text, a few labels end in cut filler marks. English fits.
- An input recording ends after about an hour of busy play, so a longer Infinite Descent leaves no ghost to race. Its record is kept.
- Changing one's mind about a letter is not possible in the same save. New Game+ asks again.
- The package holds no spoken voice, so there is no slider for speech.
- English is the only language. Every text can be replaced through `src/ui/locale.ts`.
