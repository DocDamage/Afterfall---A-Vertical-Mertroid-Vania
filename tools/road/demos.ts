import { BIT } from '../../src/input/frame.ts'
import type { GameState } from '../../src/sim/types.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import { stageOf } from '../../src/abyss/road/road.ts'

type Seg = [number, number]
const {
  left: L, right: R, up: U, down: D, jump: J, strike: X, dash: H, hook: K, super: S, heavy: V, art: A, swap: W, execute: E, parry: P, overdrive: O,
  loadout, map, leisure, travel: T, cycle: C, power, transform, stride, finish, ability,
} = BIT // prettier-ignore
const tap = (m: number, rest = 40, n = 6): Seg[] => [[m, n], [0, rest]] // prettier-ignore
const one =
  (...segs: Seg[][]) =>
  (): Seg[][] =>
    segs
/** Presses toward the nearest partner. */
const facing =
  (f: (d: number) => Seg[]) =>
  (G: GameState): Seg[][] => {
    const p = G.run!.p
    const t = [...G.run!.foes].filter((e) => e.hp > 0).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
    return [f(!t || t.x > p.x ? R : L), f(!t || t.x > p.x ? L : R)]
  }

/** How a teacher would show every exercise of the school. Each entry gives one or more ways to try. */
export const DEMOS: Record<string, (G: GameState) => Seg[][]> = {
  run: one([[R, 60]]),
  jump: one(tap(J)),
  high: one([[0, 30], [R | J, 50], [R, 40]], [[R | J, 46], [R, 30], [L, 30]]),
  leap: one([[0, 20], [R | J, 46], [R, 4], [R | J, 60], [R, 50]], [[0, 20], [J, 46], [0, 4], [R | J, 60], [R, 50]]),
  dash: one(tap(R | H, 100), tap(L | H, 100)),
  drop: one([[D, 4], [D | J, 6], [0, 30]]),
  glide: one([[L | J, 40], [L, 4], [L | J, 160]]),
  wall: one([[L, 20], [L | J, 40], [L, 6], [L | J, 40], [L, 90]]),
  slide: one([[R, 20], [R | D, 2], [R | D | H, 6], [R, 60]]),
  bell: one(tap(R | X)),
  look: one([[D, 90]]),
  hook: one([[0, 20], [U | R | K, 6], [0, 60]], [[0, 20], [K, 6], [0, 60]]),
  swing: one([[R | J, 30], [R | U | K, 120], [R | K, 60]], [[R | U | K, 120], [R | K, 60]]),
  mantle: one([[R, 60], [R | J, 60], [R, 40], [R | U, 60]], [[R, 20], [R | J, 60], [R, 30], [R | U, 40]]),
  wind: one([[R, 40], [R | J, 40], [R, 3], [R | J, 160], [J, 120], [L | J, 120]]),
  fall: one([[L, 60], [L | D, 200]]),
  string: facing((d) => tap(d | X, 14)),
  heavy: facing((d) => tap(d | V, 22)),
  rise: facing(() => tap(U | X, 60)),
  air: facing((d) => [[J, 16], [0, 2], [X, 5], [0, 14], [X, 5], [0, 60], [d, 2]]),
  charge: facing((d) => [[d | V, 6], [V, 60], [0, 60]]),
  guard: one([[P, 5], [0, 175]]),
  answer: one([[P, 5], [0, 10], [X, 5], [0, 160]]),
  dodge: facing((d) => [[d | H, 5], [0, 14], [X, 5], [0, 336]]),
  finish: facing((d) => [[d, 14], [E, 5], [0, 60]]),
  swap: one(tap(W, 50)),
  art: one(tap(A, 80)),
  super: one(tap(S, 120)),
  over: one(tap(O, 60)),
  skill: one([[K | X, 6], [0, 80]]),
  loadout: one(tap(loadout)),
  map: one(tap(map)),
  sit: one(tap(leisure)),
  step: one(tap(T, 70)),
  cycle: one(tap(C, 40)),
  scarf: one([[R | T, 6], [R, 60], [R | J, 6], [R, 60]]),
  power: one(tap(power, 100)),
  form: one(tap(transform, 60)),
  stride: one(tap(stride, 60)),
  last: one(tap(finish, 200)),
  secret: one([[ability, 6], [ability | X, 5], [0, 60]]),
  lantern: one([[0, 30]]),
  talk: one(tap(BIT.interact)),
  sack: one([[0, 200]]),
} // prettier-ignore

/** Over the thorns of the loft: from bell to bell, each struck from above. */
const cross = (G: GameState): number => {
  const p = G.run!.p
  const st = stageOf('school.loft')!
  const y = p.y - 0.8 - baseOf(st)
  if (p.sup !== null) return p.x > 0 ? L | J : 0
  const next = st.switches
    .map((q) => q.x)
    .filter((x) => x < p.x + (p.vy > 0 && p.x < 11 ? -1.5 : 1) && x > -5)
    .sort((a, b) => b - a)[0]
  if (next === undefined) return p.x < -11.5 ? 0 : L | (p.vy < 0 ? J : 0)
  const near = Math.abs(p.x - next) < 0.9
  const go = near ? 0 : p.x > next ? L : R
  if (p.vy > 0) return go | (y < 41 && p.x > 12 ? J : 0)
  if (near && y < 40.6) return D | (G.run!.tick % 8 < 4 ? X : 0)
  return go | (near ? 0 : J)
}
/** A real fight cannot be shown by heart. This looks at the enemy on every tick. */
export const FIGHTS: Record<string, (G: GameState, i: number) => number> = Object.fromEntries([
  ['bounce', cross],
  ...['duel', 'guards'].map((id): [string, (G: GameState, i: number) => number] => [
    id,
    (G: GameState, i: number) => {
      const p = G.run!.p
      const t = [...G.run!.foes].filter((e) => e.hp > 0 && Math.abs(e.y - p.y) < 4).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
      if (!t) return 0
      const d = t.x > p.x ? R : L
      const far = Math.abs(t.x - p.x)
      if (far > 3) return d
      const turn = (p.face > 0) !== (t.x > p.x) ? d : 0
      return i % 12 < 5 ? turn | X : turn
    },
  ]),
]) // prettier-ignore
