import { BIT } from '../../input/frame.ts'
import { emit, type S } from '../../sim/kit.ts'
import { put, tell } from '../state.ts'
import type { Ledger } from './ledger.ts'
import { cracks, vaults } from './passages.ts'
import type { Stage } from './types.ts'

// The same stamp that caught Ember also caught these people.
const voices = [
  ['Cartographer', 'One side of this map is folded into the other.'],
  ['Lutenist', 'The far arch sings in another key.'],
  ['Keeper of bees', 'They fly through a crack in the stone.'],
  ['Broker', 'I could sell this route twice.'],
  ['Gate guard', 'There is a patrol above us.'],
  ['Prelate', 'I hid a page from the fire.'],
  ['Penitent', 'I still hear the crows at night.'],
  ['Copyist', 'My ink ran through the wall.'],
  ['Winter druid', 'The frost stops at a seam.'],
  ['Sister Gale', 'Strike the empty frame on the upper road.'],
  ['String player', 'Strike the bell. The other road will hear it.'],
  ['Cook', 'I heard a bell behind the falling water. Strike there.'],
  ['Rat thief', 'A hollow frame. Try the edge of your blade.'],
  ['Crusader', 'Give the silent bell a blow.'],
  ['Reader', 'The cascade hides a switch. Strike through the water.'],
  ['Old soldier', 'Even an empty frame can open a door. Hit it.'],
  ['The baroness', 'Wake the bell. I have a score to settle.'],
  ['Marsh sage', 'Strike the cascade. Listen beneath the ice.'],
  ['Ash novice', 'The stamp took the curves out of us. Ember remembers.'],
  ['Crimson novice', 'Parry a warden and it will kneel.'],
  ['Violet novice', 'Vault doors come in pairs. Leave through the far one.'],
  ['Night novice', 'Look for the gold seam above the crossing.'],
  ['Stargazer', 'A telescope waits upstairs in the cloister.'],
  ['Crier', 'A warden guards the lost art in each cloister.'],
  ['Exile', 'The piano in the cloister will bring the lights down.'],
  ['Seamstress', 'Check the study in the cloister. Try the telescope.'],
  ['Last sentry', 'The chair on the left restores life. Sit still.'],
  ['Bell sweeper', 'I sweep the water off the steps. One strike on the organ bell would save me a week.'],
  ['Blade dancer', 'I left my body in the ballroom. The chandeliers still know my steps.'],
  ['Carver', 'The clockmaker swallowed a counterweight. Look between his ribs.'],
  ['Lamplighter', 'The last garden hangs by a single anchor. Even a blade can bring it down.'],
  ['Privateer', 'A volley follows the funeral procession. Take the high way.'],
  ['Binder', 'There is writing on the back of the glass. Read it from the far shelf.'],
  ['Yew archer', 'I put three arrows in the great bell. Only the little one answered.'],
  ['Keeper of keys', 'Every letter in the sorting hall is going the wrong way. Turn the wheel.'],
  ['Lantern knight', 'The observatory lens still gives off heat. Ride the air above it.'],
] as const
export function visitor(st: Stage) {
  if (!st.id.startsWith('walk.')) return
  const bank = [0, 1, 5, 3].indexOf(Number(st.id[7]))
  if (bank < 0) return
  const i = bank * 9 + st.c
  return { i, x: bank === 2 ? -12 : 12, y: 10, key: st.id }
}
export function listen(S: S, st: Stage, b: Ledger) {
  const v = visitor(st)
  if (!v || !S.P.sup || S.P.stun || S.R.hold || S.R.over || Math.hypot(S.P.x - v.x, S.P.y - st.by! - v.y - 0.9) > 2.7)
    return
  const [name, line] = voices[v.i]!
  const first = !b.visitors?.includes(v.key)
  if (!(S.fr.pressed & BIT.interact) && !first) return
  const seam = cracks.get(st.id)!
  const clue = v.i < 9 ? ' · Above ' + (seam.x < 0 ? 'left' : 'right') + ' → ' + vaults[seam.id]!.name : ''
  if (put((b.visitors ??= []), v.key, voices.length)) {
    b.xp += 18
    S.R.soul = Math.min(100, S.R.soul + 25)
    S.R.check = 'due'
    emit(S, 'bell', 'road.bell', v.x, st.by! + v.y + 1)
  }
  tell(S, 'sin:' + name + ' · ' + line + clue + (first ? ' · +18 XP' : ''))
}
