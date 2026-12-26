# Performance

## The long road

Measured on 24 December 2026 with `node tools/perf.ts --road --built --minutes 19` on the finished web build in Microsoft Edge without a window. The computer is the one below. One recorded way through each of the 45 stretches and the fights with all 27 giants ran at normal speed, 19 minutes for each quality. The Nadir, the hidden rooms and the trials were not part of it.

| 1920×1080 | Median | 95 % | 99 % | Longest |
| --- | --- | --- | --- | --- |
| Medium: time between two pictures | 16.7 ms | 16.9 ms | 17.0 ms | 100.0 ms |
| Medium: processor time | 1.8 ms | 2.9 ms | 4.1 ms | 64.3 ms |
| High: time between two pictures | 16.7 ms | 16.9 ms | 17.0 ms | 66.7 ms |
| High: processor time | 1.8 ms | 2.8 ms | 3.5 ms | 56.4 ms |

| Memory | Medium | High |
| --- | --- | --- |
| Pictures on the graphics card, median and most | 228, 286 MiB | 425, 548 MiB |
| Script memory at the end | 44 MiB | 57 MiB |

This is a steady 60 pictures a second. Long pictures of 33 to 67 ms come in the first moments after the tool jumps into a place, while its pictures load. The medium run also had one pause and a few slow pictures in The Tooth Gates and What Floats. Neither the high run nor three more minutes in just these two stretches showed them again.

### A slower processor

The same 19 minutes at medium quality, with `--slow 2` and `--slow 4`. The browser then gives the page a half or a quarter of the processor. This stands in for an older processor. Graphics, memory and disk stay as fast as they are, so it does not replace a test on a weak computer.

| Time between two pictures | Median | 95 % | 99 % | Longest |
| --- | --- | --- | --- | --- |
| Half the processor | 16.7 ms | 16.8 ms | 16.9 ms | 133.3 ms |
| A quarter of the processor | 16.7 ms | 33.5 ms | 66.5 ms | 233.4 ms |

At half speed the road keeps 60 pictures a second. At a quarter it mostly does, and one picture in twenty takes longer than 33 ms.

### A stand-in for a weak computer

No weak computer was at hand. The project owner agreed on 24 December 2026 that a slowed processor stands in for it. The whole computer was held at 1.2 GHz by a temporary Windows power plan (maximum processor state 40%), and `--threads 2` kept the browser with its drawing and sound on two threads of one core. The same 19 minutes, medium quality, 1920×1080:

| 1.2 GHz, two threads | Median | 95 % | 99 % | Longest |
| --- | --- | --- | --- | --- |
| Time between two pictures | 16.7 ms | 16.9 ms | 33.3 ms | 185.3 ms |
| Processor time | 7.3 ms | 12.0 ms | 17.2 ms | 163.4 ms |

The road keeps 60 pictures a second in more than 95 of 100. Play stopped twice for a gap over 250 ms, 283 ms in The First Bell and 417 ms in The First Frost. The clock was measured during the run, 1,195 MHz on average.

What this does not show: weaker graphics than Iris Xe, less than 16 GiB of memory, a slow disk, and the packaged Windows program at this speed. The project still names no lowest supported computer.

Do not combine `--slow` with `--threads 2`. The page then freezes for about 2.5 seconds at a time, 71 pauses in 19 minutes. With only one of the two limits, and at a real 1.2 GHz, these freezes do not appear, so they come from the way the browser slows a page.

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
