# First-session playtest

Use a new temporary save. Keep the tester's usual controller, display and accessibility settings. Record the build, input device, screen size and any options changed. Ask the player to say what they notice. Give no directions until they ask for help. Label any assisted task.

| Task | What to observe | Record |
| --- | --- | --- |
| Start a descent and leave the bridge | Can the player find their character and tell where a fall will land? | Time to first ledge, missed landings |
| Reach the first locked seal | Can they identify the bells, strike both and drop through? | Time to solve, hint used, deaths |
| Fight beside moving scenery | Can they locate the courier, see the hazard boundary and hear its warning? | Missed cues, cause of each hit |
| Explain the HUD after collecting shards | Can they distinguish carried and secured currency and name the current region? | Misread labels or icons |
| Find flash strength and particles | Can they see the selected control and discover rows below the fold? | Navigation mistakes, preferred levels |
| Suspend, quit and return | Do they resume where expected with correct health and seal state? | Any discrepancy |
| Continue for 15 minutes without prompting | Where do encounters feel repetitive or disproportionately difficult? | Depth, retries and voluntary stopping point |

Afterward ask which death felt unfair, which action was most satisfying, and what they expected to happen next. Compare the first attempt with a repeat on the same seed. Separate input confusion from combat difficulty. Prioritize lost progress and missed danger cues before changing damage or encounter frequency.

## Session record

| Build and device | Depth | Task | First attempt | Repeat | Player's words | Follow-up |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

## The four-hour descent

Observe at least five new players before changing any lengths, and time at least ten before a release. The game keeps the clock itself: every Gravity of Sin campaign on the long road writes a diary with active time, deaths, retries, seals and optional stops for each stretch, and time, setbacks and chosen paths for each room. Pauses, menus and loading do not count. Stories do. The diary stays inside the save until the player exports it.

### Before the session

1. Install the build under test on the tester's own hardware and write down device, screen, input and any options changed.
2. Start with an empty save slot and choose **Gravity of Sin**. Leave difficulty, hints and assists as they are.
3. Agree on several sittings. Four to five hours is the target for a first clear, never a goal that the player should hear about.

### During the session

Say nothing until the player asks. Write down the time of each request for help and mark that room as assisted.

| Watch | Question to answer |
| --- | --- |
| The bridge | Does the player look down, land safely and choose a blessing without help? |
| First bell in Limbo | How long until the player sees that the bell moves the platform? |
| Every fork | Can the player say what each path costs before choosing? |
| First giant of each role | Does the player understand that this one is climbed, fled from or besieged? |
| Sanctuary | Does the player find the gift, the camp work and the way back up the shaft? |
| Quitting and returning | Does the player stand where they expected, with the same choices and prizes? |
| Upside-down memories | How long until up and down feel right again? |
| Ending | Does the player see consequences of an earlier decision, and what is still open? |

### After the session

1. Open **Saves**, export the slot and name the file after the tester's number, never after the person.
2. Run `node tools/road/times.ts <folder with the files>`. Add `--csv` for a table.
3. Compare the median of each stretch with the plan. Less than 70 % is marked short and more than 140 % is marked long.
4. Record abandoned descents and where they stopped separately. The tool lists them below the medians.
5. Ask which room felt unfair, which one the player would show a friend, and where they wanted to stop.

| Tester | Build and device | Sittings | Active time | Longest room | Assisted rooms | Player's words |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

If a stretch is short, add a decision or a new use of a learned move there. If it is long, take repeated travel out first. Never raise the health of an enemy to reach a time.
