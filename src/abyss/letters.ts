import type { Memory } from './sin.ts'
// Each stop has its own request and a reply to the previous decision.
const mail = [
  ['The bridge took my name. Will you read the address on my sleeve?', 'Read the address', 'Keep the toll'],
  ['Hold this end of the ribbon. The wind knows a way between the bells.', 'Tie the knot', 'Sell the ribbon'],
  ['I saved a heel of bread for the child in the wall. Can you hear her?', 'Feed the child', 'Collect her debt'],
  ['There are two names on the coin. Mine is nearly gone.', 'Rub off the rust', 'Spend the coin'],
  ['My hands shake when the storm comes. Take the bag a while?', 'Carry the letters', 'Search the bag'],
  ['That other one has my face. Ask it who waited at the bridge.', 'Call my name', 'Pay the double'],
  ['The thorns are growing through the mail. I can save one letter.', 'Save the apology', 'Save the ransom'],
  [
    'The seal is false. I wrote the address myself. I was afraid to arrive alone.',
    'Write both names',
    'Demand repayment',
  ],
  ['We have walked the same road twice. Who carries the last letter?', 'Walk together', 'Challenge the Courier'],
] as const
export function letter(m: Memory, c: number) {
  const [line, share, take] = mail[c] ?? mail[0]
  const opening =
    m.allegiance > 0 ? 'I knew you would come. ' : m.allegiance < 0 ? 'Keep your hands where I can see them. ' : ''
  return { line: opening + line, share, take }
}
export function ending(m: Memory) {
  const trust = m.signed?.length ?? 0
  if (m.duel)
    return 'The last post · Inside the stolen envelope you find a drawing of the bridge. You return at dawn and carve the Courier’s name in the rail.'
  if (m.allegiance < 0)
    return 'Undelivered · A red scarf slips through the gate ahead of you. At every inn on the road home, someone has paid your debt and left no name.'
  if (trust >= 5 && m.allegiance > 0)
    return 'Two signatures · The child at the first shelter opens the letter. She reads both your names aloud. The Courier takes off the mask and stays for supper.'
  if (m.allegiance > 0)
    return 'Return address · You find a second pair of footprints beside your own. At the bridge the Courier presses a key into your hand. “Next time, knock.”'
  return 'Dead letters · At dawn the gatekeeper finds a sack of unopened letters. One is addressed to you. The ink has washed away.'
}
export const settlers = [
  ['Iona, the mason', 'Repair the stair', 'I set a stone for every name we lost. The stairs hold again.'],
  ['Merrit, bell keeper', 'Raise the bell', 'Listen for us in the wind. We will send a little Soul.'],
  ['Pip, the baker', 'Build an oven', 'There is bread by the door. Save some for the road.'],
] as const
