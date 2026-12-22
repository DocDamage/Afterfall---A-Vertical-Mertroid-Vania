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
- Media is about 1.4 GB, so it ships beside the program and arrives through a read-only `media` protocol. Only plain file names with known endings are served.
- One running copy is enforced with a locked file in the app data folder, because the lock also protects the saves when a second copy starts at the same moment.
- The installer is per user and unsigned. No signing credentials were supplied and none were requested.
- The Windows installer may fetch WebView2 from Microsoft on computers that lack it. The game itself opens no connection.

## Technology
- TypeScript is pinned to 6.0.3 because typescript-eslint does not support 7.
- `game/public` is about 1.4 GB. Vite does not copy it. `tools/media.mjs` mirrors changed files into the build.
- Saves compare generation and commit number inside the storage transaction, so an old window is refused.
- Route proofs are input recordings found by a search over the real simulation (`src/world/prover.ts`). They prove that a room can be cleared with starter equipment. They say nothing about human difficulty.
