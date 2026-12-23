# Vertical Vania 1.2.0 release notes

**1.2.0 has not been packaged yet.** The newest installer is 1.1.0. The notes below describe what a package of 1.2.0 will hold.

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

## Saves
- Desktop saves are in the app data folder of `com.verticalvania.game`, under `saves`. Each slot has verified backups. Uninstalling keeps them unless you tick the box that deletes app data.
- Browser saves belong to that browser and address. Move them with **Save slots → Export** and **Import**.
- Saves of 1.1.0 open unchanged. They move to the new format once the Living World is on, and 1.1.0 then refuses them as newer and leaves them alone. Export a save first if you want to go back.
- Saves from 1.0.0 are converted when they are opened. Everything in them stays, and the untouched original is kept beside the new save. A descent that was under way first finishes under its old rules.
- **Going back to 1.0.0**: version 1.0.0 refuses the new format and leaves it alone. Open **Save slots → Older copies** and press **Export** beside "Save from before Afterfall", then import that file in 1.0.0. Progress made since the upgrade is not in it.
- Files from the first save format are converted as before.
- A save from a newer version is refused and left untouched.
- A suspended descent that uses a room pack needs that pack. Without it the descent is set aside until the pack is back or you abandon it.
- Saves stay on this computer. Cloud copies need a platform account that this build does not have, and the page says so.

## Known issues
- See `BUGS.md` and `AFTERFALL_KNOWN_ISSUES.md` for open issues, `TEST_RESULTS.md` for this version and `LIVING_IMPLEMENTATION.md` for the proof of each requirement.
- No person has played this version from start to finish yet. Recorded inputs prove that every room, puzzle, climb and floor can be cleared, but difficulty and pacing have not been judged by players.
- It has not been tried on a Steam Deck or with a physical controller.
- macOS and Linux packages have build instructions and a CI job, but have never been built or run.
- Contributor names have not been supplied, so the credits name the packs instead of people.
