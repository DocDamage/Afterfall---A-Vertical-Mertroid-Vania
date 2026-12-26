import type { Ledger } from './ledger.ts'
import type { Stage } from './types.ts'
import { BIT } from '../../input/frame.ts'
import { put, tell } from '../state.ts'
import { emit, type S } from '../../sim/kit.ts'

// A freed pair holds the gate open for everyone behind them. Nothing has to be carried.
export const pairs = [
  [
    'Ada & Wick',
    'A field nurse and a flame hiding in her lantern.',
    'Keep your hand where I can see it. Good. Now help me with the others.',
    'Ada has a bed ready for every soldier they can pull out of the water.',
  ],
  [
    'Lys & Lace',
    'A dancer with two shadows, caught in the rigging.',
    'My left foot is hers. Count us in, will you?',
    'Two sets of feet break the marching rhythm.',
  ],
  [
    'Bram & Thimble',
    'A cook nailed to his own cutting board.',
    'The little bugger bit the nail clean through. Mind your thumb.',
    'The cooks bury the voice jars in salt.',
  ],
  [
    'Sol & Flint',
    'A sapper wearing a price tag around his neck.',
    'We bought each other. Seems fair enough.',
    'Flint burns the deeds before the second bell.',
  ],
  [
    'Hendry & Pip',
    'A gunner with powder burns and an imp in his sleeve.',
    'Vale’s still alive in there, Captain. I heard the lad knocking.',
    'Hendry wedges the breech. The gun crew gets clear.',
  ],
  [
    'Ruth & Lye',
    'A cantor whose throat is wired shut.',
    'I can still sign. Watch my hands.',
    'Ruth passes the warning without making a sound.',
  ],
  [
    'Lyle & Nettles',
    'A sergeant chained to a broken shield.',
    'Tell the men to fall out. I’ve had enough of bloody formations.',
    'The sergeant opens a gap in the line.',
  ],
  [
    'Iris & Valeen',
    'A glazier bleeding silver from her palms.',
    'The one waving at you is the real me. Smash the other one.',
    'Iris turns the mirrors toward Heaven.',
  ],
  [
    'Dara & Rime',
    'A deserter is freezing to death over a shivering coal.',
    'Stay with me, love. Feel that? It’s a pulse.',
    'Dara ferries the last deserters across.',
  ],
] as const
export const safe = (b: Ledger, c: number) => b.feats.includes('freed.' + c)
export const savedPairs = (b: Ledger) => pairs.filter((_, i) => safe(b, i))
export const nearPair = (id: string, c: number, x: number, height: number) =>
  !!pairs[c] && id === 'walk.' + c + '.2' && Math.hypot(x - 12, height - 10.9) < 4
export function freePair(b: Ledger, c: number) {
  if (!pairs[c] || safe(b, c) || b.feats.length > 118) return false
  put(b.feats, 'freed.' + c, 120)
  put(b.feats, 'portal.' + c, 120)
  b.xp += 120
  return true
}
export function rescueTick(S: S, st: Stage, b: Ledger) {
  const { P, R, fr } = S,
    c = st.c
  if (safe(b, c) || R.hold || R.over || P.stun || !nearPair(st.id, c, P.x, P.y - st.by!)) return
  if (!(fr.pressed & BIT.interact) || !freePair(b, c)) return
  emit(S, 'bell', 'road.bell', 12, st.by! + 11)
  tell(S, 'sin:' + pairs[c]![0] + ' · ' + pairs[c]![2] + ' · +120 XP')
  R.check = 'due'
}
export function epilogue(b: Ledger) {
  const n = savedPairs(b).length
  return [
    n === 0
      ? 'Kit knocks. For a moment the only answer comes from the little demon in his coat.'
      : n === 9
        ? 'All nine companies answer Kit. The sound carries to the bridge.'
        : n === 1
          ? 'One company answers Kit. The others hear it too.'
          : n + ' companies answer Kit. The sound travels up the shaft.',
    b.feats.includes('verse.8') ? 'The hospital doors stay open. The volunteers take down the last chain.' : '',
  ]
    .filter(Boolean)
    .join(' ')
}
