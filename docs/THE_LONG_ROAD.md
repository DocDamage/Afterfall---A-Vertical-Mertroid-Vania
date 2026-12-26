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

### The couriers' school

Nine halls before the bridge teach every mechanic: the Yard, the Rope Loft, the Fencing Hall, the Armoury, the Works, the Upper Works, the Reading Room, the Locked Gallery and the Bell Tower. A card names the present exercise and its button. **Pause** lists what is left, skips one exercise or leaves for the bridge. The halls use the machines, pictures and rules of the road itself.

### How the courier feels

Since 24 December 2026 the courier is drawn larger, blows reach about 45 percent further and take longer, a hit stops both sides for a moment, the dash goes further, enemies have about twice the health, giants 1.8 times and guardians 1.5 times as much, and there is a second jump in the air. Descents that are under way go on with it. Recordings from before replay under the rules of their time.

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
| `src/abyss/road/school.ts`, `lessons.ts`, `pupil.ts` | The nine halls of the starter area, their exercises, and the pupil who is lent every tool |
| `src/content/feel.ts` | Reach, weight, health and the second jump. `heavier(C)` lays them over finished content, so content revisions stay the same |
| `src/view/flood.ts` | The river under the ferryman: two sheets of water from wall to wall, waves at bow and stern, foam, spray and a sheet in front of the wading courier |
| `src/audio/ost.ts`, `tracks.ts` | Which piece belongs to which place, mood and moment, and how one gives way to the next |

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
| `node tools/road/pad.ts [built] [--rest] [--play]` | A person tests a real controller. A window says what to press and writes down what arrives |
| `node tools/perf.ts --road` | Frame times on the recorded ways and giants |
| `node tools/road/look.ts <id> [still]` | Pictures of a stretch |
| `node tools/road/pilot.ts [id] --again --save` | Plays the recorded ways again after a change of rules and searches only what no longer works. `forms.ts` knows `--again` too |
| `node tools/road/school.ts`, `exits.ts [--save]` | The school in Edge, and the way from every hall to the next |
| `node tools/road/pad.ts [built] --all` | A person tries all 177 moves with a controller. Tried moves are remembered |
| `node tools/ost-check.ts` | Measures the fades of the soundtrack in Edge |
| `node tools/clean.mjs` | Setup, first start, the desktop test, update and uninstall in Windows Sandbox |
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
| The lowest supported hardware | Nobody has named it yet. The owner accepted a slowed laptop as a stand-in: at 1.2 GHz on two threads the road keeps 60 pictures a second, see [performance](PERFORMANCE.md#a-stand-in-for-a-weak-computer). Weak graphics and little memory are not covered | Optional: `node tools/perf.ts --road --built` on a weak computer |
| A real controller in menus and long sessions | On 24 December 2026 the owner pressed every button of an Xbox controller, both sticks and the first moves, and felt the vibration. Everything arrived as it should. In a second test of 21 minutes the owner did 31 of 177 moves without an error, and the connection was lost once and came back. 146 moves, stories, levers and the book of the road were not tried by hand, and nothing was tried since the feel was changed after that test | `node tools/road/pad.ts built --all`, then `--rest` |
| Setup on a clean Windows | An installer with the school, the present feel and the soundtrack was built on 25 December 2026 (1.19 GB, not signed). The program unpacked from it passed the desktop test with 94 checks. Setup, first start, update and uninstall have not run yet. The owner decided to leave Windows Sandbox off and to wait for a real clean computer | [Setup on a clean computer](PLAYTEST.md#setup-on-a-clean-computer) |
