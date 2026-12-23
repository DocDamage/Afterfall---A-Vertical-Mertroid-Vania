/** Challenges of this layer. They stand beside the ten challenges of Afterfall and use the same slots and records. */
export interface ModeCard { id: string; name: string; need: string; rules: string; finish: string; title: string } // prettier-ignore
export const MODES: readonly ModeCard[] = [
  {
    id: 'letters', name: 'The 88 Letters', need: 'limbo',
    rules: 'Eighty-eight rooms in eleven chapters with every guardian of the game. Progress is kept after each room. Relics won on the way stay yours.',
    finish: 'Deliver the last letter', title: 'First Letter',
  },
  { id: 'survival', name: 'Survival', need: 'limbo', rules: 'One floor and waves without end. Every fifth wave brings a miniboss. Two HP return between waves.', finish: 'Reach wave 15', title: 'Last Lantern' },
  { id: 'flight', name: 'Traversal Trial', need: 'start', rules: 'Five gates in the air. All sixteen techniques are lent to you. Only time counts.', finish: 'Pass all five gates', title: 'Loose Thread' },
  { id: 'forge', name: 'Weapon Challenge', need: 'limbo', rules: 'One weapon of your choice and five waves. Every different technique that lands scores once per wave.', finish: 'Clear five waves', title: 'One Edge' },
  { id: 'flawless', name: 'Flawless', need: 'limbo', rules: 'One guardian that you have beaten. The first wound ends the attempt.', finish: 'Win without a scratch', title: 'Untouched' },
  { id: 'eclipse', name: 'Eclipse', need: 'letters', rules: 'The 88 Letters with faster warnings, a hunter in every ordinary room and guardians that use their last form from the start.', finish: 'Deliver the last letter again', title: 'Black Sun' },
  { id: 'post', name: 'Letter of the Day', need: 'start', rules: 'One letter and two weapons, chosen by the date and the same for everybody. Six hearts and nothing carried in.', finish: 'Clear the room', title: 'Morning Post' },
] // prettier-ignore
export const isMode = (id: string) => MODES.some((m) => m.id === id)
