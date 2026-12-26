# Vertical Vania · Director’s cut

These notes describe the earlier release. See [the current campaign guide](OUTER_ROADS.md) for controls, progression and save rooms.

[In-game gallery](reports/director/index.html) · [Controls and secret entrances](OUTER_ROADS.md) · [Artwork and prompts](docs/DIRECTOR_ART.md) · [Opening and quiet rooms](docs/OPENING_ART.md)

## First ten minutes

Start the current campaign or continue an outer-road save. At **The Twin Bells**, go west, beat the guard and pass the bell. The first hall, **The Choir Walk**, gives you a letter. Find it under **Pause → Dead letters**. Follow the high arches through **River of Brass** to **The Drowned Cathedral**. Strike the bell in the nave to change the water level. Look for the figure on the right balcony.

Take the low exits to fight through the courts. One crest from each pair opens a district’s guardian gate. Try high routes, both sides of damaged walls and the undersides of balconies. You can cross between the east and west roads without retracing the shaft.

## Combat

Defeat six enemies with one weapon. Tap **down**, release it and immediately press **forward + light attack** together. The timing window is about a third of a second. The command has a short cooldown. Check **Pause → Equipment & bestiary → Mastery** to see each weapon’s move.

- **Whip** draws in a target and reflects shots. For the regular whip, hold light attack after the snap to guide the slack chain. Aim at a ring to grab it.
- **Scythe** tosses a target behind you. Try it when other enemies are closing from both sides.
- **Gauntlets** launch and follow a foe. **Spear** pins and vaults.
- **Greatsword** sets up a counter. **Hourglass** remembers a safe foothold.

There are 24 techniques. Some use a ground wave when a suitable target is out of reach. Heavy blows can throw foes into other enemies. Repeated blocks can break a sentinel’s guard.

Both equipped elemental signets now count. Hollow Fang’s healing and the Postmaster’s Seal’s air-dash recovery have independent cooldowns. The Courier has a little extra time to parry. Ember’s dash burns nearby enemies and can cross silver screens. Pick either traveller from Pause. They share equipment, mastery, mail and the map.

## Exploring and equipping

Open the map with **M / LB**. Zoom out using **− / LT** for regional routes and then the nine-circle overview. Zoom in with **+ / RT**. On a local map, pan, press **P / right stick click** to cycle the marker, then press **X** to place or remove it. The flag, reward, danger and return markers survive a save. The overview summarizes connections. Local maps show the platforms.

The 54 outer halls have different approaches and secret positions. Nine western landmarks have their own paintings and traversal challenges, from the chandeliers in the Silent Ballroom to the reversed winds in the Lost Sorting Hall.

Look for visitors on the upper balconies. Move close for a lead on a hidden crossing or a detail about Ember’s past. Each first conversation grants 18 XP and restores up to 25 Soul. Use Interact to hear the clue again.

The nine cloisters and six of the secret vaults have new wardens. Each alternates between two attacks. Watch the floor and the edges of the flame, then parry the strike for a chance to hit back. The warning gets shorter once the warden loses half its health.

The 27 vaults now grant equipment from a set of 24 illustrated finds. Equipment from previously recovered relics is credited on entering a room. Open a slot to see the alternatives and the effect of your current item. Try **Executioner’s Thread** with the whip, **Last Candle** when looking for passages, **Bellkeeper’s Key** for skybridges and **Waxwings** to vault in midair.

## Dead letters

Each circle has one letter. Enter the first outer hall on either side to collect it. Reading a letter breaks the seal and changes the eventual reward from 120 XP to 65 XP. Each final decision is permanent for that save.

| Decision | Where | Consequence |
| --- | --- | --- |
| Deliver | Beside the figure on the right balcony in the third western hall | Changes the painting and opens the balcony and cloister |
| Divert | Third eastern hall of the same circle | Opens a crossing to the first western hall |
| Burn | Dead letters menu on the road | Refills hearts and Soul |

The ending responds to your traveller, the letters you settled and the fate of the last page.

<details>
<summary>Secrets · How to reach the Unwritten World and the alternate ending</summary>

1. In Limbo’s **River of Brass**, strike the painting high on the right and step through. In **Choir of Rain**, play the piano as Ember. Take the door just left of it.
2. Defeat the **Postmaster** in the House of Dead Letters. Avoid his stamp to keep your dash. Settle any three letters, in any combination. Return to the highest balcony above his desk. Either traveller can enter once the route is open.
3. Follow the eastern arches through nine connected chapters. A victory opens the next page. The side exits reconnect to western landmarks once their preceding guardians have fallen.
4. Lead the **Blind Bellringer** toward a ringing bell. Break the **Portrait Widow’s** frames. Get above the bridge when the **Pallbearer** attacks. Vary your ground and airborne strikes against the **Other Courier**.
5. In **The Undelivered Hour**, reach the middle of the high desk for an optional meeting. In **The White Margin**, parry the **Redactor** and watch the opposite side of the room when his health falls below half.
6. Complete the campaign in Nadir to see the illustrated ending.

</details>

## Scope and checks

The two travellers share a campaign. The Unwritten World is a nine-room route through the existing world. The outer halls still use common architectural pieces and some encounters reuse existing animation sets. Artwork is stored as image files. The engine still handles sprite animation, weather, light, impact effects, map drawing and combat indicators.

The [gallery](reports/director/index.html) uses staged saves in the game renderer. The simulation tests exercise attacks with button inputs and test progression separately by applying direct damage. The [memory run](reports/soak.md) uses a fixed replay in a built browser version. A physical controller playtest and a full human playthrough are still worthwhile for timing and balance.

### Full room review and Windows release

- The [room review](docs/ROOM_ART.md) covers all 433 default rooms and the eight optional Afterfall lessons, including the full Abyss registry. The [gallery](reports/atlas/walk/index.html) pairs 668 views with their texture records. [All 6,000 underlying descent rows](reports/atlas/shaft.log) also ran through the renderer.
- The outer halls now have fifteen sentry designs, fifteen wardens in cloisters and vaults, and twenty-seven visitors with clues and first-visit rewards. The [art and camera notes](docs/ROOM_ART.md#scrolling) describe the parallax settings and the comparison with the supplied Aseprite tool.
- The [full test suite](reports/atlas/suite.log) passed 1,560 tests in 68 files with extended court checks enabled. The headless environment logs canvas warnings. The gallery and desktop checks exercise the real canvas.
- The [installer check](reports/atlas/contents.log) matched the installer checksum and verified the packaged executable and media. The [Windows run](reports/atlas/desktop.log) passed 79 checks using the executable extracted from that installer and an isolated save directory. [The opened letter](reports/atlas/unsealed.jpg) has no second wax seal. [The resumed route](reports/atlas/resumed.jpg) retained the secret crossing and relic.
- The [asset audit](reports/atlas/assets.log) verified the release inventory. Keep `Vertical-Vania-private-36dc099f85e07fc7.vvmedia` beside the game folder. Its [restore check](reports/atlas/restore.log) verified all 3,130 source files. The installer includes the media needed to play.
