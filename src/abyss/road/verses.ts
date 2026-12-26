import { Plan, zone } from './plan.ts'
import type { Atlas } from './state.ts'
import { closed } from './mail.ts'
export function unlocked(k: Atlas) {
  const b = k.ledger
  return !!b && b.feats.includes('redpost') && closed(b) >= 3
}
export const chapters = [
  ['A Bell Without a Tongue', 'Strike the two bells to lead the blind keeper away.'],
  ['The Last Waltz', 'Break the portraits before the widow slips away.'],
  ['The Heart at Midnight', 'The ribs open at opposite ends of the stroke.'],
  ['Orchard of Paper Birds', 'Cut the vine. Follow the lifted bough.'],
  ['The White Procession', 'Keep your feet off the bridge when the staff falls.'],
  ['The Name Between Lines', 'The glass remembers Ember. Dash through it or take the stacks.'],
  ['A Familiar Footfall', 'Change the rhythm of your blows. The other courier is listening.'],
  ['The Undelivered Hour', 'Take the last letter to the high desk.'],
  ['The White Margin', 'Parry the Redactor and leave a way home.'],
] as const
export function verse(c: number) {
  const [name, goal] = chapters[c]!
  const p = new Plan(
    'verse.' + c,
    c,
    [0, 5],
    { name, goal, tip: 'The eastern arch is written when the keeper falls.' },
    { half: 36, kind: 'passage', grip: true, mark: 'tower' },
  )
  for (const d of [-1, 1]) {
    p.cp(d * 32, 0.1, 7)
    p.hook(d * 23, 11)
    p.loot('heart', d * 26, 1.1)
  }
  p.sign(-27, 0, goal, 'way')
  switch (c) {
    case 0:
      for (const d of [-1, 1]) {
        const ch = p.swing(4)
        p.switch(d * 13, 1.3, ch, 'push', 'bell', { n: d })
        p.hang(ch, d * 12, 6, 7, 5)
      }
      break
    case 1:
      for (const d of [-1, 1]) {
        const ch = p.lever(1)
        p.switch(d * 13, 1.7, ch, 'set', 'picture', { n: 1, when: [[ch, 0, 0]] })
        p.piece(d * 9, 4.1, 6, { when: [[ch, 1]] })
      }
      break
    case 2:
      for (const d of [-1, 1]) {
        p.slide(p.clock(370, d > 0 ? 185 : 0), d * 12, 4.6, 9, 0, 4)
        p.harm('hour', d * 6, 1, 3, 2, 'blade', { beat: { every: 315, warn: 99, live: 50, at: d > 0 ? 155 : 0 } })
      }
      p.hook(0, 13)
      break
    case 3: {
      const ch = p.lever(50)
      p.switch(-17, 1.4, ch, 'set', 'chain', { n: 1 })
      p.piece(-9, 1.2, 13, { move: [{ ch, dy: 9 }] })
      p.hook(3, 17)
      p.piece(10, 9, 9)
      p.wind(zone(13, 0, 19, 14), 0, 12)
      break
    }
    case 4:
      p.piece(-18, 4, 8)
      p.piece(14, 5, 6)
      p.slide(p.clock(450), -1, 5.5, 6, 8, 0)
      p.hook(4, 13)
      break
    case 5:
      for (const d of [-1, 1]) {
        p.rock(d * 13 - 0.7, 0, d * 13 + 0.7, 6.8, { look: 'screen' })
        p.piece(d * 19, 3.8, 6)
        p.piece(d * 13, 7, 5)
        p.piece(d * 7, 4, 6)
      }
      break
    case 6:
      p.hook(-13, 9)
      p.hook(13, 9)
      p.hook(0, 12)
      break
    case 7:
      p.lift(-17, 0.2, 12, 6)
      p.steps(15, 21, 0, 12, 6)
      p.piece(0, 12, 23)
      p.hook(0, 17)
      p.loot('plate', 0, 13)
      break
    case 8:
      p.hook(0, 15)
      p.piece(-12, 4, 6)
      p.piece(12, 4, 6)
      p.slide(p.clock(430), 0, 8, 6, 11, 0)
      break
  }
  const win = p.fact('verdict')
  p.foe(
    ['duelist', 'acolyte', 'ub107', 'ub108', 'gargoyle', 'ub110', 'duelist', 'ub112', 'duelist'][c]!,
    0,
    p.piece(0, 0, 42),
    { opens: win },
  )
  if (c === 4) for (const d of [-1, 1]) p.foe('duelist', 0, p.piece(d * 13, 0, 12))
  p.win([[p.fact('closed'), 1]])
  return p.s
}
