# Vertical Vania 1.0.0 release notes

## Before you install
- The Windows package is **not signed**. Windows may show a warning from SmartScreen. Compare the file with `SHA256SUMS` before you run it.
- Windows 10 or 11, 64-bit, with a graphics chip that supports WebGL 2. The window uses Microsoft WebView2. Windows 11 already has it. If it is missing, the installer downloads it from Microsoft, which is the only time a connection is needed.
- The game needs about 1.5 GB. It works offline, sends nothing and does not update itself.

## Saves
- Desktop saves are in the app data folder of `com.verticalvania.game`, under `saves`. Each slot has a backup. Uninstalling keeps them unless you tick the box that deletes app data.
- Browser saves belong to that browser and address. Move them with **Save slots → Export** and **Import**.
- Files from the first save format are converted when they are opened. Shards, best depth, weapons and settings carry over. An unfinished descent does not, and the original file is kept inside the new save.
- A save from a newer version is refused and left untouched.
- A suspended descent that uses a room pack needs that pack. Without it the descent is set aside until the pack is back or you abandon it.

## Known issues
- See `BUGS.md` for open issues and `TEST_RESULTS.md` for what has and has not been tested.
- No person has played this version from start to finish yet. Recorded inputs prove that every room and guardian can be cleared with starter equipment, but difficulty and pacing have not been judged by players.
- macOS and Linux packages have build instructions and a CI job, but have never been built or run.
- Contributor names have not been supplied, so the credits name the packs instead of people.
