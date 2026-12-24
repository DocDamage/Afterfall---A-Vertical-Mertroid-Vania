# Gravity of Sin weapon playtest

## Campaign method

The automated player started on the bridge with six hearts, Blood Covenant and one weapon. Each test profile had the weapons unlocked before the run and equipped its primary through the loadout command. The seed was 20261223. The run followed the main shaft to Nadir. No reserve weapon, health edits, teleports or skipped rooms were used.

The player tried alternate input sequences from the last successful state when it got stuck. This is a route search, so the recorded winning sequence does not measure first-attempt success. During testing I improved the search to avoid lightning, back away from marked strikes and use a wider range of attack timings. The cleaver, for example, initially lost six attempts against Wrath and cleared it after retreating during the warning. Different search paths and seal timings affect total campaign times.

## Combat comparisons

For a fairer comparison I also started isolated fights at Limbo, Gluttony, Violence and Treachery. These drills use six hearts without the campaign healing vow. Each guardian faced four input patterns combining light strikes, heavy attacks, and supers. The first set closes to melee range. A second set varies spacing based on the weapon's reach. Each drill ends on victory, death or a 20-second limit.

| Weapon | Base damage | Melee clears / 16 | Spacing clears / 16 | Hearts lost across 32 drills |
| --- | --- | --- | --- | --- |
| Whip | 15 → 18 | 9 → 13 | 12 → 14 | 119 → 98 |
| Gauntlets | 13 → 15 | 12 → 13 | 13 → 12 | 111 → 109 |
| Razor | 24 → 21 | 16 → 16 | 15 → 15 | 57 → 63 |

- The whip struggled even when the player made room to use its reach. It gained six clears overall. Across the 21 matchups it won under both rules, mean clear time fell from 8.85 to 7.95 seconds.
- The gauntlets' short reach requires sustained contact. They kept 25 total clears. Across 24 matched wins, mean clear time dropped from 7.77 to 6.96 seconds. They traded one spacing win for one close-range win.
- Razor's strikes also launch projectiles. It kept the same 31 clears. Mean time for those fights increased from 6.05 to 6.65 seconds, closer to the other weapons.

These are deterministic observations from a small set of attack patterns. Human timing, other seeds, advanced builds and other blessings can produce different results. Changes apply to new expanded shaft campaigns. Existing recordings and suspended runs retain their original damage values.

## Reproducing the tests

From the game directory, use Node to run the following commands.

```sh
node tools/abyss/arsenal.ts --gravity
node tools/abyss/arsenal.ts --gravity --after
node tools/abyss/arsenal.ts --gravity --compare
node tools/abyss/arsenal.ts --gravity --compare --spacing
node tools/abyss/arsenal.ts --gravity --after --compare
node tools/abyss/arsenal.ts --gravity --after --compare --spacing
node tools/abyss/arsenal.ts --gravity --archive
node tools/abyss/arsenal.ts --gravity --after --archive
```

Campaign searches resume from the last completed room in `reports/arsenal/before` or `reports/arsenal/tuned`. The second campaign command covers the three changed weapons. Add `--one whip` to select a single campaign. Archive mode checks the recorded tick count, weapon, allowed commands, all 76 distinct seals, ten guardian victories and campaign win. Adding `--verify` also replays the inputs and compares the entire final state. Each archive is a compressed version 2 game trace.

## Full campaign results

Times are minutes and seconds of simulation at 120 ticks per second. Each recorded victory includes 76 distinct seals and all ten guardians. The baseline includes the scythe comparison run. The three revised weapons were run again from the bridge. The timing comparison above uses isolated fights because the campaign route search can take different paths.

| Weapon | Baseline | After tuning |
| --- | ---: | ---: |
| Scythe | 27:11 | Unchanged |
| Fangs | 31:30 | Unchanged |
| Cleaver | 27:17 | Unchanged |
| Whip | 25:31 | 23:31 |
| Greatsword | 25:49 | Unchanged |
| Spear | 25:25 | Unchanged |
| Bells | 26:40 | Unchanged |
| Grimoire | 22:47 | Unchanged |
| Gauntlets | 24:58 | 25:52 |
| Thread | 25:06 | Unchanged |
| Hourglass | 26:06 | Unchanged |
| Razor | 21:56 | 21:46 |
| Unwritten | 26:49 | Unchanged |
| Serpent | 26:05 | Unchanged |
| Devourer | 24:36 | Unchanged |
| Midas | 23:51 | Unchanged |
| Leviathan | 25:02 | Unchanged |
| Prophet | 23:18 | Unchanged |
| Labyrinth | 25:30 | Unchanged |
| Double | 25:57 | Unchanged |
| Zero | 24:26 | Unchanged |
| Paradox | 23:53 | Unchanged |
| Letter | 26:28 | Unchanged |
| Scarf | 26:58 | Unchanged |
