# Character art: audit, fidelity and gaps

Version 1.3.0. Every figure the game draws comes from the painted cast. The older sheets stay in `public/` as supplied originals and are never requested, never copied into a build and never used for a preview.

## Where each figure comes from

| Part of the game | Asked for in code | Drawn from |
| --- | --- | --- |
| Iri: standing, running, jumping, dashing, rolling, sliding, wall, ledge, climbing, rope, wounds, falling asleep | `src/view/hero.ts` | `unbound/art/hero_move`, `hero_air`, `hero_wall`, `hero_quiet` |
| Iri with the 12 known weapons: attacks, supers, parry, execution, swap, transformation | `src/view/hero.ts` | `unbound/art/old0`–`old11` |
| Iri with the 12 relic weapons | `src/view/hero.ts` | `unbound/art/w0`–`w11` |
| The 16 traversal techniques | `src/view/hero.ts` | `unbound/art/t0`–`t5`, four drawings each |
| Quiet gestures of the Living World: sitting, reading, writing, flute, sleep, weapon inspection | `src/view/living.ts` | `painted/sharp/living/*`, cut at full size from the painted sheets |
| Coats and scarves | shader in `src/view/batch.ts` | the same drawings, dyed |
| Eight forms | `src/view/atlas-pack.ts` | `painted/afterfall/form_*`, `unbound/art` for the eighth |
| Echo, ghost of the last fall, racing ghost, double | `src/view/scene.ts`, `after.ts` | the same drawings as Iri |
| Enemies, guardians and people of the base game | `src/view/assets.ts` adds the painted folder to every `actors/…` request | `painted/actors/*` |
| Hidden guardians, residents, event figures | `src/view/atlas-pack.ts` | `painted/afterfall/*` |
| Crowd of the Station and of the encounters | `src/view/atlas-pack.ts` | `painted/sharp/living/crowd_*` |
| 114 Unbound creatures, 22 guardians and their last forms | `src/view/atlas-pack.ts` | `unbound/art/e*`, `b*`, `evolve*` |
| The lantern moth | `src/view/living.ts` | `unbound/art/moth` |
| Portraits in conversations | `src/view/cinema.ts` | `painted/portraits/*` |
| Menus: wardrobe, arsenal, codex, bestiary, training | `src/ui/*` | the sheets above |
| Story pictures | `src/view/cinema.ts` | supplied paintings in `afterfall/cinema` and `art/shared` |

What is still read from the older folders holds no person: `afterfall/motion/objects` (furniture, tools), `afterfall/motion/signals` (warnings, lights) and `living/motion/wonder` (props).

### Superseded, not used

`actors/*`, `afterfall/actors`, `afterfall/portraits`, `afterfall/motion/iri_*`, `boss_*`, `event_*`, `form_*`, `npc_*`, `living/motion/*` except `wonder`, `painted/living` and `painted/afterfall/iri_*` (half-size copies; the full-size drawings replace them).

## Guards

- `tests/unbound/art.test.ts` sends every rig name through the loader and fails on a folder outside `painted/` and `unbound/`, searches the source for a direct path to an old figure, and checks the media rules of the web and desktop build.
- `tools/media.mjs` leaves the old figures out of `dist/`. During this audit it turned out that 65 files of `actors/` from an earlier build were still lying there. The game did not ask for them. They are removed now, and the test looks into a finished build.
- `tools/sheets.mjs` and every capture tool stop when a picture outside the painted folders is requested.
- In a build, a request for an old figure ends in a missing file and an error, never in the old drawing.

## Fidelity

Measured with `node tools/fidelity.ts` at 1920×1080 against a high quality reduction of the source drawing. Difference is the mean over 255 steps. Shimmer compares a figure that moves by parts of a pixel with the reference; 1.00 is ideal.

| Pose | Before | Now |
| --- | --- | --- |
| Standing | 6.1, shimmer 1.56 | 3.4–3.6, shimmer 1.03 |
| Striking | 4.6–5.0, shimmer 1.30 | 3.5–4.1, shimmer 1.13–1.15 |

What changed:

- Iri is drawn from the full-size pages. All poses are fitted to the same head size, so the courier does not grow or shrink between actions, and standing poses share one foot line.
- Mipmaps with soft margins around every cell. Neighbouring cells cannot bleed into each other.
- Character and scenery resolution are separate. The setting **Lock character quality** keeps figures at full painted detail under every load. **Resolution** at 100% switches dynamic resolution off.
- Ten drawings whose scarf or blade was cut by the supplied dividing lines were completed from neighbouring drawings (`tools/unbound/mend.mjs`).
- 48 sheets had white paper between limbs, pale outlines or bodies that let the room show through. `tools/unbound/clean.mjs` wrote finished copies. The originals are unchanged.
- Weapon effects are drawn behind the figure wherever they would cover it.

## Previews and screenshots

`docs/previews` holds eleven new sheets, made from the drawings the game uses. `Motion.jpg` replaces the outdated `LivingWorld/review/Motion.jpg`, `Afterfall.jpg` replaces `Afterfall/review/Motion.jpg`. The old files stay in their source packages.

`docs/screenshots` holds pictures of the running game. Each was looked at and compared with the reference sheets of the Character Overhaul: brown tousled hair, red scarf, ivory hood, navy split coat with gold trim, brown leather. No picture shows an old figure.

## Artwork gaps

These are limits of the supplied artwork. Nothing was filled with old sprites.

| Gap | What the game does |
| --- | --- |
| A weapon page has 12 drawings for 25 techniques | Techniques differ by order of drawings, timing, body movement, light and range. They are **not** 25 separate drawn animations |
| No drawings of running or jumping with a weapon in hand | The weapon is put away while running and appears with the first blow |
| Creatures have four drawings: rest, warning, attack, wounded | Walking is a sway and hop of the resting drawing |
| Last forms of guardians have four drawings | The same |
| Traversal techniques have four drawings | Shown in order over the move |
| `hero_wall` cell 9 holds two small figures | Not used |
| The moth has 12 painted drawings for 17 gestures | Gestures combine them |
| `b21` (guardian God) has a pale edge in places | Left as supplied, because cleaning cut into its glowing core |
| A few cleaned sheets keep single pale specks, for example Valkyrie, the fly and some crowd figures | Visible only when enlarged |
| Story pictures are paintings | They were supplied as paintings and show Iri in the same design |
