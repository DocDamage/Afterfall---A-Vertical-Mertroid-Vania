# Automated tests of the long road

An automated player went down [the long road](THE_LONG_ROAD.md) with real button presses. It searches ahead, so it never hesitates, reads, explores or gets lost. **None of these times say how long a person needs.** They show that every route, giant and weapon works, and how the weapons compare with each other. Human sessions follow [the playtest guide](PLAYTEST.md#the-four-hour-descent).

## With the present feel

On 24 December 2026 the owner asked for a larger courier, longer and heavier blows, tougher enemies and a second jump. The rules and what they change are in `src/content/feel.ts`. Every stage was proven again under them:

| What | Result |
| --- | --- |
| 45 stretches in all their ways, hidden rooms, Nadir in six forms | Every one can be finished |
| Nine halls of the couriers' school | Every one can be finished, and each leads on to the next |
| 27 giants with the scythe | All fell at the first try, in 15 to 26 seconds, with 0 to 3 hearts lost |
| 27 giants with the fangs, the slowest weapon | All fell, one at the second try |
| Three giants with each of the 24 weapons | All fell. Bottomless Gut 14.8–24.1 s, Chainbreaker 15.3–28.2 s, Pale Leviathan 24.6–37.4 s |
| A whole descent with each of the 24 weapons | All reached the last letter, in 85.2 to 89.9 minutes. Before, it took 76.5 to 81.3 |

The next section is from the present feel. **Weapons against giants** and the table of giants after it are from before. `node tools/road/campaign.ts <weapon> --again` records a weapon anew and takes about an hour.

## Whole descents

One weapon from the bridge to the last letter, with nothing else unlocked for the route. The presses are then played again from a new save. A descent counts only if that replay ends in exactly the same state and has met all 27 giants with their 81 hearts, ten guardians, 76 different seals and the ending. Health lost includes hearts that were healed later.

| Weapon | Seed | Minutes | Against giants | Against guardians | Health lost: all / giants / guardians | Least health |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Scythe | 7 | 86.3 | 11.4 | 2.9 | 309 / 41 / 47 | 1 |
| Fangs | 7 | 89.7 | 13.1 | 3.4 | 365 / 55 / 56 | 2 |
| Cleaver | 7 | 87.6 | 11.3 | 3.1 | 262 / 28 / 48 | 1 |
| Whip | 7 | 89.1 | 13.2 | 3.5 | 312 / 43 / 58 | 1 |
| Greatsword | 7 | 87.5 | 12.1 | 2.8 | 266 / 33 / 49 | 1 |
| Spear | 7 | 88.1 | 12.3 | 2.7 | 323 / 38 / 49 | 1 |
| Bells | 7 | 89.3 | 13.3 | 3.3 | 322 / 36 / 62 | 1 |
| Grimoire | 7 | 87.2 | 11.4 | 2.3 | 310 / 28 / 48 | 1 |
| Gauntlets | 7 | 87.9 | 13.0 | 3.6 | 279 / 29 / 53 | 2 |
| Thread | 7 | 89.5 | 13.3 | 3.7 | 320 / 37 / 68 | 1 |
| Hourglass | 7 | 88.7 | 12.8 | 3.3 | 312 / 38 / 56 | 1 |
| Razor | 7 | 87.1 | 11.8 | 2.6 | 327 / 36 / 40 | 1 |
| Unwritten | 7 | 89.4 | 13.5 | 3.6 | 308 / 32 / 67 | 1 |
| Serpent | 7 | 89.3 | 12.3 | 3.5 | 326 / 31 / 55 | 1 |
| Devourer | 7 | 88.0 | 11.7 | 3.0 | 287 / 30 / 48 | 1 |
| Midas | 7 | 85.2 | 11.1 | 2.2 | 296 / 31 / 34 | 1 |
| Leviathan | 7 | 87.8 | 11.9 | 2.8 | 258 / 32 / 47 | 1 |
| Prophet | 7 | 88.0 | 12.0 | 3.2 | 298 / 36 / 56 | 1 |
| Labyrinth | 7 | 87.6 | 11.7 | 2.8 | 253 / 31 / 47 | 1 |
| Double | 7 | 87.5 | 12.3 | 3.1 | 289 / 30 / 46 | 1 |
| Zero | 7 | 89.9 | 12.6 | 3.5 | 290 / 29 / 55 | 1 |
| Paradox | 7 | 87.9 | 12.0 | 2.9 | 309 / 29 / 51 | 1 |
| Letter | 7 | 87.3 | 12.1 | 3.1 | 289 / 28 / 48 | 1 |
| Scarf | 7 | 89.4 | 13.9 | 3.3 | 293 / 41 / 34 | 1 |
| Scythe | 11 | 86.0 | 11.4 | 2.9 | 304 / 39 / 46 | 1 |
| Scythe | 20261224 | 86.0 | 11.4 | 2.9 | 304 / 39 / 46 | 1 |

All 26 descents ended as stored, with and without reloads. The seed changes nothing on this route: seeds 11 and 20261224 are the same press for press. Seed 7 was searched first, with older hints, and differs by 20 seconds.

Compare weapons with the next table, not with this one. Here every weapon arrives at a fight with different health, and the player did not take the same way through every hall: it searched longer for shorter ways with the first few weapons than with the later ones. A step that led to defeat was searched again, so no descent contains a death and the table says nothing about how often a person fails.

`node tools/road/campaign.ts --check` plays all of them again. With `--reload` the save is also written and read every 97 ticks on the way, and the end must still be the same.

## Weapons against giants

*Fought before the courier's feel was changed. Three of these giants were fought again with every weapon, see [above](#with-the-present-feel).*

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
