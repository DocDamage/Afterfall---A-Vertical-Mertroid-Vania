# Plan: one endless descent, carried by platforming

Nothing here is built yet. It is meant as its own update after 1.3.0.

## Wish
- The descent feels like one endless journey, tens of thousands of metres deep instead of 1,580 m.
- It does not feel like rooms, and not every part is huge.
- The picture changes only for a secret area, and perhaps for a guardian. Everything else is seamless.
- The scenery changes through its parallax layers.
- Much more platforming. Not everything is free fall. The models are the tower of the new Castlevania and the traversal of Silksong: machinery that moves, climbs that ask for timing, chained movement in the air. Models for the feeling only, no layout or artwork is copied.

## What breaks the flow today
| Today | In the endless descent |
|---|---|
| Ordinary rooms already follow each other without a cut, but each has a visible frame of floors and edges | Stretches of 40 to 400 m that overlap at their ends, so that no edge shows |
| A fight locks a gate until all creatures are beaten | No locks. Creatures can be fought, outrun or led downward. Beating them pays, passing them is allowed |
| A Sanctuary is a room of its own that is left by a scripted jump | A ledge with a bell in the shaft. Fall past it or stop there |
| A new ring swaps the whole painting within about a second, by the clock | Sky, far, middle and near layers change one after another over several hundred metres of falling. Turning back turns them back |
| A guardian has a room | Proposed: the shaft widens into the arena and its floor closes in view. After the fight the floor breaks and the fall goes on. No change of screen |
| Dens, undercrofts, annexes and hidden routes are places of their own | They stay so. They are the secret areas, and the only change of screen |

## Platforming
Today the nine rings hold 168 platforms. None of them moves, ten crumble. There are 39 grapple points, six winds and four flames. The courier has sixteen traversal techniques and little that asks for them.

| Kind of stretch | What the player does | Share, to be tried out |
|---|---|---|
| Works: wheels, pendulums, lifts, turning bridges, bells that swing | Ride, wait, jump in time. The tower climbs up through it before the way leads deeper | a third |
| Climb: walls, ceilings, crumbling holds | Wall sprint, ceiling traverse, ricochet jump, scarf swing | a quarter |
| Flight: grapple points, winds, creatures as footholds | Chains without touching the ground: grapple redirect, enemy vault, chain blink, parachute | a fifth |
| Rest and fight: ledges, bells, people, a guardian | Breathe, fight, choose a way | a sixth |
| Open fall | A short release after a hard part, with things to steer around | the rest |

Rules for it:
- Every stretch teaches its idea in a safe place, then asks for it, then turns it around.
- The main way needs only the basic movement and what its ring has taught. Hard chains guard shortcuts and secrets.
- A miss costs seconds, not minutes: ledges and nets below, and the courier returns to the last firm ground.
- Some ways lead up again. Depth counts the deepest point, as it does now.
- The help options for movement stay valid everywhere.

## Size
About 30,000 m was the first idea. Climbing takes far longer for each metre than falling: the fastest recording of today makes 6.5 m a second, which would already be 75 minutes for 30,000 m without any of this. So the depth is measured on Limbo first and set afterwards. Stretches are between 40 and 400 m long, and the shaft may widen and narrow. The Station already has a camera that follows sideways.

## What it needs
1. **Stretches instead of rooms.** Length without the present limit of 96 m, overlapping ends, a width that can change.
2. **Moving parts.** Platforms that travel, turn, swing and drop, exact at every frame rate, that carry the courier and creatures and are saved in the middle of their way.
3. **Layouts.** Hand-made stretches with their own routes, landmarks and doors to secret areas. A descent picks and orders them, so that two descents differ and nothing repeats soon.
4. **Creatures by nearness.** They wake as the courier comes close and are let go far above.
5. **Layers.** Each layer gets its own changing point, tied to depth and not to time.
6. **Safe points.** Bells often enough, and a return to firm ground after a miss.
7. **Saves.** A descent stores its own list of rooms, so one that is under way can finish in the old shaft, which stays in the game for it. Rules that work out the ring from "five rooms each" learn the new form.
8. **Artwork.** Wheels, pendulums and lifts in the style of each ring. No supplied drawing table names such a part, so this is the largest open question. The paintings of the rings have to be looked through for usable pieces first.
9. **Proof.** Recorded routes, balance of damage and shards, measured frame times over a whole long descent.

## Order
Limbo and the passage into Lust come first, complete and playable, because they show everything at once: the flow, a tower to climb, a bell on the way, a guardian without a screen change, a secret area, and one painting turning into the next. When that feels right, the other rings follow.
