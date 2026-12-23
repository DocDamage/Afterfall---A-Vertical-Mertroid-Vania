# Performance

## Version 1.4.0, the shaft

Measured on 23 December 2026 with `node tools/perf.ts --abyss --built --minutes 13` on the finished web build in Microsoft Edge without a window. Computer: Intel Core i7-1185G7 with Iris Xe graphics, 16 GiB, on mains power. The recorded descent is played at normal speed, four parts of 20 seconds from every circle.

| 1920×1080 | Median | 95 % | 99 % | Longest |
| --- | --- | --- | --- | --- |
| Medium: time between two pictures | 16.7 ms | 16.9 ms | 17.0 ms | 83.2 ms |
| Medium: processor time | 3.2 ms | 5.5 ms | 7.0 ms | 51.8 ms |
| Medium: rules of the game alone | 1.3 ms | 2.4 ms | 3.3 ms | 32.6 ms |
| High: time between two pictures | 16.7 ms | 16.9 ms | 17.0 ms | 100.0 ms |
| High: processor time | 2.5 ms | 4.1 ms | 6.5 ms | 101.0 ms |
| High: rules of the game alone | 0.9 ms | 1.8 ms | 2.9 ms | 28.9 ms |

| Memory | Medium | High |
| --- | --- | --- |
| Pictures on the graphics card, median and most | 189, 276 MiB | 372, 577 MiB |
| Script memory at the end | 60 MiB | 36 MiB |

This is 60 pictures a second in more than 99 of 100. Play never stopped for a gap. Most of the single long pictures fall at another place in each run, so they come from the computer and not from a place in the shaft. Two came from the game:

- **The first fall from the bridge**, up to 117 ms. The pictures and the music of the first circle opened during the fall. They now open on the bridge. In two of three short runs after that the fall had no longer picture at all, and the third was slow at other moments.
- **The first moments of a circle**, up to 67 ms, seen in the ninth in both runs above. The music of the circle opened there. It now opens in the Sanctuary before. This and an earlier request for the pictures of the guardian were made after the tables were taken, and the tables were not taken again.

The frame rate was not measured in the packaged Windows program, which shows the same page in WebView2.

## Version 1.3.0

Measured on 23 December 2026 with `node tools/perf.ts --unbound --built` on the finished web build in Microsoft Edge without a window. Computer: Intel Core i7-1185G7 with Iris Xe graphics, 16 GiB. Recorded and generated input plays fights with all weapon families, guardians and hidden routes at normal speed.

| 1920×1080 | Median | 95 % | 99 % | Longest |
| --- | --- | --- | --- | --- |
| Medium: time between two pictures | 16.7 ms | 16.9 ms | 17.0 ms | 33.2 ms |
| Medium: processor time | 1.1 ms | 1.9 ms | 3.0 ms | 19.7 ms |
| High: time between two pictures | 16.7 ms | 16.9 ms | 17.0 ms | 33.5 ms |
| High: processor time | 1.1 ms | 1.9 ms | 3.1 ms | 32.3 ms |

| Memory | Medium | High |
| --- | --- | --- |
| Pictures on the graphics card, median and most | 223, 298 MiB | 395, 523 MiB |
| Script memory at the end | 36 MiB | 47 MiB |

This is a steady 60 pictures a second. The longest gaps are single pictures in the first seconds of a fight. The full tables are written to `reports/performance-unbound-*.md`.

### How it stays there

- A room asks only for the drawing tables of the creatures, weapons and guardian in it and in the next rooms. Nothing loads the whole library.
- Drawings are trimmed and packed before they go to the graphics card, a few in each picture. Tables that are out of reach are given back.
- Sounds are opened when a place needs them. Voices of the same effect are limited.
- Effects, shots and creatures have upper limits, and what is far outside the picture is not drawn.
- When pictures arrive late, only the resolution of the scenery goes down. Figures keep full quality while **Lock character quality** is on. **Resolution** at 100% switches the adjustment off.

### Not measured

A weaker computer, a Steam Deck, battery power, a 4K display and a session of several hours with the new content in one sitting. This holds for 1.4.0 as well. `reports/soak.md` holds the long run of 100 simulated and 10 displayed Quantum loops.
