import type { Content } from '../content/load.ts'
import { idle } from '../input/frame.ts'
import { context, type S } from '../sim/kit.ts'
import type { GameEvent, GameState } from '../sim/types.ts'
import { PROMPTS } from '../ui/text.ts'

interface Lesson {
  id: string
  /** The moment this lesson becomes useful. */
  when: (S: S) => boolean
  done: (e: GameEvent, S: S) => boolean
}
const near = (S: S, kind: string, d: number, below = false) =>
  S.geo.props.some(
    (p) => p.kind === kind && Math.hypot(p.x - S.P.x, p.y - S.P.y) < d && (!below || (S.P.y - p.y) * S.P.g > 0.5),
  )
const over = (S: S, mat: string) => S.P.mat === mat && S.P.sup !== null

/** Earlier entries win when several apply. */
const LIST: Lesson[] = [
  { id: 'reverse', when: (S) => S.P.g < 0, done: (e) => e.kind === 'move' && e.id === 'current' },
  { id: 'super', when: (S) => S.R.soul >= 100 && (S.R.foes.some((f) => f.ord === S.R.ord && f.kind !== 'fly') || !!S.R.boss), done: (e) => e.kind === 'super' },
  { id: 'parry', when: (S) => S.R.foes.some((f) => f.mode !== 'idle' && f.kind !== 'fly' && f.kind !== 'sentinel' && Math.hypot(f.x - S.P.x, f.y - S.P.y) < 9), done: (e) => e.kind === 'parry' },
  { id: 'edge', when: (S) => near(S, 'ribbon', 7), done: (e, S) => e.kind === 'jump' || S.P.y < S.geo.top - 6 },
  { id: 'lantern', when: (S) => near(S, 'lantern', 8, true), done: (e) => e.kind === 'bounce' },
  { id: 'observer', when: (S) => near(S, 'observer', 7), done: (e) => e.kind === 'bounce' },
  { id: 'hook', when: (S) => near(S, 'hook', 9.5), done: (e) => e.kind === 'hook' },
  { id: 'glide', when: (S) => S.P.sup === null && S.P.fast > 24 && S.P.y < S.geo.top - 4, done: (e) => e.kind === 'glide' },
  { id: 'arch', when: (S) => near(S, 'arch', 8), done: (e) => e.kind === 'land' && e.id === 'stone' },
  { id: 'wind', when: (S) => S.geo.hazards.some((h) => h.kind === 'wind' && Math.abs(h.y - S.P.y) < h.h / 2 + 2), done: (e) => e.kind === 'room' },
  { id: 'ice', when: (S) => over(S, 'ice'), done: (e) => e.kind === 'move' && e.id === 'brake' },
  { id: 'crack', when: (S) => near(S, 'crack', 6) && S.room.prop[S.geo.props.find((p) => p.kind === 'crack')!.i]! < 2, done: (e) => e.kind === 'break' && e.id === 'crack' },
  { id: 'drop', when: (S) => over(S, 'stone') && S.P.y < S.geo.top - 8, done: (e) => e.kind === 'jump' && e.id === 'drop' },
  { id: 'wall', when: (S) => S.P.sup === null && Math.abs(S.P.x) > 13 && S.P.y < S.geo.top - 8, done: (e) => e.kind === 'jump' && e.id === 'wall' },
  { id: 'dash', when: (S) => S.R.ord >= 2 && S.P.sup !== null, done: (e) => e.kind === 'dash' },
] // prettier-ignore

/** Shows one lesson at a time until the action succeeds or the courier moves on. */
export class Hints {
  id = ''
  private x = 0
  private y = 0
  private shown = 0
  /** Lessons that were walked away from are not offered again in this descent. */
  private passed = new Set<string>()
  onDone: (id: string) => void = () => {}
  reset() {
    this.id = ''
    this.passed.clear()
  }
  get text() {
    return PROMPTS[this.id] ?? ''
  }
  update(G: GameState, C: Content, events: readonly GameEvent[]) {
    const R = G.run
    if (!R || R.over || R.ask) return
    if (R.act % 6 !== 0 && !events.length) return
    const S = context(C, G, idle())
    if (this.id) {
      const l = LIST.find((q) => q.id === this.id)!
      if (events.some((e) => l.done(e, S))) {
        const id = this.id
        this.id = ''
        this.onDone(id)
        return
      }
      if (Math.hypot(S.P.x - this.x, S.P.y - this.y) > 8 && R.act - this.shown > 240) {
        this.passed.add(this.id)
        this.id = ''
      }
      return
    }
    // Actions performed before their lesson count as learned.
    for (const e of events)
      for (const l of LIST)
        if (
          !G.profile.hints.includes(l.id) &&
          ['bounce', 'parry', 'hook', 'glide', 'super'].includes(e.kind) &&
          l.done(e, S)
        )
          this.onDone(l.id)
    if (R.hold > 0) return
    const l = LIST.find((q) => !G.profile.hints.includes(q.id) && !this.passed.has(q.id) && q.when(S))
    if (!l) return
    this.id = l.id
    this.x = S.P.x
    this.y = S.P.y
    this.shown = R.act
  }
}
