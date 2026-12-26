import type { Memory } from './sin.ts'
// Each stop has its own request and a reply to the previous decision.
const appeals = [
  ['The bridge took my name. Do you remember my regiment?', 'Read the insignia', 'Keep the toll'],
  ['Hold this end of the ribbon. The wind knows a way between the bells.', 'Tie the knot', 'Sell the ribbon'],
  ['I saved a heel of bread for the child in the wall. Can you hear her?', 'Feed the child', 'Collect her debt'],
  ['There are two names on the coin. Mine is nearly gone.', 'Rub off the rust', 'Spend the coin'],
  ['My hands shake when the storm comes. Take the stretcher?', 'Carry a soldier', 'Search his pockets'],
  ['That other one has my face. Ask it who waited at the bridge.', 'Call my name', 'Pay the double'],
  ['The thorns are through the armour. I can save one of them.', 'Save the nurse', 'Save the prince'],
  [
    'My papers are false. I made up the regiment. I was afraid to arrive alone.',
    'Write both names',
    'Demand repayment',
  ],
  ['We have walked the same road twice. Who stands the last watch?', 'Walk together', 'Challenge the deserter'],
] as const
export function letter(m: Memory, c: number) {
  const [line, share, take] = appeals[c] ?? appeals[0]
  const opening =
    m.allegiance > 0 ? 'I knew you would come. ' : m.allegiance < 0 ? 'Keep your hands where I can see them. ' : ''
  return { line: opening + line, share, take }
}
export function ending(m: Memory) {
  const trust = m.signed?.length ?? 0
  if (m.duel) return 'The last post · A name is carved into the bridge for the soldier who never came home.'
  if (m.allegiance < 0) return 'At every inn a stranger has paid the deserter’s debt.'
  if (trust >= 5 && m.allegiance > 0) return 'The company takes off their masks and stays for supper.'
  if (m.allegiance > 0) return 'At the bridge a soldier presses a key into your hand. “Next time, knock.”'
  return 'An empty cot waits by the gate. The sentry keeps the fire going.'
}
export const settlers = [
  ['Iona, the mason', 'Repair the stair', 'I set a stone for every name we lost. The stairs hold again.'],
  ['Merrit, bell keeper', 'Raise the bell', 'Listen for us in the wind. We will send a little Soul.'],
  ['Pip, the baker', 'Build an oven', 'There is bread by the door. Save some for the road.'],
] as const
