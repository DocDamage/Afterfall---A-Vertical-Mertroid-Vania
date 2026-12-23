# Vertical Vania 1.4.0 release notes

This version brings the Abyss. The web build and the Windows installer are made and tested. macOS and Linux packages are not made.

## Before you install
- The Windows package is **not signed**. Windows may show a warning from SmartScreen. Compare the file with `SHA256SUMS` before you run it.
- Windows 10 or 11, 64-bit, with a graphics chip that supports WebGL 2. The window uses Microsoft WebView2. Windows 11 already has it. If it is missing, the installer downloads it from Microsoft, which is the only time a connection is needed.
- The download is about 1 GB, and the installed game takes about the same space. It works offline, sends nothing and does not update itself.

## Afterfall
- Ring the first Sanctuary bell after Limbo and read the sealed letter there. A save that has finished the story also finds it on the title screen.
- Saying no changes nothing. The letter stays where it is.
- A build without the expansion can be made with `VITE_AFTERFALL=off`. It plays the original game only.

## Living World
- It is on for new expanded campaigns. Settings → Living World holds a switch for each part and one to put all of them back.
- Ranked and seeded challenges never use it.

## Unbound
- It is on for new expanded campaigns and has a page of its own under Settings, where it can be switched off.
- A descent that was under way first finishes under its old rules. The next one has everything new.
- Begin with the inscription near the first lesson. It teaches two traversal techniques and leads to the first hidden weapon.
- Practice lends every weapon and technique.
- Creatures from the annexes come into the circles once their letter is home.
- **Lock character quality** is on from the start. On a slow computer the scenery gets softer first, never the figures.

## Abyss
- New expanded campaigns fall through one shaft of 30,000 m. The switch **The long shaft** under Settings → Unbound brings the older rooms back for the next descent.
- A descent that was under way first finishes on its old route.
- Every circle has seals. Break one and the next descent can begin below it.
- The first chapel of each circle leads to its old rooms with their bell, cache, broker and vault, and back.
- Crossing planes and turning valves uses 1, 2 and 3, or LB with the D-pad. All three can be changed. Assignments you made before stay. If one of these keys was already in use, the new action starts without a key.
- Challenge modes, Quantum and practice are unchanged.
- An Echo that lies in the shaft moves to the first room of its circle when the shaft is switched off.
- The pictures are cruel: blood, flesh and bone. **Reduced motion** calms the shaft. **High contrast** draws a thicker line on every ledge and a darker ground behind the courier and the foes.

## Saves
- Desktop saves are in the app data folder of `com.verticalvania.game`, under `saves`. Each slot has verified backups. Uninstalling keeps them unless you tick the box that deletes app data.
- Browser saves belong to that browser and address. Move them with **Save slots → Export** and **Import**.
- Saves of 1.1.0, 1.2.0 and 1.3.0 open unchanged. They move to the new format with their next save. The save from before is kept beside it and can be opened again under **Older copies**. The earlier version refuses the new format as newer and leaves it alone.
- Saves from 1.0.0 are converted when they are opened. Everything in them stays, and the untouched original is kept beside the new save. A descent that was under way first finishes under its old rules.
- **Going back to 1.0.0**: version 1.0.0 refuses the new format and leaves it alone. Open **Save slots → Older copies** and press **Export** beside "Save from before Afterfall", then import that file in 1.0.0. Progress made since the upgrade is not in it.
- Files from the first save format are converted as before.
- A save from a newer version is refused and left untouched.
- A suspended descent that uses a room pack needs that pack. Without it the descent is set aside until the pack is back or you abandon it.
- Saves stay on this computer. Cloud copies need a platform account that this build does not have, and the page says so.

## Known issues
- See `BUGS.md` and `AFTERFALL_KNOWN_ISSUES.md` for open issues, `ABYSS_IMPLEMENTATION.md` for the proof of the shaft and what is open there, `TEST_RESULTS.md` for this version, `UNBOUND_REPORT.md` for what is complete and what is not, and `UNBOUND_IMPLEMENTATION.md` for the proof of each requirement.
- No person has played this version from start to finish yet. Recorded inputs prove that every room, puzzle, climb and floor can be cleared, but difficulty and pacing have not been judged by players.
- The balance of the new weapons, creatures and challenges is a first setting. Weapons share twelve drawings for 25 techniques, and creatures have four drawings each.
- It has not been tried on a Steam Deck or with a physical controller.
- macOS and Linux packages have build instructions and a CI job, but have never been built or run.
- Contributor names have not been supplied, so the credits name the packs instead of people.
