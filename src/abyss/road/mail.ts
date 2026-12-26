import type { Ledger } from './ledger.ts'
import type { S } from '../../sim/kit.ts'
import { put, tell } from '../state.ts'
import type { Stage } from './types.ts'

export const dispatches = [
  [
    'The drowned cantor',
    'A request for silence',
    'I taught the organ your breath. It has called across the water every night since. Please come home.',
    'The organ draws one last breath. Steps rise from the water.',
  ],
  [
    'The bride',
    'An invitation without a date',
    'Leave a place for me at the edge of the floor. I remember the turn, even if my feet do not.',
    'The first waltz begins again. A balcony fills with light.',
  ],
  [
    'The little apprentice',
    'One spare hour',
    'The brass heart will run another hundred years. My own has until morning. Take the hour I saved you.',
    'A brass rib unlatches. The clock keeps human time.',
  ],
  [
    'The gardener',
    'Seeds in the lining',
    'I put the last orchard in the hem of your coat. Shake it out where the sun can see.',
    'The hanging gardens touch earth again.',
  ],
  [
    'The soldier’s widow',
    'Return of the colours',
    'I told them you would know me by the patch on my sleeve. I came back without it. I am still at the bridge.',
    'She folds the colours. The pallbearers lay their burden down.',
  ],
  [
    'The keeper of names',
    'The executioner’s pardon',
    'His name was struck out of the book. The man at the block has been waiting for permission to leave.',
    'For the first time in a century, a name returns to the page.',
  ],
  [
    'The blind bellringer',
    'A child’s drawing',
    'The bell cannot tell you which tower I am in. Listen for my hands on the glass.',
    'He hears the tapping. A rung of the old stair slides free.',
  ],
  [
    'Ember',
    'Written before the stamp',
    'I stole a square of white from the margin. If you can read this, there was enough of me left. Look for the missing page.',
    'A second address bleeds through the stamp.',
  ],
  [
    'The Courier',
    'Tomorrow’s post',
    'You will reach the last window. You will want to close it. Leave it open. Someone is still climbing.',
    'The stars fall upward. You hear your own boots on the stair.',
  ],
] as const
export const resultOf = (b: Ledger, c: number) =>
  ['delivered', 'diverted', 'burned'].find((k) => b.feats.includes(k + '.' + c))
export const closed = (b: Ledger) => dispatches.filter((_, c) => resultOf(b, c)).length
export const receiver = (c: number) => 'walk.' + c + '.2'
export function mailTick(S: S, st: Stage, b: Ledger) {
  const c = st.c
  if (!st.id.startsWith('walk.')) return
  if ((st.id.endsWith('.0') || st.id.endsWith('.3')) && put(b.feats, 'mail.' + c, 120)) {
    tell(S, 'sin:Dead letter · ' + dispatches[c]![1] + ' · Pause / Dead letters')
    S.R.check = 'due'
  }
  if (
    st.id === receiver(c) &&
    b.feats.includes('mail.' + c) &&
    !resultOf(b, c) &&
    Math.hypot(S.P.x - 12, S.P.y - st.by! - 10.9) < 4 &&
    put(b.feats, 'arrived.' + c, 120)
  ) {
    tell(S, 'sin:' + dispatches[c]![0] + ' waits here. Open Dead letters in Pause.')
  }
}
export function epilogue(b: Ledger) {
  const delivered = dispatches.filter((_, i) => resultOf(b, i) === 'delivered').length
  const ash = b.feats.filter((s) => s.startsWith('burned.')).length
  const hero = b.hero === 'ember'
  return (
    (b.feats.includes('verse.8')
      ? hero
        ? 'The white margin · Ember takes the stamp off her skin. The squares remain. She keeps them.'
        : 'The white margin · Two couriers climb the stair. This time the Postmaster has no say in who comes home.'
      : hero
        ? 'Cinders · Ember lays the last letter in the brazier. A bell answers from the other side.'
        : '') +
    (closed(b)
      ? ' ' +
        delivered +
        (delivered === 1 ? ' letter reached its reader. ' : ' letters reached their readers. ') +
        (ash >= 3
          ? 'A black snow of ash follows you to the surface.'
          : delivered >= 5
            ? 'The stair is lined with people you thought you would never see again.'
            : 'At the sorting desk, someone has begun a letter to you.')
      : '')
  )
}
