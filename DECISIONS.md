# Decisions

Choices made where the plan was silent or two documents disagreed.

## Rules
- `Courier moves.md` replaces the older single-strike rules. Its move priority is followed literally, so counter, wall and hook strikes come before pogo.
- A buffered jump resolves after landing on the same tick. The last useful press is 13 ticks before contact.
- Slide starts the dash cooldown. Roll does not.
- A missed strike does not continue a chain. Any strike destroys a soft projectile without paying Soul.
- Echo guardian and draft rooms use normal gravity.
- The upper edge of a Quantum floor is always closed. The bridge has no ceiling so the entry jump stays free.
- Sentinel's frontal block is ignored by break and burst effects.
- Tainted Pendulum's 35% applies to pogo damage. The Nadir victory secures the whole remaining pouch.
- An Echo beside a Quantum guardian holds the introduction until it is resolved or the courier crosses the centre.
- A hit retains its exact Resonance for one tick before decay starts.

- A dash, grapple or slide out of a confirmed hit carries the chain on, as `Courier moves.md` section 4 describes. The follow-up strike therefore does not open the guard again.
- The swing that parries gives way to its counter at once. With the literal rules the Scythe, Cleaver and Whip could never counter, because their swing outlasts the 30 ticks in which a counter is allowed.
- Packs can be switched during a descent. Rooms that already exist are never swapped, and a pack whose room is loaded cannot be switched off.
- A pack with any rule error is refused as a whole. A sealed room is refused without a search.

## Presentation
- Artwork must be on the graphics card before a room opens. Play waits at the door instead of stuttering inside.
- Atlas pages are cropped to their drawings and scaled by quality: High keeps the supplied size, Medium and Low reduce it. The whip's courier page loads only with the whip.
- When frames stay above 22 ms for three seconds the drawing resolution drops to 85%, then 70%. It returns after ten good seconds. "Good" is under 17.5 ms because a 60 Hz display never reports less than 16.7.
- A gap of more than 250 ms pauses the game instead of catching up.
- Purchases, bells, victories, drafts, deaths, caches, memories and the doors of guardian, Sanctuary, Reaper and Quantum rooms wait for the save. Ordinary rooms save in the background.
- The line between Nadir and Quantum plays on "Enter the seed". The lock icon is drawn from shapes because no lock picture was supplied for its size.
- A suspended descent reopens on the shop page where the last purchase was made.
- In windows taller than 16:9 the view shows more of the shaft. In wider windows it shows more of the walls.

## Desktop
- Media is about 1 GB after packing, so it ships beside the program and arrives through a read-only `media` protocol. Only plain file names with known endings are served.
- One running copy is enforced with a locked file in the app data folder, because the lock also protects the saves when a second copy starts at the same moment.
- The installer is per user and unsigned. No signing credentials were supplied and none were requested.
- The Windows installer may fetch WebView2 from Microsoft on computers that lack it. The game itself opens no connection.

## Technology
- TypeScript is pinned to 6.0.3 because typescript-eslint does not support 7.
- `game/public` is about 2.7 GB with the expansion. Vite does not copy it. `tools/media.mjs` mirrors changed files into the build.
- Saves compare generation and commit number inside the storage transaction, so an old window is refused.
- Route proofs are input recordings found by a search over the real simulation (`src/world/prover.ts`). They prove that a room can be cleared with starter equipment. They say nothing about human difficulty.

## Afterfall
- The rules of the expansion sit in `src/afterfall` and are called through `src/sim/hooks.ts`. The supplied modules are kept byte for byte in `src/afterfall/kit`, `src/audio/afterfall.js`, `src/view/animation.js` and `src/view/story.js`.
- A descent without the letter has no expansion state at all. That is what keeps every recording of 1.0.0 valid.
- A save from before is copied, read back and compared before the first save in the new format. If the copy fails, nothing new is written.
- New actions take only free keys. A player who has changed nothing gets R, T, G and F, because the keys named in the chapters (Q and E) already belong to the Super and to Interact. The settings page offers the written keys and lets the player decide who keeps them.
- The four original weapons keep their original courier drawings. The finished motion exports are used for the eight new weapons, all swaps and executions.
- Texts are looked up by their English source text instead of invented keys. `npm run strings` lists them and finds two meanings under one text.
- In the ferry annex the three mooring rings take the place of the two plain hooks of the room until they are linked, and the ninety ticks between rings count only while no rope is in hand.
- In the Unwritten Library a wrong mirrored door leads back to the entry once on a visit to a floor. After that the way is open, so nobody is held there by guessing.
- Forms, weapon techniques and executions rest in Sanctuaries and in the Station, so nothing can be spent by accident in a safe room.
- The lantern moth shows a faint seal near a hidden entrance once six letters are home. This is how the hidden symbols of the lantern were read.
- Iri's face in conversations comes from the supplied opening painting, because the portrait set holds the residents only.
- Furniture of the Station and small props without a supplied drawing are painted in code in the same colors.
- The side reward of a Quantum floor uncovers one quarter of the painting of that world in the archive. No new picture was made for it.
- Practice follows a route by the names of the attacks and never presses anything for the player.
- The package holds no speech, so there is no speech slider.
- Sound in the Windows package is packed without loss and unpacked by the program. The files in `public` and in the web build stay as supplied.
- The first studies of the expansion package (`actors/` and `manifest.json`) are not shipped. The finished exports replace them.
- A recording of input stops after 120,000 changes, so endless play does not collect memory without limit.
- No playable place lies above the bridge. Ascension ends there and Heavenfall opens no way up.

## Living World
- The rules sit in `src/living` and are called through the same hooks as Afterfall. A descent without `lw` in its state plays exactly as before.
- The Leisure key is B. The chapter names V, which already belongs to the weapon skill. A controller has no free button left, so it opens the quiet actions from the map page, as the chapter allows, and a button can be assigned under Settings. A tap opens the quiet actions, holding it walks softly.
- Platforms of this game have no solid underside, so the help at a blocked upward corner acts on walls and gates only.
- The reverb send for the original scores sits in `src/audio/tap.ts`. The chapter names `verticalAudio.js`, which is supplied and stays untouched.
- A link of a chain descent does not use up the lock of 8 ticks, otherwise four links could not follow each other.
- One import path in the vendored `src/audio/livingworld.js` was changed to its new folder. Everything else of the kit is used byte for byte.
- The parts of the growing title stand on the deck of the bridge, because the menu would cover the places given in the kit.
- Saves use format 4 only when they hold a Living World record. An earlier build calls such a save newer and leaves it alone.
- A visit to the Station counts for greetings and the train only after another room was cleared.
- A guardian phase that is tried again keeps every find of the first try.
- An Ascension that jumps by anything but one room counts as a shortcut.
- The campaign is proved twice, with and without the ten movement additions.

## Unbound
- The package suggests opening its own page in a frame. The request asks for a native integration, so its tables are used as data and everything else was written against the rules, drawing, sound and pages of the game.
- The first twelve weapons keep their numbers. New techniques are added around them, so old recordings and habits stay valid.
- The 88 rooms of the package are an own challenge, The 88 Letters. Its creatures, dens, inscriptions and chambers stand in the circles of the story, in Quantum and in the annexes.
- The twelve creatures of the Afterfall chapter live in an annex once its letter is home, and come through the open lift into its circle. Before that an annex stays the quiet riddle it was.
- Seeded and ranked contests keep the earlier rules, otherwise old results could not be compared.
- The eleven hidden routes and all dens are side rooms. No old room was changed, and no passage leads around a guardian.
- Using the same traversal technique again without touching the ground costs its price once more each time. Otherwise some of them would carry the courier anywhere.
- Damage, health and prices of the package were starting values. Creatures of rank keep their share of extra health, and strings lose hold of a creature after a while. No person has judged the balance.
- Weather is drawn as wind or falling ash. The other two kinds are still air.
- Supplied drawings with holes, pale paper or clipped scarves were finished in copies. One guardian, God, stays as supplied because finishing it damaged its glowing core.
- Saves use format 5 only when they hold an Unbound record.
- Practice playback starts where the recording starts. **Record from here** moves that moment. It is kept in memory only.

## Abyss
- The kit ships a complete small game with its own courier. Only its world is used: ledges, liquids, set pieces, creatures' places and story. Movement, blows, wounds, enemies, rewards and saves stay those of the game, otherwise there would be two of each.
- The kit's files are copied unchanged and wrapped. A newer kit can be put in their place, and a test says when they differ.
- The older rooms are not thrown away. The first chapel of each circle leads to its lesson, trial and vault, and guardians and Sanctuaries stand at the end of the circle. So every bell, cache, broker, den and letter keeps its place and its record.
- Only a plain new campaign takes the shaft. Contests, Quantum, practice and seeded chapters keep the older rooms, otherwise old results could not be compared.
- A broken seal counts like a rung bell for the next start. Thirty kilometres in one life would be too much to ask.
- Results of sine, cosine and the exponential function are rounded to micrometres before the rules use them, because browsers and Node disagree in the last digit.
- The pale paper around the painted organs was cleared in copies. The package keeps its originals.
- Saves use format 6 only when they hold a record of the shaft.
