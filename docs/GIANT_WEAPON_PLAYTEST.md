# Gravity of Sin campaign tests with giants

The automated player used one weapon per descent, starting at the bridge and finishing at Nadir. Each successful replay had to match the recorded final state, clear 76 different seals, defeat ten guardians and visit all three hearts of each of the 27 giants. The scythe was the reference run. The other 23 weapons were tested in this pass.

## What changed

Only direct strikes on giant hearts changed. Bells now deal 50% extra damage while a red warning is visible. Thread deals 20% extra damage after the current heart takes its first wound. Breaking a heart resets that bonus. The normal weapon rules apply elsewhere. Earlier saves and recordings keep their original damage values.

| Weapon | Mean isolated fight | Total campaign time fighting giants | Hearts lost to giants in campaign |
| --- | ---: | ---: | ---: |
| Bells | 11.38 → 9.36 s | 275.35 → 271.23 s | 66 → 64 |
| Thread | 10.44 → 9.40 s | 259.15 → 231.79 s | 61 → 50 |

Bells and Thread had the two slowest average giant clears and the highest health losses in the initial isolated tests. Giant hearts don't use the ordinary enemy warning state, so Bells missed their usual timing bonus. Thread had neither a second target to share damage with nor a grapple point for its signature strike. Both weapons improved in 26 of 27 matched fights. A preliminary 25% Bells bonus averaged 10.31 seconds per isolated fight. Raising it to 50% made a clearer difference in isolated fights than in the continuous run.

## Reading the results

Each test profile had the weapons unlocked and equipped one primary with no reserve. The controller used Blood Covenant, six starting hearts and seed 20261223. It searched alternate input sequences when stuck, then replayed the winning inputs from the beginning. A retry timing problem during the Leviathan search was corrected in the controller. The verified run uses the same starting state and has no skipped encounters or health edits.

These times describe successful automated routes on one seed. They do not measure human first-attempt success. Traversal, attack timing and health on entering a fight vary across runs. In the isolated drills, the player began one shelf above each giant with six hearts and no healing vow. Campaign health lost counts decreases even if the player healed later. Fight times include transitions between hearts and end when the arena clears.

Times below are minutes and seconds. Bells and Thread use their retested results. The remaining weapons use their original runs because their damage rules were unchanged.


| Weapon | Campaign | Time in giant fights | Hearts lost to giants | Time in guardian fights | Hearts lost to guardians |
| --- | ---: | ---: | ---: | ---: | ---: |
| scythe | 29:15 | 3:45 | 46 | 1:27 | 26 |
| fangs | 28:24 | 3:40 | 52 | 1:36 | 28 |
| cleaver | 27:46 | 3:22 | 42 | 1:52 | 36 |
| whip | 25:37 | 3:35 | 36 | 1:42 | 38 |
| greatsword | 26:26 | 3:06 | 32 | 1:35 | 23 |
| spear | 26:14 | 4:00 | 48 | 1:25 | 28 |
| bells | 28:03 | 4:31 | 64 | 1:36 | 28 |
| grimoire | 25:38 | 3:46 | 54 | 1:11 | 24 |
| gauntlets | 28:15 | 4:19 | 53 | 1:45 | 30 |
| thread | 27:46 | 3:52 | 50 | 1:43 | 34 |
| hourglass | 29:14 | 4:13 | 55 | 1:36 | 26 |
| razor | 25:13 | 3:53 | 48 | 1:17 | 17 |
| unwritten | 31:05 | 4:10 | 41 | 1:35 | 25 |
| serpent | 29:11 | 4:09 | 41 | 1:40 | 29 |
| devourer | 26:31 | 3:29 | 39 | 1:31 | 32 |
| midas | 26:35 | 3:06 | 36 | 1:14 | 22 |
| leviathan | 27:41 | 3:42 | 46 | 1:31 | 30 |
| prophet | 26:43 | 3:45 | 43 | 1:46 | 26 |
| labyrinth | 27:50 | 3:34 | 41 | 1:36 | 27 |
| double | 28:24 | 3:50 | 40 | 1:21 | 25 |
| zero | 28:17 | 3:53 | 32 | 1:36 | 27 |
| paradox | 27:21 | 3:31 | 40 | 1:32 | 26 |
| letter | 29:07 | 3:48 | 40 | 1:35 | 25 |
| scarf | 31:03 | 4:12 | 37 | 1:56 | 22 |

## Interpreting the differences

Razor finished fastest and Unwritten took longest, but the difference in their combined giant and guardian times was only about 35 seconds. The rest came from traversal and other parts of the run. Greatsword and Midas cleared giants quickly without leading the isolated trials across all encounters. I kept their damage unchanged. Bells still had the slowest combined giant time after the change, so its performance with human timing is worth watching.

## Evidence

The accompanying archive contains campaigns.csv for all 24 results and the two earlier runs, giants.csv for each encounter, matched-drills.csv for the two adjusted weapons and compressed input traces. The game simulates 120 ticks per second. Balance revision 2 covers the original giant campaign. Revision 3 changes only the two weapons retested here.
