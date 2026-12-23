# Bugs

## Open
None recorded.

## Fixed
- Entry jump on the bridge hit an invisible ceiling.
- Scripted placement in an inverted room dropped the courier straight into the current.
- Resonance lost 0.001 on the tick of a hit, so 2.00 became 1.449 instead of 1.45.
- Collecting a shard before the area's music had loaded stopped the game.
- The death summary could fail while its save was still being written.
- Notices, and the warning that progress is not being saved, were invisible on the title screen and in menus.
- Pause pressed during a short save was lost.
- Some rows of the loadout and the circle list could not be reached with the arrow keys.
- Opening a room could stall long enough to pause the game.
- Medium quality used up to 495 MiB of textures.
- A hard horizontal line showed under full-width floors.
- Moving only a slider left "Save settings" switched off, so a volume change could be kept only by leaving the page.
- The Scythe, Cleaver and Whip could not perform their counter after a parry.
- A chain ended when a dash, slide or grapple was cancelled out of a hit.
- A room pack with errors could still be tested and listed as valid. A valid pack was never found by its test descent, so none could be installed.
- The shade behind the status display ended in a hard line in tall windows.

### Found and fixed while adding Afterfall
- The Station kept the title music after a quick resume, because its sounds opened after the place was announced. Found by playing the packaged program.
- Leaving the music room left the Station silent.
- After a pause, a key that was let go and pressed again within one frame stayed dead until it was let go once more.
- One failed read of a picture left it missing until its room was loaded again. Every supplied file is now asked for twice.
- When the artwork of the room after next could not be read, the error page could return right after a successful retry.
- Walking onto a lift did not board it.
- An invader of Heavenfall that had been brought down did not stay down, because the ordinary stagger overwrote its timer.
- Saves with expansion progress were refused when read.
- Hints of the expansion could not be read over bright rooms.
- Changing the language left old words in the status display.
- Endless play kept every input since the start in memory.
- Skipping an event was accepted when none was ahead.
- Picture pieces, practice routes, single steps, letting an event pass and starting a puzzle again existed in the rules or the content but had no page.
- The tests of the desktop program took a minute because one of them unpacked a long song. They take 12 seconds now.

### Found and fixed while adding the Living World
- "Show input history" had no effect in 1.1.0, in practice and elsewhere. It now shows the last 120 ticks.
- The desktop package would have left out the painted cast and the new media, because its list of folders was not extended.
- After continuing from the title, the new title music kept playing and the music of the place never started. Found by the sound lane of the play test.
- The page keys beside the tabs of the settings were cut off with large text.
- A soft step to the left turned the view for a moment.
- "One step" did nothing after the end of a watched combination.
- Descriptions of moves showed raw key names in braces.
- Some fields of the moves and settings pages could not be reached with the arrow keys.
- Rain at the Station fell beside the windows and mist could not be seen.

