# The long road

New Gravity of Sin campaigns take the long road. It keeps the continuous shaft and its fast falls and adds 45 stretches with machines, forks and winding halls, three kinds of giant fight, nine hidden rooms, nine trials, nine hunts, three errands and a playable Nadir. The aim is a first clear of about four hours. Nobody has timed a human run yet, see [what is still open](#what-is-still-open).

Descents that began earlier keep their route, giants and rules. Classic rooms, Quantum and challenges are untouched.

## For players

### Stretches

A stretch begins on a porch and ends at a closed floor. Finish it and the floor opens for good. Some stretches are wider than the shaft: the view follows you sideways.

- Strike a machine, or press **Interact** beside it. A line shows what it moves.
- Lanterns are checkpoints. A fall costs seconds and never opens or closes anything you have solved.
- A sign at a fork says what each path costs. Both paths meet again at the floor.
- After three setbacks on one stretch the pause page offers **Pass this stretch**. It opens the floor, without the prize.

Names in bold are forks.

| Circle | Machine | Stretches from top to bottom |
| --- | --- | --- |
| Limbo | A bell swings whatever hangs on its chain | The First Bell, The Procession, **Ropes or Water**, The Counterweight, The Falling Bells |
| Lust | Sails turn the wind | Torn Sails, The Collapsing Ballroom, Between the Hands, The Long Breath, **The Upper Palm** |
| Gluttony | Valves move water from room to room, and teeth open gates | The Flooded Larder, The Closing Throat, The Tooth Gates, What Floats, **Acid or Broth** |
| Greed | Weight moves the lifts | The First Scale, **The Long Haul**, The Twin Lifts, Read the Fractures, **The Toll Gate** |
| Wrath | Sluices turn a river that carries wrecks | The First Sluice, The Siege Barge, The Wreckers’ Cranes, Under the Battery, **Chains or Channel** |
| Heresy | Mirrors show which floors are real | The First Mirror, The Burning Library, Three Lenses, **Faith or Proof**, The True Face |
| Violence | Cut the anchors in order and the tendons move | The First Tendon, The Rising Tide, Between the Nerves, The Snare, **The Wound or the Vein** |
| Fraud | One string moves two things, the second one the other way | The First String, The Shaft and Its Reflection, The Puppet Stage, **The False Shortcut**, The Puppeteer’s Seat |
| Treachery | Cold stops whatever drifts | The First Frost, The Cracking Lake, The Footprint in the Ice, **Crevasse or Causeway**, The Hall of Hammers |

### Giants

Every circle has one of each kind. One of the three is a long fight.

| Kind | What to do |
| --- | --- |
| Living terrain | Climb it. Each heart lies one shelf course above the last. |
| Pursuit | Run its course, turn its own weapon against it, then strike. |
| Siege | Open its armor with the machine of the circle, fight close, leave before the hall falls. |

Each broken heart is a checkpoint with the platforms and dangers that the next heart needs. A lever that turns with every blow answers once to a whole string of blows.

### Sanctuaries

Pause in a sanctuary and open **The long road**.

- **Travel** to sanctuaries and chapel lifts you have found, and to your deepest place. Seals stay open and guardians stay down.
- **Workshop**: a gift that you may change at every sanctuary (Heavy landing or Long glide), and one piece of work for 60 shards. *Rend* favors blades after a dash, *Recoil* lifts you after a distant hit, *Tether* gives your dash back when you let go of the rope. No stretch needs any of them.
- **Open paths** lists what you have left behind. A camp bell adds where it is.
- **Challenges**: trials against the clock, and hunts for older guardians.
- **Stories** can be skipped at once and read again here.

A camp costs 10 shards and each project 20. The mason also starts the chapel lift of that circle, the bell keeper finds hidden doors, and the baker packs provisions for two bad falls. The straight way pays for all of it.

### Nadir and after

What you built, whom you helped and how you treated the other courier decide which way is open through the ruins. Then the pull of the world turns and you rise through nine memories in three groups, each with a lantern. After the guardian you carry the last letter home. **Back into the open world** on the last page opens the finished shaft again for whatever is left. The finished descent stays in the records.

## For developers

### Where things are

| Path | Content |
| --- | --- |
| `src/abyss/road/<circle>.ts` | The five stretches of a circle, written with `Plan` |
| `src/abyss/road/giants.ts`, `gadgets.ts` | The 27 halls and their machines |
| `src/abyss/road/nadir.ts`, `hidden.ts`, `annex.ts` | Rooms beside the shaft |
| `src/abyss/road/engine.ts`, `road.ts` | Machines, floors, checkpoints, travel, rewards and the diary |
| `src/abyss/road/ways.ts`, `tales.ts` | Travel list, open paths, stories, errands, prices |
| `src/view/road*.ts`, `public/road/works.webp` | Pictures. `node tools/road/works.mjs` paints the sheet |
| `src/ui/road.ts` | The book, stories, epilogue |

A stage lists the ways that finish it, as steps a player could take: `p3` stand on piece 3, `s1` use switch 1, `c2>0.95` wait for a machine. The pilot must be able to play every way with real presses. Old campaigns have no `road` in their state, so none of this runs for them.

Route revision 1 is stored in the save. Once a build with it has been released, change a stretch only together with a new revision.

### Checks

| Command | What it does |
| --- | --- |
| `npx vitest run tests/abyss` | Replays every recorded way and giant, leaves and resumes in every phase, checks shard income, rewards and saves |
| `node tools/road/pilot.ts [id] [--save]` | Searches every way of every stretch from its porch |
| `node tools/road/hunt.ts [row] [--weapon=bells] [--seed=11] [--save] [--photos]` | Fights the giants |
| `node tools/road/campaign.ts [weapon] [--seed=7]` | One descent from the bridge to the last letter, then a replay from a new save. `--check` replays what is stored |
| `node tools/road/fuzz.ts [seed]` | Random play in every stretch, room and hall, with a reload in the middle |
| `node tools/road/purse.ts` | Shards on the way against the price of camps |
| `node tools/road/ui.ts [built]` | Walks through every page of the road in Edge |
| `node tools/road/strain.ts [built] [comfort] [pad] [memory]` | Reduced motion with strong contrast and large text, a controller alone, twelve journeys between the first and the last sanctuary |
| `node tools/perf.ts --road` | Frame times on the recorded ways and giants |
| `node tools/road/look.ts <id> [still]` | Pictures of a stretch |
| `node tools/desktop.ts <program>` | Plays the packaged Windows program, also on the road, with saves of its own |
| `node tools/road/times.ts <folder>` | Reads exported saves of testers and compares each stretch with the plan |
| `node tools/road/forms.ts [--save]` | The rooms of the Nadir in every form that camps and pact give them |

Results are in [the automated tests of the road](ROAD_PLAYTEST.md) and in [performance](PERFORMANCE.md).

## What is still open

These need people or machines that were not at hand. Nothing in the source stands in for them.

| Open | Why it matters | How |
| --- | --- | --- |
| Five first-time players, then ten timed ones | Every length in the plan is an estimate. A median first clear of 4–5 hours is the target | [Playtest guide](PLAYTEST.md#the-four-hour-descent), then `node tools/road/times.ts <folder>` |
| A human speed route and a human completionist save | Targets are 60–90 minutes and 8–10 hours. The automated descents only show that a fresh save can be finished quickly and that one save can hold everything | The same diary |
| The lowest supported hardware | Nobody has named it yet. Frame times come from one laptop with Iris Xe graphics. With its processor at half speed the road keeps 60 pictures a second, see [performance](PERFORMANCE.md#a-slower-processor) | Decide on it, then `node tools/perf.ts --road --built` on such a machine |
| A real controller in long sessions | The controller test sends the buttons itself | Play Limbo with each supported controller |
| Setup on a clean Windows | An installer with the road was built on 24 December 2026. The program unpacked from it passed the desktop test twice, with a stretch, a giant and the Nadir. Setup, update and uninstall were not run, and it is not signed | Run the installer on a computer that never had the game |
