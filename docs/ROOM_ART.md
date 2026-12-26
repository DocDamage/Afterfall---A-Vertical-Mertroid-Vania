# Room art review

[Open the room gallery](../reports/atlas/walk/index.html) · [Review the original descent](../reports/atlas/depths.jpg) · [See the opened letter](../reports/atlas/unsealed.jpg)

The earlier [opening review](OPENING_ART.md) covered a selection. This pass used the room registry, the lists of Abyss stages and the underlying descent. It also followed the rendering code for objects that appear only after an interaction, such as broken cocoons, floor scars and a second boss attack.

## Coverage

The [room records](../reports/atlas/walk/index.json) include 668 staged views of 441 distinct rooms. That includes the 433 rooms in the default registry and the eight rooms that ship in Afterfall’s optional lesson pack. [The registry check](../reports/atlas/registry.log) includes both. Search the gallery by room or texture name, or filter to a collection. Select a caption in the gallery for the actual room ID, position, textures and animation packs drawn in that view. Select an image to see it full size.

| Views | What they show |
| ---: | --- |
| 290 | Rooms outside the road and shaft lists, including the campaign, Afterfall, Living World, Unbound, practice, hidden rooms, sanctuaries and chapels |
| 8 | Afterfall’s optional [lessons](../reports/atlas/lesson.log), enabled in the test session |
| 1 | The alternate bridge at the start of the Abyss descent |
| 109 | Different stages, galleries and courts sharing the nine shaft room IDs |
| 134 | Road rooms, including the school, halls, secret vaults, cloisters and Nadir |
| 54 | The other end of each long outer hall |
| 27 | The balconies with visitors |
| 45 | A warning and both active attacks for every new warden |

The [descent check](../reports/atlas/shaft/index.json) also positioned the live renderer at **all 6,000 rows** beneath the stages. It recorded each depth and checked the rendered camera state, missing media and runtime errors. There are 600 groups of ten rows and [60 saved samples](../reports/atlas/shaft/). The [run log](../reports/atlas/shaft.log) records any errors.

The captures use isolated staged states. This exercises the renderer at known positions. A single picture cannot cover every camera angle, random encounter, equipment combination or frame of an animation. The [simulation tests](../tests/abyss/returns.test.ts) check combat and persistent rewards separately. The [default room log](../reports/atlas/complete.log) and [optional pack log](../reports/atlas/lesson.log) record the individual runs. The [gallery check](../reports/atlas/survey.log) verifies the room records, images, errors and expected character sheets. The [release inventory](../reports/atlas/assets.log) verifies file contents separately.

## Where the pictures changed

| Area | Artwork and behavior |
| --- | --- |
| Opening and campaign | Wax belongs to the envelope. The letter after the break has a plain reverse. Painted netting, cloth, damage marks, weather and attack edges replace stand-ins. |
| Afterfall | The garden has two states of thorns. Cocoons have intact and split images. Bell pulls, silk, falls, markings and targets use illustrated cells. Story effects use artwork from the shared sheet. |
| Living World | The hanging constellation, loom, ice path, shield, marks, notes and room details use illustrated pieces. The quiet rooms retain their embroidered scarves and the knight’s four poses. |
| Unbound | The parcel, den, scarf display, net and other furnishings use artwork. The fully equipped home room no longer stalls on medium quality. |
| Abyss | The bridge courier wears the red silk from the quiet rooms. The scarf pivots at the rig’s neck. The theatre, visions, pools and shaft scenes use painted water, blood, stone, fabric, feathers, rope, lanterns and ice. Illustrations cover the attack signs as well as the scenery. |
| Shared effects | Ground marks use illustrated scratches. Settling dust uses a textured strip with gaps left by footsteps. A seal and flame edges follow the area an attack can hit. The whip uses pictured links along its simulated path. |

The scene artwork comes from paintings, sprite sheets and textures. The engine still computes camera travel, animation, layering, tile positions, lights, particles, weapon motion and how far each effect reaches. The live map, meters, aiming guides, legibility overlays and optional contrast or custom warning outlines follow game state. Collision debugging also uses geometry. These are deliberate functional displays. The project retains source and reference copies of older renderers. The live Abyss paintings are under [view/abyss/paint](../src/view/abyss/paint/).

## The new cast

[Encounter assignments](../src/abyss/road/returns.ts) and [visitor dialogue](../src/abyss/road/visitors.ts) place 66 selections from the supplied packs, including color variants. Extra animation and palette alternatives remain in the source packs.

- **15 wardens** occupy the nine cloisters and vaults 2, 3, 8, 11, 16 and 19. Each alternates two attacks drawn from sweep, claw, quake, pillar, mirror and crown. The timing tightens at half health. A parry creates an opening. Each encounter keeps its previous door, reward and completion flags.
- **15 regular enemy designs** rotate through the lower and upper patrols in the 54 outer halls. They retain the patrols’ existing combat rules. Original creatures still occupy other positions.
- **36 visitors** appear on upper balconies in halls 0, 1, 3 and 5 of each circle. Each offers a clue or story detail. The first visit grants 18 XP and up to 25 Soul. Interact again to repeat the line. Old saves can start an empty visitor list.

The [character renderer](../src/view/returns.ts) uses stable anchors across the poses. Rooms load the pages they need from six lossless WebP atlases. All 66 selections use [Ember’s ink effect](../src/view/stamp.ts), including rose and cyan edges and small bands of moving ink. Reduced motion suppresses the shifting bands.

## Scrolling

I used the supplied **Parallax Motion Pro** Aseprite extension by Pozac as a reference. Its even-scroll function distributed each of six travel distances over 240 frames. [The comparison](../reports/atlas/pan.log) measured a maximum difference of one pixel over those reference runs. The extension stays in the art workflow. The game ships its own [camera calculation](../src/view/depth.ts).

The camera position determines the offset, so a return trip reaches the same pixels. In a wide hall the sky, landmark and middle distance move at 3%, 8% and 14% of the camera’s travel. The painted overlook moves at 8%. Layers ease toward their limit once they use 70% of their spare width, keeping the edges of finite paintings out of view. Afterfall plates and cutouts also use the player’s parallax setting. Reduced motion disables the extra travel.

The [runtime check](../tools/road/pan.ts) measured four layers in the first circle’s overlook on the way out and back. At camera position 12 the offsets were 0.36, 0.96, 1.68 and 0.96 world units. They halved at 50% and stayed at zero with the slider off or reduced motion on.

## Reproducing the checks

Run from the game directory with the project dependencies and private media present. The gallery uses Sharp from the adjacent ArtTools installation.

```powershell
node tools/art-walk.ts --check
node tools/art-walk.ts
node tools/road/review.mjs
node tools/art-shaft.ts
node tools/road/pan.ts
```

For the optional reference comparison, extract the supplied extension locally and run the small [measurement script](../tools/road/parallax.lua) before the camera check. No extension source is included in the game.

```powershell
7z x "../pixel and glitch enemies/parallax motion pro.aseprite-extension" -oreports/atlas/parallax -y
aseprite -b --script tools/road/parallax.lua | Set-Content -Encoding ascii reports/atlas/reference.txt
node tools/road/pan.ts
```

## Artwork sources

The project owner provided the character archives under `pixel and glitch enemies`, including the GandalfHardcore character and enemy packs, Animated Cult NPCs by MutterPixel Studio, the giant boss collections and individual enemy packs. The [source list](../tools/road/return-sources.json) identifies each archive, member and export scale. The [animation selections](../tools/road/return-ranges.json) preserve frame ranges. The [packer](../tools/road/returns.mjs) uses 7-Zip, Aseprite and Sharp. It caches exports in `reports/atlas/repack`. Run `node tools/road/returns.mjs --verify` to compare the five sheets and frame table byte for byte. [Pack verification](../reports/atlas/verify-frames.log) records the selected clips. Raw character archives remain outside the release.

Three original transparent PNGs were made with built-in image generation. The game reads cells directly using [measured boundaries](../src/view/illustrations.ts). [Relics](../public/road/relics.png) supplies environmental objects and cloth, [Witness](../public/road/witness.png) supplies set dressing and materials, and [Omens](../public/road/omens.png) supplies the six effects. Other reused paintings and animation sources are recorded in the [opening](OPENING_ART.md) and [director’s cut](DIRECTOR_ART.md) notes and [asset inventory](../tools/assets.origin.json).

### Generation prompts

<details>
<summary>relics.png</summary>

```text
Produce an actual high-end game art asset atlas with transparent alpha. A single square transparent sheet, a perfectly regular 4-column by 4-row grid of 16 separate isolated illustrated sprites, each centered in its own invisible equal square, 12% margin at every cell edge, ample transparent gutters horizontally and vertically. Each sprite fully visible, not touching. No outlines around cells, no floor, no background, no text or lettering, no shadows cast on background. Original dark gothic mystical illuminated manuscript fantasy game, gorgeous 2D hand painted natural media gouache, deep indigo near-black ink edges and pale moonlit highlights, antique gold, faded silvery details, vivid readable silhouettes for small platform game sprites. Flat orthographic side view. Read left to right exactly:
row 1: A tall single sprouting thorn vine stem with jade green leaves curling up, a tall single withered deep scarlet thorn vine stem, one ivory cocoon diagonally split held by fine dark silk and gold stitches, a golden knotted bell pull rope hanging vertically with a bronze tassel on its lower end.
row 2: Three circular flat jeweled paint tokens with thick tarnished brass rims, embossed simple dark shapes in the center (first RED filled with large single BLACK TRIANGLE, second BLUE filled with large single BLACK ZIGZAG WAVE, third YELLOW filled with a large single BLACK HOLLOW CIRCLE). The fourth sprite in this row is a single glistening sharp silvery ice shard cluster.
row 3: A brilliant blue-white constellation of a leaping celestial silver stag, its silhouette made out of stars connected by fine starlight lines, a small elegant arched spectral bridge of pale glowing ice viewed from side, five lengths of crimson yarn dangling from a loom crossbar, a long white ghost feather quill upright.
row 4: A vertical length of braided silvery silk cord with wisps, one taut vertical braided golden rope length, a single vertical waterfall of foamy pale blue water with a splashing base, a vertical flow of blood red liquid with splash at base. Make each flow tall, not wide, hand painted. Absolutely no checkerboard, true transparent background.
```

</details>

<details>
<summary>witness.png</summary>

```text
An atlas of 12 isolated video game sprites in a strict 4 column 3 row grid on transparent background with NO lines or frames or lettering or icons around individual sprites. Landscape canvas. Each item centered in an invisible square cell with padding on all sides and transparent gaps separating the cells. Match dark gothic fantasy, rich hand-painted gouache miniatures for a high-quality 2D side scrolling game, antique brass and lapis lazuli, silver edges, warm glints, clean silhouettes. Flat orthographic view. No shadows or floors. Each item is a separate sprite, standalone.
Row 1, left to right: A spectral CONSTELLATION in the shape of a standing hooded courier traced by exactly seventeen prominent white shining stars connected by streaks of starlight over a misty translucent blue cloak with ragged hem, a solid white silk moth chrysalis hanging upright wound with gold thread, a small square brown paper parcel tied with crossed ivory string and a tiny crimson wax stamp, three parallel deep diagonal claw slashes with bright bone splinter edges on transparent background.
Row 2: a short horizontal antique gold scarf rail with decorative knobs, a small paper note pinned on a rough wooden stake, an exquisitely carved small silver kite shield with gold edging, a cluster of three alarm streaks like a comic startled mark painted in bright white and icy blue.
Row 3: four borderless rectangular texture swatches, front side view with perfectly horizontal straight sides and straight cut edges. First an entire square filled with a cross section of dark deep blue water with the rippling silver surface along top edge and flecks of light under the surface, second a similar square of bubbling crimson magical liquid with fiery gold surface, third a square of deep dark midnight violet distressed gothic stone brickwork with shadows, fourth a square of intricate hanging red sinew tendrils and lattice-like red threads forming an organic curtain hanging down with ragged lower edge. Leave 10% padding around ALL sprites for transparent gutters, visible empty gap between all rows and columns, no overlapping or touching. No text.
```

</details>

<details>
<summary>omens.png</summary>

```text
Create a transparent high-end 2D game FX sprite atlas in a wide 3:2 aspect. A strict 3 column by 2 row grid, precisely six SEPARATE hand illustrated dark gothic magical effects, one centered in each invisible equal square. Terrific crisp painted game assets. Ethereal luminous pale ivory fire and fine silver sparks with subtle warm gold edges, white cores. Keep all designs white and pale ivory so they can be tinted in game. Thin and light, no heavy opaque blocks, mostly TRANSPARENT centers. No scenery, backgrounds, lettering or numbers, no shadows, no checkerboard, no cell outlines. Clear transparent gutters, every item completely contained with space on all sides.
Top left: a circular intricate moon sigil of interwoven silver thorns, bright fine strokes, an empty transparent center, no lettering. Top middle: a vertical fork of magic lightning, branching and wispy, sharp white streak top to bottom. Top right: a rising ghost flame column of ivory fire and fragments bursting from a horizontal line of light under it.
Bottom left: an airy glowing horizontal crescent slash of a huge sword sweeping to the right, painterly white-hot blade arc and glints thinning out. Bottom middle: a burst of pointed magical crystal shards piercing upward from the ground in a fan. Bottom right: a hand-painted horizontal boundary of a dangerous magic attack, a narrow very straight long horizontal line with fine dancing tongues of ghost fire and scattered glassy particles rising up off it, glinting at each end. These are spectacular hand-painted battle sprites with fine brush details, no background.
```

</details>
