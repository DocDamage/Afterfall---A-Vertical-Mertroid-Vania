# Gravity of Sin

Start a new expanded campaign with **The long shaft** enabled. New campaigns take [the long road](THE_LONG_ROAD.md) with its stretches, giants of three kinds and a playable Nadir. This page explains the rules that every Gravity of Sin descent shares. A suspended run keeps its original rules. You can finish it before starting a new descent. Classic rooms, challenge modes and Quantum keep their own rules.

## Your first descent

1. On the bridge, pause and open **Gravity of Sin**. Choose one cursed blessing or leave it on **Unbound**. Change it again in a sanctuary or on a quiet shelf after three seconds out of combat.
2. Hold **Down** while standing to look below. A gold mark estimates where you will land if you keep your current course. The map shows the next seal, explored stretches and nearby unclaimed chapels.
3. In the air, hold **Down** to accelerate. After 9 metres, landing sends out a shockwave. After 14 metres of descent a fast fall strikes enemies directly. Keep holding Down through an 18-metre landing to shatter ordinary shelves. Seals and story shelves are protected.
4. Pass close to the end of a ledge to restore your dash and gain Soul. Release Down and hold **Jump** to glide.
5. Break the first seal. On a breakable shelf with at least 12 rows left before the next seal, hold **Down** and tap **Turn the valve** to dive through a hunting flock. The default valve control is **3** on keyboard. This can carry you up to 220 metres. Gliding or grappling ends the dive early.

## The other courier

When the other courier offers a pact, pause and open **Gravity of Sin**. Share the route for help at low health, or take 12 shards. Each circle has a different letter. Signing letters together strengthens rescues. The Courier studies your moves and can challenge you in Treachery after a betrayal. Five signatures and a final alliance unlock the shared ending. Winning the duel, leaving a rival alive, helping occasionally and never answering each lead to a different final letter. Pass the meeting without choosing and the courier can reach the chapel purse first.

## Cursed blessings

| Blessing | Benefit | Cost |
| --- | --- | --- |
| Hollow Bones | Higher air speed | Stronger knockback |
| Blood Covenant | Heal one heart every eight hits | Other healing is halved |
| Iron Heart | Ignore hit stun and knockback | Run 20% slower |
| Ravenous Soul | Executions refill Soul and traversal abilities | Lose Soul outside combat |
| Falling Star | Double landing damage | Less steering during a fast fall |
| Glass Halo | Perfect parries deal 85 damage nearby | A missed guard doubles incoming damage for half a second |

New campaigns give all weapons 5% more power. The bonus applies before each move’s damage is rounded. Suspended campaigns and replays keep their original damage values.

Each of the 24 weapons has a condition for 25% extra direct damage and a special effect. A long whip hit reels an enemy in, for example, while airborne razor hits restore an air dash. Check the pause page for your weapon. A perfect dodge briefly slows time. Perfect parries against your shade restore Soul over the next ten seconds.

## Giants in the shaft

Every circle has three giants. The first waits at 555 m. On the long road each of them has a hall, machines and a job of its own, described in [the guide](THE_LONG_ROAD.md#giants). The marks, hearts and rewards below hold for both routes. A full-width platform catches you even in freefall. Break the gold heart at the end of the chains and follow it to the next position. The three bars below the platform show how much of the fight remains. Each heart gives you a retry point. Once the last heart breaks, the giant leaves the shaft clear and restores up to one heart. You also earn 45 shards in Limbo and five more per circle.

Bells reward timing. Land a direct hit on a heart during a red warning for 50% extra damage. Thread rewards follow-up hits. Once a heart has taken damage, direct strikes deal 20% more until that heart breaks. The next heart starts at full health. These bonuses apply to new descents.

Wild creatures open with marked strikes, winged beasts sweep the floor, and idols close the walls around a safe gap. Watch the red areas. The falling line reaches the floor when the blow lands. Jump over the low sweeps or parry them. In Wrath they come from both sides. Gluttony bites on both sides of you, Fraud mirrors your position, and Treachery slides the gap while the attack charges.

| Circle | Wild creature | Beast | Idol |
| --- | --- | --- | --- |
| Limbo | The Choir Below | Vesperwing | The First Reliquary |
| Lust | The Thorn Bride | Silk Eater | The Rose Oracle |
| Gluttony | The Bottomless Gut | Gullet of Flies | The Banquet Saint |
| Greed | The Coin Serpent | The Vault Keeper | The Hollow Mint |
| Wrath | Chainbreaker | The Drowned Admiral | The Iron Judge |
| Heresy | The Ash Prophet | The Burning Choir | The False Sun |
| Violence | The Flayed Root | The Crimson Host | The Blood Altar |
| Fraud | The Painted Maw | The Borrowed Face | The Mirror King |
| Treachery | The Deep Sleeper | The Pale Leviathan | The Last Oath |

## Sanctuaries and guardians

Pause in a sanctuary to practice a passage without risking health. Spend ten carried shards to establish a camp for that circle. The pilgrims grant a barrier when you build the camp and when you return to that circle on later descents.

After establishing a camp, spend 20 shards per project. The mason repairs broken shelves in that circle and adds a barrier. The bell keeper restores Soul and the baker restores two hearts. Their buildings remain on later visits.

In practice, steer toward gold gaps and strike red cores. Guardian fights use your regular combat controls throughout. The contracting ring marks the next attack. Evade it or parry on contact.

| Circle | What to watch |
| --- | --- |
| Limbo | The ferryman rides a breaking wave. Strike the serpent when its head dives. |
| Lust | Jump between moving palms and compensate for the gusts. |
| Gluttony | Steer in four directions as you fall. Land on the slab beneath the hound. |
| Greed | Move off cracked stone. Keep fighting in midair if the last tile falls. |
| Wrath | Gravity reverses. Jump from the ceiling. |
| Heresy | Find the real face by its gold ring. |
| Violence | Jump over the low waves before they reach you. |
| Fraud | The reflected body fires the shot. |
| Treachery | Leave marked ice before the next impact. |
| Nadir | Rise through nine memories. Stay alive until the ninth passes, then finish the fight. |

**Automatic phase retry** is optional. You can turn it off on the same pause page. With it off you can decide after defeat whether to retry the checkpoint or end the descent.

## Verification

The commands for the long road are in [its guide](THE_LONG_ROAD.md#checks). The ones below cover the route of earlier descents.

Run these from the game folder.

- `node tools/abyss/titans.ts --gravity --photos` starts one shelf above each giant, fights with normal controls, checks the saved state and captures the arenas in Edge. Use `--weapon=fangs` to change the loadout.
- `node tools/abyss/arsenal.ts --gravity --current --giants --one scythe` searches for a continuous descent. Add `--archive --verify` to replay the saved inputs and check all three phases of each of the 27 giants, 76 seals and ten guardians. Add `--hearts` to both commands for the latest Bells and Thread bonuses.
- `node tools/abyss/witness.ts --gravity --check` replays all ten parts of one descent on seed 20261223. The recording uses Blood Covenant. It checks state continuity, health, the active guardian arenas, the nine memories and all 76 seals.
- `npm test` runs the simulation suite, including the Gravity of Sin tests.
- `npm run build` builds the web game and checks TypeScript.
- `node tools/abyss/gravity-ui.ts` exercises the built game in a fresh Edge context, including save and resume.
- `node tools/abyss/gravity.ts` captures the menu, the shaft and the ten guardian arenas in Edge. The prepared scenes are for visual review.


See the [weapon playtest](WEAPON_PLAYTEST.md) for the other 23 weapons, the scythe comparison run and the balance changes.

## Playtest record

The automated campaign used the scythe and Blood Covenant. The route finder tried alternate sequences of controls and saved the successful inputs. The verifier then replayed those inputs without a search, manual state edits, teleportation or health resets. Every leg begins with the exact saved state produced by the previous one. The only menu commands were the initial vow and nine sanctuary exits.

The ten recordings in [tools/fixtures/gravity](../tools/fixtures/gravity) cover 194,242 ticks, about 26 minutes and 59 seconds at 120 Hz. The lowest health was two hearts in Wrath. The run cleared 76 seals and finished the nine memories at Nadir.

| Section | Ticks | Lowest health |
| --- | ---: | ---: |
| Bridge and Limbo | 15,636 | 5 |
| Lust | 17,288 | 5 |
| Gluttony | 16,149 | 5 |
| Greed | 15,355 | 5 |
| Wrath | 39,162 | 2 |
| Heresy | 21,679 | 5 |
| Violence | 18,990 | 5 |
| Fraud | 20,296 | 5 |
| Treachery | 27,636 | 5 |
| Nadir | 2,051 | 6 |

Separate tests use prepared encounters for the Courier duel and rescue, settlement projects, weapon attacks, and phase retry. The browser checks exercise a fresh game, the pause menu, a blessing change, automatic retry, and save and resume. These checks leave human difficulty assessment, other seeds, and full campaigns with the other weapons open for further playtesting.
