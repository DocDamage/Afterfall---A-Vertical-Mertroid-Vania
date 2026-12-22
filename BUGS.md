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
