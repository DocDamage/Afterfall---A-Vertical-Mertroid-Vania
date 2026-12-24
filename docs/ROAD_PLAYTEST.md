# Automated tests of the long road

An automated player went down [the long road](THE_LONG_ROAD.md) with real button presses. It searches ahead, so it never hesitates, reads, explores or gets lost. **None of these times say how long a person needs.** They show that every route, giant and weapon works, and how the weapons compare with each other. Human sessions follow [the playtest guide](PLAYTEST.md#the-four-hour-descent).

## Whole descents

One weapon from the bridge to the last letter, with nothing else unlocked for the route. The presses are then played again from a new save. A descent counts only if that replay ends in exactly the same state and has met all 27 giants with their 81 hearts, ten guardians, 76 different seals and the ending. Health lost includes hearts that were healed later.

| Weapon | Seed | Minutes | Against giants | Against guardians | Health lost: all / giants / guardians | Least health |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Scythe | 7 | 76.5 | 7.5 | 1.5 | 246 / 22 / 26 | 2 |
| Fangs | 7 | 77.3 | 7.8 | 1.7 | 255 / 30 / 25 | 2 |
| Cleaver | 7 | 80.3 | 9.7 | 2.0 | 229 / 25 / 35 | 1 |
| Whip | 7 | 78.2 | 8.1 | 1.7 | 251 / 16 / 35 | 1 |
| Greatsword | 7 | 79.9 | 9.5 | 1.6 | 220 / 19 / 25 | 1 |
| Spear | 7 | 77.9 | 8.2 | 1.4 | 234 / 28 / 19 | 2 |
| Bells | 7 | 78.4 | 8.8 | 1.5 | 242 / 25 / 25 | 1 |
| Grimoire | 7 | 79.0 | 9.7 | 1.2 | 237 / 30 / 20 | 1 |
| Gauntlets | 7 | 79.7 | 9.9 | 1.7 | 247 / 31 / 26 | 2 |
| Thread | 7 | 80.3 | 10.7 | 1.8 | 244 / 31 / 29 | 1 |
| Hourglass | 7 | 80.3 | 10.8 | 1.6 | 230 / 28 / 23 | 2 |
| Razor | 7 | 80.4 | 10.6 | 1.3 | 260 / 27 / 23 | 1 |
| Unwritten | 7 | 80.2 | 10.3 | 1.7 | 243 / 29 / 28 | 2 |
| Serpent | 7 | 79.9 | 10.1 | 1.7 | 258 / 30 / 28 | 2 |
| Devourer | 7 | 80.4 | 9.7 | 1.6 | 239 / 28 / 30 | 1 |
| Midas | 7 | 78.0 | 9.4 | 1.1 | 240 / 24 / 18 | 1 |
| Leviathan | 7 | 81.0 | 10.0 | 1.6 | 216 / 27 / 28 | 1 |
| Prophet | 7 | 81.3 | 10.2 | 1.9 | 242 / 30 / 28 | 1 |
| Labyrinth | 7 | 80.5 | 9.8 | 1.8 | 215 / 22 / 29 | 1 |
| Double | 7 | 78.4 | 9.6 | 1.4 | 229 / 26 / 24 | 1 |
| Zero | 7 | 80.0 | 10.0 | 1.8 | 236 / 25 / 28 | 1 |
| Paradox | 7 | 79.8 | 9.7 | 1.6 | 242 / 25 / 24 | 1 |
| Letter | 7 | 80.2 | 10.1 | 1.7 | 231 / 29 / 22 | 2 |
| Scarf | 7 | 80.1 | 10.4 | 1.9 | 222 / 21 / 19 | 1 |
| Scythe | 11 | 76.5 | 7.5 | 1.5 | 246 / 22 / 26 | 2 |
| Scythe | 20261224 | 76.5 | 7.5 | 1.5 | 246 / 22 / 26 | 2 |

All 26 descents ended as stored, with and without reloads. The seed changes nothing on this route: the scythe's three descents are the same press for press.

Compare weapons with the next table, not with this one. Here every weapon arrives at a fight with different health, and the player did not take the same way through every hall: it searched longer for shorter ways with the first few weapons than with the later ones. A step that led to defeat was searched again, so no descent contains a death and the table says nothing about how often a person fails.

`node tools/road/campaign.ts --check` plays all of them again. With `--reload` the save is also written and read every 97 ticks on the way, and the end must still be the same.

## Weapons against giants

Every weapon fought every giant alone, from the shelf above it, with six hearts and no healing vow. That makes 648 matched fights. A failed attempt is a fight that had to be started again.

| Weapon | All 27 fights | Mean fight | Health lost | Least health | Missed openings | Failed attempts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Razor | 440 s | 16.3 s | 21 | 3 | 2 | 0 |
| Devourer | 447 s | 16.6 s | 15 | 4 | 0 | 0 |
| Greatsword | 452 s | 16.7 s | 18 | 4 | 1 | 0 |
| Grimoire | 452 s | 16.8 s | 24 | 3 | 2 | 0 |
| Midas | 454 s | 16.8 s | 19 | 4 | 3 | 0 |
| Scythe | 455 s | 16.8 s | 22 | 4 | 4 | 0 |
| Double | 455 s | 16.9 s | 19 | 4 | 0 | 1 |
| Paradox | 458 s | 17.0 s | 21 | 4 | 1 | 0 |
| Gauntlets | 462 s | 17.1 s | 23 | 3 | 0 | 0 |
| Hourglass | 463 s | 17.1 s | 22 | 3 | 4 | 0 |
| Letter | 463 s | 17.2 s | 19 | 4 | 2 | 0 |
| Labyrinth | 465 s | 17.2 s | 24 | 3 | 1 | 0 |
| Leviathan | 466 s | 17.3 s | 28 | 3 | 3 | 0 |
| Cleaver | 468 s | 17.3 s | 25 | 3 | 2 | 0 |
| Bells | 470 s | 17.4 s | 21 | 4 | 3 | 0 |
| Unwritten | 472 s | 17.5 s | 19 | 4 | 1 | 0 |
| Thread | 473 s | 17.5 s | 25 | 3 | 3 | 0 |
| Prophet | 474 s | 17.6 s | 19 | 4 | 2 | 0 |
| Spear | 475 s | 17.6 s | 22 | 3 | 3 | 0 |
| Zero | 479 s | 17.7 s | 20 | 4 | 1 | 0 |
| Whip | 491 s | 18.2 s | 14 | 4 | 1 | 1 |
| Serpent | 498 s | 18.4 s | 23 | 4 | 3 | 0 |
| Scarf | 510 s | 18.9 s | 15 | 5 | 5 | 0 |
| Fangs | 516 s | 19.1 s | 24 | 3 | 9 | 0 |

The slowest weapon needs 17% longer than the quickest, none lost more than 28 hearts in 27 fights, and 646 of the 648 fights were won at the first attempt. No weapon was adjusted, so none had to be tested again. Fangs, scarf and serpent are the ones to watch when people play: fangs are slowest and miss the most openings.

| Circle | Giant | Kind | Mean fight | Fastest and slowest weapon | Mean health lost |
| --- | --- | --- | ---: | ---: | ---: |
| Limbo | The Choir Below | Living terrain | 13.3 s | 11.1–16.1 s | 0.7 |
| Limbo | Vesperwing | Pursuit | 18.2 s | 16.7–20.9 s | 0.7 |
| Limbo | The First Reliquary | Siege, long | 21.3 s | 19.7–24.8 s | 0.8 |
| Lust | The Thorn Bride | Siege | 15.4 s | 14.0–16.8 s | 0.0 |
| Lust | Silk Eater | Pursuit | 14.2 s | 11.5–17.7 s | 1.0 |
| Lust | The Rose Oracle | Living terrain, long | 12.7 s | 11.2–14.5 s | 0.2 |
| Gluttony | The Bottomless Gut | Living terrain | 14.0 s | 12.3–17.2 s | 0.4 |
| Gluttony | Gullet of Flies | Pursuit, long | 21.6 s | 19.9–23.4 s | 0.9 |
| Gluttony | The Banquet Saint | Siege | 18.1 s | 17.0–19.4 s | 0.7 |
| Greed | The Coin Serpent | Pursuit | 19.1 s | 17.3–20.1 s | 0.0 |
| Greed | The Vault Keeper | Siege, long | 21.4 s | 19.3–24.8 s | 1.0 |
| Greed | The Hollow Mint | Living terrain | 14.5 s | 13.2–20.0 s | 1.0 |
| Wrath | Chainbreaker | Living terrain | 10.7 s | 9.4–13.1 s | 0.2 |
| Wrath | The Drowned Admiral | Siege, long | 19.2 s | 16.9–20.7 s | 2.3 |
| Wrath | The Iron Judge | Pursuit | 14.3 s | 12.9–16.0 s | 1.6 |
| Heresy | The Ash Prophet | Pursuit | 16.3 s | 15.1–18.5 s | 0.0 |
| Heresy | The Burning Choir | Living terrain, long | 18.4 s | 15.6–22.3 s | 1.4 |
| Heresy | The False Sun | Siege | 18.7 s | 16.1–23.5 s | 1.7 |
| Violence | The Flayed Root | Living terrain, long | 20.9 s | 18.9–27.2 s | 0.8 |
| Violence | The Crimson Host | Pursuit | 19.3 s | 17.3–20.6 s | 1.5 |
| Violence | The Blood Altar | Siege | 18.8 s | 17.4–26.6 s | 0.9 |
| Fraud | The Painted Maw | Pursuit | 20.4 s | 19.0–22.4 s | 0.2 |
| Fraud | The Borrowed Face | Living terrain | 15.3 s | 12.7–21.9 s | 0.3 |
| Fraud | The Mirror King | Siege, long | 22.4 s | 20.5–23.8 s | 0.8 |
| Treachery | The Deep Sleeper | Living terrain | 13.7 s | 11.0–18.7 s | 0.1 |
| Treachery | The Pale Leviathan | Pursuit, long | 19.6 s | 17.9–21.2 s | 1.1 |
| Treachery | The Last Oath | Siege | 17.2 s | 15.5–19.8 s | 0.7 |

A long fight has more to climb or to open than the other two of its circle. The Rose Oracle has twice the courses of a compact climb, but the wind carries a perfect player up each of them in about a second, so here it looks short. The first human sessions should show whether it needs more. These fights do not depend on the seed either: scythe and spear were tried with seeds 11 and 20261224 and fought the same.

## What the tests changed

- **Finished stretches could still hurt.** In The Snare the open floor lay in a bed of thorns, and in The Rising Tide the blood threw players back to the top after they had won. Dangers now sink away once a stretch is solved.
- **Quick blows undid a machine.** A lever that turns with every blow was turned back by the second hit of a combo. It now answers once to a whole string of blows.
- **A fall out of a stretch counted twice.** For one tick the game took the courier's position from when it last left the shaft. The fall seemed 50 metres longer, which paid soul and close passes that nobody had earned, and the picture could jump. The search found it because a reloaded save behaved differently.
- **Three long fights were short.** The Rose Oracle, The Burning Choir and The Flayed Root are the long fights of their circles, and were quicker than their neighbors. Their last heart now lies two climbs higher and opens only after a hook on each shoulder is struck out.
- **The Windows package left out the pictures of the road.** The page of machines, doors and thorns was missing from its file list, so an installed game would have shown none of them.
- **The picture stopped when a giant won.** The heart of a giant borrows the body of a creature, and the game waited for the picture of that creature, which the hall never shows. It also loaded it for nothing. The test of the packaged program found it.
- **The ruined camps had an unproven form.** With the bell keeper’s bell in place, the first room of the Nadir needs another way down than the recorded one. All forms of that room and of The Parting are now played in the tests.
