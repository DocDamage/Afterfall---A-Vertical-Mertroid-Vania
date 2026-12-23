# Performance of version 1.3.0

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

## How it stays there

- A room asks only for the drawing tables of the creatures, weapons and guardian in it and in the next rooms. Nothing loads the whole library.
- Drawings are trimmed and packed before they go to the graphics card, a few in each picture. Tables that are out of reach are given back.
- Sounds are opened when a place needs them. Voices of the same effect are limited.
- Effects, shots and creatures have upper limits, and what is far outside the picture is not drawn.
- When pictures arrive late, only the resolution of the scenery goes down. Figures keep full quality while **Lock character quality** is on. **Resolution** at 100% switches the adjustment off.

## Not measured

A weaker computer, a Steam Deck, battery power, a 4K display and a session of several hours with the new content in one sitting. `reports/soak.md` holds the long run of 100 simulated and 10 displayed Quantum loops.
