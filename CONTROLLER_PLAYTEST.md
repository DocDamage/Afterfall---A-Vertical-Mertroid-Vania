# Go to Hell : GOD Won't Follow · Nine circles with a virtual DualSense

Rook and Ember completed the 30,000-metre campaign and reached the chapel bell in **2 hours 55 minutes 53 seconds** of simulation. The route took 1,266,357 gameplay ticks. The first visit to the ninth sanctuary came at 1 hour 45 minutes. Returning to optional rooms added about 67 minutes. The Nadir and the walk home took another four minutes.

## Combat

Times run from the first tick with the boss present through the killing blow. They include the introduction and phase transitions and exclude the exit animation. The numbers are rounded to the nearest second.

| Circle | Guardian | Rook’s weapon | Duration | Phase changes in seconds | Parries |
| --- | --- | --- | --- | --- | --- |
| I · Limbo | The Bellwarden | Seraphim Spear | 1:05 | 26 | 10 |
| II · Lust | Zephyr Matriarch | Living Grimoire | 0:56 | 20, 40 | 4 |
| III · Gluttony | The Bloated Maw | Threadweaver | 1:26 | 29, 59 | 10 |
| IV · Greed | Arch-Usurer Aurum | Quantum Razor | 1:17 | 27, 55 | 11 |
| V · Wrath | Stygian Juggernaut | Serpent’s Kiss | 2:29 | 52, 101 | 20 |
| VI · Heresy | Cinder Inquisitor | Midas | 2:03 | 42, 86 | 18 |
| VII · Violence | Crimson Phalanx | The False Prophet | 2:36 | 53, 106 | 6 |
| VIII · Fraud | The Glass Sovereign | The Doppelgänger | 2:20 | 56, 101 | 9 |
| IX · Treachery | Sovereign of Cocytus | Paradox | 2:45 | 51, 107 | 21 |
| Nadir | Beelzebub | Ashen Scythe | 2:06 | 27, 79 | 14 |

The Bellwarden lasted about seven seconds in the first test. The revised fight reached its second phase at 26 seconds. Zephyr finished four seconds under the one-minute target with the Grimoire. The later fights met the two-to-three-minute target. These are results for one route. Other builds and players will find different openings.

Run `node tools/road/descent.ts --photos` locally to see the Bellwarden’s [attack warning](reports/descent/pass/photos/limbo-warning.jpg) and the [opening after the dive](reports/descent/pass/photos/limbo-recovery.jpg).

Rook took the circle guardians and the finale. Ember fought the hidden guardians with the Ashen Scythe and took the eastern wardens on the way down. All 24 weapons recorded attacks across the campaign.

| Hidden guardian | Duration |
| --- | --- |
| The First Conscript | 0:41 |
| The Bell That Walks | 0:51 |
| The Devourer of Distance | 0:56 |
| The Archivist | 0:50 |
| The Angel of Unforgiveness | 0:54 |
| The Unborn King | 0:57 |
| The Ninth Reflection | 0:59 |
| The Last God | 1:11 |
| Phase Choir | 1:25 |

## What the route covered

- Both objectives in every circle, all 45 shaft stages, 27 giants and the nine main guardians.
- All 54 district rooms, 27 breakable-wall vaults and gems, nine hidden relic rooms, 110 crests and 111 hidden chapels.
- All 27 old hall rooms, including their memories and the downward-strike and phase-marker caches.
- All 48 equipment entries, 36 visitors, 21 stories, three journal pages and the nave lamp.
- Every study, nine rescued companies, three completed errand chains, the Oath Collector, all nine verses and Ember’s meeting at the high desk.
- All seven Nadir rooms and the walk home.

The recorded route covers the simulation. The three playable story encounters run separately. A browser test with a virtual DualSense exercised the first swap, the siege gun, the three-chain climb, quick switching, automatic banter, the fireside menu and the finale. The test set story milestones between encounters. Reading time, story combat and menus are outside the recorded route time.

## Issues fixed

- Guardians enter their intended phases, signal danger and give clear openings. Recovery hits and parries reward timing. The phase change gives one missing heart and resets the dash.
- Previously cleared gates support a safe crossing. Down and Jump still let the player drop through. Return trips use discovered entrances, including the unfinished side of a court.
- The travel menu filters by circle. Up and Down move the controller selection on the travel list. The map can take the player back to missed pickups after clearing a circle.
- The pilgrim in Greed stands on solid ground after the chute opens. The old halls lift connects to cleared circles. Both special old hall caches work with campaign moves.
- A long weapon rotation exceeded the old save limit of 600 distinct combinations. This run recorded 858 by the end. The game now keeps a bounded history of up to 4,096 combinations and retains the most frequent ones when space runs low.
- Equipping a relic while moving the old primary to reserve could leave duplicate base weapons in the save. The game now removes that stale entry and can recover affected saves.

## Reproduce the checks

Run these commands from the game directory with dependencies installed.

| Command | Check |
| --- | --- |
| `node tools/road/descent.ts` | Replay [the input recording](tools/fixtures/road-campaign/dualsense.inputs.gz) from a new campaign with seed 7. Write [the event log](reports/descent/pass/controller.json). |
| `node tools/road/descent.ts --photos` | Repeat the replay, then render warning and recovery frames with the game’s renderer. |
| `node tools/road/pad.ts` | Check the browser’s Gamepad API path from the title through movement, attack, jump, map, pause and resume. |
| `node tools/road/pad.ts --journal` | After the replay, check the late-game travel filter and return to Limbo with the controller. |
| `npm test -- --maxWorkers=3` | Run the project’s test suite, including save, gate, travel and loadout regressions. |

The route planner tries candidate inputs and can retry failed sections while building a recording. The verification run starts fresh and has no state jumps, injected wins, mid-run loads or retries. Gameplay runs at 120 ticks per simulated second through the standard gamepad sampler. It uses the game’s validated commands for menu choices such as equipping a weapon and selecting a discovered lift. All 77 serialized checkpoints passed the save checks.

The browser checks use a virtual controller with the standard DualSense button positions. A separate journal check used a late save to filter the travel list and ride back to Limbo. The simulated time excludes reading and menu time. Physical stick drift, vibration, input latency and human first-play difficulty still need hands-on evaluation.
