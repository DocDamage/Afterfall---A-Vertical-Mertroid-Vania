# Changelog

## Unreleased

### Go to Hell : GOD Won't Follow

- The title screen, window, desktop packages and exports use the new name. Save locations are unchanged.
- The nine circles now share one permanent campaign. Open both sides of each guardian gate, save at red arches and return to earlier districts with new movement abilities.
- Switch between Rook and Ember, master 24 weapons and rescue soldiers and demons in every circle. See the [campaign guide](OUTER_ROADS.md).
- The 15 wardens have grown. The Hollow Moon tracks the player with its eyes, raises its hands and sheds its crown at half health. Seven wardens now play their full defeat animations.
- The Cathedral gun glows, tilts and recoils. The bridge waits for the last enemy’s defeat before advancing. Rook, Kit and Ember gesture in time with their lines.
- The [controller playtest](CONTROLLER_PLAYTEST.md) records the full route and revised guardian fights. The [2:58 story trailer](docs/trailer/go-to-hell.mp4) and [new screenshots](docs/screenshots) show the current game.

### The long road

New Gravity of Sin campaigns are built for a first clear of about four hours. Descents that began earlier keep their route, giants and rules. See [the long road](docs/THE_LONG_ROAD.md).

- 45 stretches in the shaft, five in every circle, each around one machine: bells, sails, valves, scales, sluices, mirrors, anchors, strings and frost. Ten of them fork into two ways with a cost of their own, and nine wind through halls twice as wide as the shaft
- The 27 giants have three jobs now: climb it, run from it, or open its armor. Every hall has machines and dangers of its own, and every broken heart is a checkpoint that restores them
- Nadir is a place: ruins shaped by camps and by the pact, nine memories that rise in three groups, a new last page and a way back into the open world
- Travel between sanctuaries, chapel lifts and the deepest place. Two gifts, three pieces of work for the workshop, and camps with lasting use
- Nine pilgrims whose answers return a circle later, three errands, nine hidden rooms, nine hunts and nine trials against the clock
- Checkpoints at lanterns, hearts and guardian phases. A stretch can be passed after three setbacks
- Every descent on the road keeps a diary of active time, retries and choices per stretch. `tools/road/times.ts` reads it from exported saves
- A lever that turns with every blow answers once to a string of blows

### Gravity of Sin

- In new descents, Bells deal 50% extra direct damage to giant hearts during attack warnings. Thread deals 20% extra direct damage to a heart after its first wound.

- New descents include 27 giant fights in the shaft. Each has three breakable hearts, a checkpoint per heart and a shard reward. Earlier saves and recordings retain the original route.

- All 24 weapons gain 5% power before rounding in new shaft campaigns. Previous balance adjustments remain in place.

- New shaft campaigns add high-speed dives, impact landings, a hunting flock, close-pass rewards and a camera that follows the fall.
- Each circle has a local rule. Camps, death scars, broken shelves and the Fallen Courier carry consequences into future descents.
- Campaign playtests led to stronger whip and gauntlet hits and reduced Razor damage in new Gravity of Sin runs. See the [weapon playtest](docs/WEAPON_PLAYTEST.md).
- Six cursed blessings and 24 weapon effects are explained on the Gravity of Sin pause page.
- Ten campaign guardians have live arena phases, including moving platforms, reversing gravity and an ascent through nine memories. Sanctuaries offer practice, and automatic checkpoint retries are optional.
- Existing runs and recordings keep their original simulation rules. See the [player guide](docs/GRAVITY_OF_SIN.md) for controls.

### Other changes

- Improved courier and warning visibility, menu focus, scrolling and currency icons. Combat quiets the backdrop and shortens arrival text.
- Storms follow flash strength and background depth. Zero particles hides supplemental animations while gameplay warnings stay visible.
- Fixed concurrent audio playback exceeding the shared voice limit. Added credits for Epic Stock Media and Pozac.
- Added verified private media restoration, a continuous Abyss memory check and a first-seal traversal test.

A new face for every page and a much fuller world of small sounds and lights.

- The display, title, pause page, settings, shops, equipment, map, archive and endings follow the living manuscript design, with twelve painted places behind the pages
- 561 supplied one-shot sounds: footsteps for every world, a swing and a contact for each of the 24 weapons, voices for 20 kinds of creatures, guardians, doors, finds, side places and menus
- 298 supplied pixel effects: contacts, dust, shots, guardians, finds, auras, menu lights and weather for every world. Reduced motion and the particle setting apply to all of them

## 1.4.0

The Abyss. New expanded campaigns fall through one shaft of thirty thousand metres. It is on from the start and can be switched off under Settings. Descents that began without it keep their route and rules, and every earlier recording still plays tick for tick.

- One continuous fall from the bridge to the last guardian: 6,000 ledges in nine circles, each with six regions. The camera never cuts between them. Only guardians, chapels and the old halls are rooms of their own
- 76 seals close the way until the act of their circle is done: bells, swings, mouths, scales, surges, pages, thorns, mirrors and ice
- A broken seal is kept. The next descent, and the one after a defeat, can begin below it
- 63 set pieces: six in every circle and one great scene each. Every one has an answer of its own
- Four planes. Some ledges lead deeper into the picture or closer to it
- Blood, slime and mud run from ledge to ledge, slow or throw the courier, freeze, and carry a shock
- Rib walls, fountains, hives, bone piles, heart veins, hands, gas lanterns, springs, ten materials with a behaviour of their own, and ledges that lift, swing, break, bite and blow
- The first chapel of a circle leads to its old rooms with their bell, cache, broker and vault. Dens and secrets from before stay where they were. 111 hidden chapels hold a find each
- Seven things of one angel, and three endings to her story
- Thirty rare signs
- Creatures of the bestiary guard the ledges with their full attacks
- A chronicle of circles, set pieces, the angel and signs, from the pause page
- Three new controls: nearer plane, farther plane, turn the valve. Keyboard 1, 2 and 3, controller LB with the D-pad
- Arenas, Sanctuaries and side rooms carry the ledges and ornaments of their circle
- Five sounds, muffled by distance, with captions
- Saves move to format 6 the next time they are written. The save from before is kept and can be opened again

## 1.3.0

The Unbound Update. It is on for new expanded campaigns and can be switched off. Descents that began without it keep their rules, and every earlier recording still plays tick for tick.

- Twelve hidden relic weapons join the twelve known ones. Every one of the 24 has 25 techniques: light and heavy strings, a delayed branch, a charge, launcher, plunge, sprint, slide, riposte, reversal, backstab, grapple, execution, wall slam, an art and an ultimate
- A swap in the middle of a string becomes a finisher of both weapons: 66 named pairings and one for every other of the 276 pairs
- Sixteen traversal techniques, from the scarf swing to the scarf parachute, paid with strength and free to lead into an attack
- An eighth form, Unbound, and a step, a finisher and mastery for all forms. Overdrive, and a power from each of the 22 guardians
- 78 creature species, 18 minibosses in dens of their own, nine hunters that follow, nine legendary creatures that keep their weather
- The 22 guardians have parts that break, a third form with new drawings, more attacks and rematches
- The twelve creatures of the Afterfall chapter live in the annexes once their letter is home, and come through the open lift into its circle
- Wind and falling ash can be seen in the rooms. The weather turns with a descent and with a visit home, and wind lifts the parachute
- Eleven murals, brass walls and undercrofts with sound seals, passages between them, and eleven hidden routes with a mark to beat
- A room of one's own with twelve gifts to place, a fox, visitors, a harp, six coats and six scarves
- Letters, survival, traversal trials, weapon challenges, a flawless run, an eclipse, and practice against everything already met, with playback of your own inputs and a list of every blow
- Fifteen arrangements in two layers and 245 effects with captions
- Pages for arsenal, techniques, traversal, forms, powers, codex and home; nine more controls for keyboard and controller, all of which can be changed
- Every figure is drawn from the painted cast. Figures are sharper at every size, and a setting keeps them at full quality or switches dynamic resolution off
- Bodies of several painted guardians, residents and creatures no longer let the room show through, and pale paper around them is gone
- Scarves and blades that the supplied cutting lines had clipped are whole again
- Fixed: a stutter when the first rubble of a session fell
- The finished build no longer carries files of the replaced figures
- Saves move to format 5 the next time they are written. The save from before is kept and can be opened again

## 1.2.0

The Living World, an update of the expanded game. It is on for new expanded campaigns and can be switched off. The original descent, Afterfall and all their recordings are unchanged.

- Iri rests, looks at the weapon, sits, reads and falls asleep when left alone, and answers cold, wind, water, light and danger
- Ten additions to the movement, all optional: banking speed, thread cancel, bell skip, blade surfing, phantom step, recoil launch, enemy vault, water skim, chain descent and gravity slingshot
- Enemies hesitate, flee, surrender, lie, search, guard each other and learn from repeated openers. They can be spared
- Eleven living circles, eleven rare moments, ten secret encounters and five quiet sequences, all with a certain chance after a few visits and a rehearsal in the Museum
- A day at the Last Station: residents work, eat, talk, play and rest. Weather behind the windows, a train with silhouettes, a keyboard with a hidden melody
- Ten anomalies in Quantum and a walk of two rooms to every hidden guardian
- Ten layered scores and 75 effects
- Fifteen achievements, titles, letters that were never sent, and a ghost of the last fall
- Twenty-one improvements of the interface: notes on the map, a map of falls, searchable moves, watched combinations, compared upgrades, restart at the checkpoint, hints in three strengths, damage numbers, enemy bars, colours of warnings, sizes of every display and more
- The title grows with the profile
- New painted drawings for the courier, residents and guardians
- Fixed: the switch "Show input history" had no effect in 1.1.0
- Saves move to format 4 when the Living World is on. Saves of 1.1.0 open unchanged

## 1.1.0

Afterfall, an expansion of the finished game. It begins with a sealed letter beside the first Sanctuary bell and can be declined. The original descent, its numbers and its recordings are unchanged.

- The Last Station: a free hub with a workshop, practice ring, research portal, garden, residence, museum, music room, map and challenge board
- Nine letters, each with a hidden annex, a puzzle, a resident to bring home, an upward climb and a choice that is remembered. Three endings
- Eight new weapons, 40 techniques, a second weapon in reserve, swaps that continue a chain, weapon skills, Style grades, executions, ledges, rails and directional parries
- Seven forms, one for each of the sins
- Expanded Quantum: ten more worlds with 40 floors and a rule and an ability of their own. Classic Quantum stays available
- Eight hidden guardians, each with three phases, a seal and a technique to learn
- Seven events that change a circle, switched on with a lever and announced one circle ahead
- Ten challenge modes: New Game+, Boss Rush, Ascension, Daily Descent, Hardcore, Expedition, Style Trials, Randomizer, Infinite Descent and Nightmare
- Practice with single steps, guided attack routes and any phase of a guardian already met. Photo mode, bestiary, journal, records, a racing ghost and a clock
- Assistance: incoming damage, game speed, parry window, ledge grace, held attack, aiming help. Separate sliders for flash, shake, camera, particles and vibration
- Eight optional alternative lessons as a room pack, off by default
- Saves move to format 3. The save from before is kept and can be opened again
- The Windows package is smaller than 1.0.0 although it holds more, because its sound is packed without loss

## 1.0.0

First complete version.

- The whole descent: the bridge, nine circles with a lesson, a trial, a vault, a guardian and a Sanctuary each, Nadir, the ending and the credits
- Quantum: the endless well with three layouts, mirrored floors, three guardians and a card draft after every loop
- The optional Reaper arena
- Four weapons with 15 techniques and a Super each, 12 relics, Broker upgrades and blessings, altars, memories, the Echo
- Three save slots with backup, recovery, export and import
- Keyboard and controller with rebinding, captions, larger text, high contrast, reduced motion, game speed and damage assistance
- Room packs: scaffold, validate, import, and switching for rooms not yet reached
- Web build and Windows package
