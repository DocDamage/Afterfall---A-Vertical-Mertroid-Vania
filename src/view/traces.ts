import type { GameEvent } from '../sim/types.ts'
import type { S, Sup } from '../sim/kit.ts'
import type { View } from './scene.ts'

interface Spot { x: number; y: number; t: number } // prettier-ignore
interface Ledger { since: number; prints: Spot[]; ripples: Spot[]; marks: (Spot & { k: number })[] } // prettier-ignore
const FULL = 3600
const HALF_STEP = 0.3
/** What settles on the shelves of each place. Places with standing water keep ripples instead. */
const DUST: Record<string, number> = {
  treachery: 0xf2f8ff, fraud: 0xe4f1ff, wrath: 0x8b7d80, heresy: 0x857a92, violence: 0x94796c, nadir: 0x84786a, clock: 0x9f93b4, observer: 0x8a80b8,
} // prettier-ignore
const PLAIN = 0xddd8c3
export const WET = new Set(['cistern', 'negative', 'tidal'])

/** Quiet marks of play: settled dust, footprints, ripples and the scars of blows. They are pictures and never rules. */
export class Traces {
  private rooms = new Map<string, Ledger>()
  private last = { x: 0, key: '' }
  private touched = new Map<string, { t: number; dir: number }>()
  private of(S: S, ord: number): Ledger {
    const key = `${S.R.id}/${ord}`
    let l = this.rooms.get(key)
    if (!l) {
      this.rooms.set(key, (l = { since: S.R.act, prints: [], ripples: [], marks: [] }))
      if (this.rooms.size > 14) this.rooms.delete(this.rooms.keys().next().value!)
    }
    return l
  }
  clear() {
    this.rooms.clear()
    this.touched.clear()
  }
  private add(list: Spot[], x: number, y: number, t: number, cap: number) {
    list.push({ x, y, t })
    if (list.length > cap) list.shift()
  }
  react(events: readonly GameEvent[], S: S, look: string) {
    const l = this.of(S, S.R.ord)
    const top = S.geo.top
    for (const e of events) {
      if (e.kind === 'land') {
        this.add(WET.has(look) ? l.ripples : l.prints, e.x, e.y - S.P.g * 0.8 - top, S.R.act, 64)
        if (e.n > 26) this.scar(S, l, e, 1)
      } else if (e.kind === 'kill' || (e.kind === 'af' && /^(execute\.strike|rail|super\.pulse|spikes)/.test(e.id)))
        this.scar(S, l, e, 2)
      else if (e.kind === 'hazard' && e.id === 'impact') this.scar(S, l, e, 3)
    }
  }
  private scar(S: S, l: Ledger, e: GameEvent, k: number) {
    const p = S.sups.find((q) => q.ord === S.R.ord && e.x > q.x0 && e.x < q.x1 && Math.abs(e.y - q.y) < 2.6)
    if (!p) return
    l.marks.push({ x: e.x, y: p.y - S.geo.top, t: S.R.act, k })
    // Sixteen recent marks stay in every room.
    if (l.marks.length > 16) l.marks.shift()
  }
  /** A foot every 0.6 units while the courier runs. */
  walk(S: S, look: string) {
    const { P } = S
    if (P.sup === null) return
    if (this.last.key === P.sup && Math.abs(P.x - this.last.x) < 0.6) return
    this.last = { x: P.x, key: P.sup }
    if (Math.abs(P.vx) < 0.4) return
    const l = this.of(S, S.R.ord)
    this.add(WET.has(look) ? l.ripples : l.prints, P.x, P.y - P.g * 0.8 - S.geo.top, S.R.act, 64)
  }
  /** Layers on top of one shelf, drawn after it. */
  shelf(v: View, S: S, p: Sup, look: string, top: number) {
    const l = this.of(S, p.ord)
    const now = S.R.act
    const y = p.y - top
    const g = S.near.find((n) => n.s.ord === p.ord)?.g.g ?? 1
    if (!WET.has(look) && g > 0 && p.mat !== 'gate' && p.mat !== 'iceGate') {
      const deep = Math.min(1, (now - l.since) / FULL) * 0.055
      const tint = DUST[look.replace('+', '')] ?? PLAIN
      const cuts = l.prints
        .filter((q) => Math.abs(q.y - y) < 0.05 && now - q.t < FULL && q.x > p.x0 && q.x < p.x1)
        .sort((a, b) => a.x - b.x)
      const lay = (a: number, b: number, h: number) => {
        if (h > 0.006 && b - a > 0.02) v.fill(a, p.y, b, p.y + h, tint, 0.8)
      }
      let from = p.x0 + 0.05
      for (const q of cuts) {
        const a = Math.max(from, q.x - HALF_STEP)
        const b = Math.min(p.x1 - 0.05, q.x + HALF_STEP)
        lay(from, a, deep)
        lay(a, b, Math.min(deep, ((now - q.t) / FULL) * 0.055))
        from = Math.max(from, b)
      }
      lay(from, p.x1 - 0.05, deep)
    }
    for (const q of l.ripples) {
      const k = (now - q.t) / 48
      if (k < 0 || k > 1 || Math.abs(q.y - y) > 0.05) continue
      v.kit('ring', q.x, p.y + 0.04, 0.4 + 3.6 * k, 0.12 + 0.55 * k, { tint: 0xcefaff, a: 0.8 * (1 - k) })
    }
    // Cracks are decoration, so they go first when a warning needs the picture.
    if (v.warning) return
    for (const q of l.marks) {
      if (Math.abs(q.y - y) > 0.05) continue
      const w = 0.22 + q.k * 0.1
      v.line(q.x - w, p.y - 0.12, q.x - 0.04, p.y - 0.34, 0.05, 0x281b29, 0.65)
      v.line(q.x - 0.04, p.y - 0.34, q.x + w * 0.9, p.y - 0.18, 0.05, 0x281b29, 0.65)
      v.line(q.x - 0.04, p.y - 0.34, q.x + 0.08, p.y - 0.34 - w, 0.045, 0x281b29, 0.55)
    }
  }
  /** Lean of a plant in radians. It bends away from a passing courier by up to 18° and returns within 60 ticks. */
  lean(S: S, key: string, x: number, y: number): number {
    const { P } = S
    const d = x - P.x
    if (Math.abs(d) < 1.1 && Math.abs(P.y - 0.8 - y) < 1.2) this.touched.set(key, { t: S.R.act, dir: d < 0 ? 1 : -1 })
    const q = this.touched.get(key)
    return q ? (q.dir * Math.PI * Math.max(0, 1 - (S.R.act - q.t) / 60)) / 10 : 0
  }
}
