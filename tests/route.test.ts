import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { play, stateDigest, type Trace } from '../src/input/trace.ts'
import { DIR, jobs } from '../tools/witness.ts'
import { C } from './util.ts'

const all = jobs()
test('M the recordings cover every room and every mirrored floor', () => {
  const seen = new Set<string>()
  for (const j of all) {
    const f = `${DIR}${j.id}.json`
    expect(existsSync(f), j.id).toBe(true)
    play(C, JSON.parse(readFileSync(f, 'utf8')) as Trace, (G) => {
      const r = G.run
      const s = r?.rooms[r.ord]
      if (s) seen.add(`${s.tid}${s.mir ? '*' : ''}`)
    })
  }
  for (const id of Object.keys(C.rooms)) expect(seen.has(id), id).toBe(true)
  for (const q of C.quantum) for (const id of q.slice(0, 4)) expect(seen.has(`${id}*`), `${id} mirrored`).toBe(true)
})
for (const j of all)
  test(`M ${j.id} is completed by recorded inputs with starter equipment`, () => {
    const t = JSON.parse(readFileSync(`${DIR}${j.id}.json`, 'utf8')) as Trace
    expect(t.rev, 'recording belongs to this content revision').toBe(C.revision)
    expect(t.profile).toBeUndefined()
    const last = { x: 0, y: 0, hp: 0 }
    const G = play(C, t, (g, ev) => {
      const r = g.run!
      const jump = Math.hypot(r.p.x - last.x, r.p.y - last.y)
      // Only authored doors may move the courier further than physics can.
      if (last.hp && jump > 0.9)
        expect(
          ev.some((e) => ['room', 'intro', 'gate'].includes(e.kind)),
          `jump of ${jump}`,
        ).toBe(true)
      Object.assign(last, { x: r.p.x, y: r.p.y, hp: r.hp })
    })
    expect(stateDigest(G)).toBe(t.digest)
    expect(G.run!.ord >= j.stop || String(G.run!.over) === 'won').toBe(true)
    expect(G.run!.hp).toBeGreaterThan(0)
  })
