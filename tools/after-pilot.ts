import type { Content } from '../src/content/load.ts'
import type { GameState } from '../src/sim/types.ts'
import type { Geo } from '../src/world/geo.ts'

/**
 * A tireless walker for long measurements. It presses real controls and lets every room, enemy and guardian appear,
 * but it cannot lose: health is topped up, guardians tire after a while, and a room that takes too long is left
 * through its lower edge. It runs in the page as well as in Node, so it uses nothing from outside its own body.
 */
export function pilot(geoFor: (C: Content, r: NonNullable<GameState['run']>, ord: number) => Geo | null) {
  let seed = 7
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) / 0x1000000
  let ord = -1
  let since = 0
  let held = 0
  const rooms: string[] = []
  return {
    rooms,
    /** Controls for the next tick. Called once per simulated tick, before it. */
    press(G: GameState, C: Content): number {
      const R = G.run!
      if (R.ord !== ord) {
        ord = R.ord
        since = 0
        rooms.push(R.rooms[ord]!.tid)
      }
      since++
      R.hp = Math.max(R.hp, 30)
      const boss = R.boss && R.boss.ord === ord && R.boss.mode !== 'dead' ? R.boss : null
      if (since % 240 === 0 && R.soul < 60) R.soul = 100
      if (since > 900) {
        if (boss) boss.hp = Math.min(boss.hp, 1)
        for (const f of R.foes) f.hp = Math.min(f.hp, 1)
      }
      const g = geoFor(C, R, ord)
      if (boss && since > 1200 && since % 60 === 0)
        Object.assign(R.p, { x: Math.max(-12, Math.min(12, boss.x - 1.6)), y: boss.y })
      else if (g && !boss && since > 1080 && since % 150 === 0 && R.hold <= 0)
        Object.assign(R.p, { y: g.bottom + 1.2, sup: null, grace: 0, vy: -4 })
      const exit = g?.room.role === 'sanctuary' ? g.props.find((p) => p.kind === 'exit') : null
      if (exit && since > 360 && since % 90 === 0) Object.assign(R.p, { x: exit.x, y: exit.y, vx: 0, vy: 0 })
      if (exit && since > 360 && since % 90 > 40) return since % 90 === 45 ? 512 : 0
      if (since % 10 === 0) {
        const d = rnd()
        held = d < 0.42 ? 1 : d < 0.84 ? 2 : 0
        if (boss) held = R.p.x < boss.x ? 2 : 1
        if (rnd() < 0.3) held |= 4
        if (rnd() < 0.2) held |= 8
        if (rnd() < 0.45) held |= 32
        if (rnd() < 0.3) held |= 16
        if (rnd() < 0.12) held |= 64
        if (rnd() < 0.06) held |= 256
        if (rnd() < 0.05) held |= 32768
      }
      return held
    },
  }
}
