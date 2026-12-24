import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { kit } from '../../src/abyss/kit.ts'
import { fightTitan } from './titan-bot.ts'
import { titanName } from '../../src/abyss/titans.ts'
import { gateFrom, ordAt } from '../../src/abyss/state.ts'
import { standOn } from '../../src/abyss/rows.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { abyssContent } from '../../src/abyss/registry.ts'
import { frameFrom, idle, BIT } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { first } from './witness.ts'
import { copy, photograph, type Shot } from '../photo.ts'
import { checkSess } from '../../src/afterfall/save.ts'
import { FAMILY } from '../../src/unbound/state.ts'
const weapon = process.argv.find((x) => x.startsWith('--weapon='))?.slice(9) ?? 'scythe'
assert(FAMILY.includes(weapon))
const hearts = process.argv.includes('--hearts')
const C = abyssContent(),
  out = hearts
    ? 'reports/arsenal/hearts/drills/' + weapon
    : weapon === 'scythe'
      ? 'reports/titans'
      : 'reports/titans/' + weapon,
  shots: Shot[] = [],
  results = []
mkdirSync(out, { recursive: true })
for (let row = 0; row < 6000; row++) {
  if (kit.Campaign.at(row).giants === undefined) continue
  const G = first(weapon, hearts ? 3 : 2),
    R = G.run!,
    a = R.af!.ab!,
    g = a.sin!
  g.giants = []
  a.from = row - 1
  a.s.gate = gateFrom(row - 1)
  enterRoom(context(C, G, idle()), ordAt(row - 1), true)
  standOn(context(C, G, idle()), row - 1)
  const P = R.p
  P.sup = null
  P.y -= 0.4
  P.vy = -16
  let held = 0
  function play(m: number) {
    step(G, frameFrom(R.tick + 1, m, held), C)
    held = m
  }
  for (let i = 0; i < 110 && !g.titan; i++) play(BIT.down)
  assert.equal(g.titan?.row, row, 'missed ' + row)
  const name = titanName(g.titan!),
    start = R.tick
  let low = R.hp
  const phases = new Set<number>()
  for (let i = 0; i < 3600 && g.titan && !R.over; i++) {
    const b = g.titan
    phases.add(b.phase)
    if (i === 52) {
      assert.deepEqual(checkSess(copy(R.af)), [])
      shots.push({ G: copy(G), name: row + '-' + name.replaceAll(' ', '-') })
    }
    play(fightTitan(R))
    low = Math.min(low, R.hp)
  }
  const result = { weapon, row, name, phases: phases.size, ticks: R.tick - start, low, won: g.giants.includes(row) }
  results.push(result)
  console.log(JSON.stringify(result))
  if (result.won) {
    for (let i = 0; i < 60; i++) play(0)
    assert(!g.titan)
    assert.deepEqual(checkSess(copy(R.af)), [])
  }
}
writeFileSync(out + '/results.json', JSON.stringify(results, null, 2))
if (process.argv.includes('--photos'))
  assert.deepEqual(await photograph(shots, { out, size: [1280, 720], sheet: 'giants', lanes: 3 }), [])
assert.equal(results.filter((r) => r.won && r.phases === 3).length, 27)
