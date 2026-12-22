import { addReso, box, clamp, emit, hitBall, HY, type Box, type S } from './kit.ts'
import { threaten, type Contact } from './combat.ts'
import type { EchoRecord, Run, Shade } from './types.ts'

const LOOP = 600
export const PATH = 120

/** Places the recorded courier when the run reaches the pinned room. */
export function raiseShade(S: S) {
  const { R, G } = S
  const e = G.profile.echo
  if (!e || R.shade || R.shadeDone || e.mode !== R.mode || e.runId === R.id) return
  if (e.mode === 'quantum' && e.seed !== R.seed) return
  const room = R.rooms[e.ord]
  if (!room || room.tid !== e.tid) return
  R.shade = {
    ord: e.ord, x: e.x, y: room.top + e.y + e.g * HY, g: e.g, t: 0, pouch: e.pouch, reso: e.reso, path: e.path, cuts: e.cuts,
    gone: false,
  } // prettier-ignore
}
export function shadePos(h: Shade): [number, number] {
  const n = h.path.length / 2
  if (!n || h.t >= 480) return [h.x, h.y]
  const f = Math.min(n - 1, h.t / 4)
  const i = Math.floor(f)
  const j = Math.min(n - 1, i + 1)
  const a = f - i
  return [
    h.x + h.path[i * 2]! * (1 - a) + h.path[j * 2]! * a,
    h.y + h.path[i * 2 + 1]! * (1 - a) + h.path[j * 2 + 1]! * a,
  ]
}
export function shadeBox(S: S): Box | null {
  const h = S.R.shade
  if (!h || h.gone || Math.abs(h.ord - S.R.ord) > 1) return null
  const [x, y] = shadePos(h)
  return box(x, y, 1.2, 1.7)
}
export function stepShade(S: S, list: Contact[]) {
  const { R } = S
  const h = R.shade
  if (!h || h.gone || Math.abs(h.ord - R.ord) > 1) return
  // Aggro stays suspended beside a guardian until the courier crosses the centre.
  h.t = (h.t + 1) % LOOP
  if (h.t === 0) emit(S, 'recover', 'loop', h.x, h.y)
  const [x, y] = shadePos(h)
  for (const c of h.cuts) {
    if (h.t === c - 36) emit(S, 'telegraph', 'echo', x, y, 36)
    if (h.t >= c && h.t < c + 6)
      threaten(S, list, (b) => hitBall(b, x, y, 1.5), {
        id: 'shade',
        dmg: S.st.rel(12) ? 2 : 1,
        x,
        y,
        parry: true,
        kind: 'strike',
        onParry: () => shatterShade(S),
      })
  }
}
export function shatterShade(S: S) {
  const { R, G } = S
  const h = R.shade
  if (!h || h.gone) return
  h.gone = true
  R.shadeDone = true
  const [x, y] = shadePos(h)
  R.reso = Math.max(R.reso, clamp(h.reso / 2, 1, 2))
  addReso(S, 0)
  R.pouch += h.pouch
  G.profile.echo = null
  R.shade = null
  unlockRelic(S, 12)
  emit(S, 'refund', 'echo', x, y, h.pouch)
}
export function unlockRelic(S: S, id: number) {
  const p = S.G.profile
  if (p.relics.includes(id)) return
  p.relics.push(id)
  p.relics.sort((a, b) => a - b)
  emit(S, 'unlock', `relic${id}`)
}

/** Builds the durable record left behind by a normal death. */
export function recordEcho(
  S: S,
  at: { ord: number; tid: string; mir: boolean; x: number; y: number },
  floor: number,
): EchoRecord {
  const { R } = S
  const n = R.hist.length / 2
  const path: number[] = []
  const lx = R.hist[R.hist.length - 2] ?? 0
  const ly = R.hist[R.hist.length - 1] ?? 0
  for (let i = 0; i < PATH; i++) {
    const j = n - PATH + i
    const x = j < 0 ? 0 : R.hist[j * 2]! - lx
    const y = j < 0 ? 0 : R.hist[j * 2 + 1]! - ly
    path.push(round3(clamp(x, -4, 4)), round3(clamp(y, -2, 2)))
  }
  const cuts = R.cuts.map((t) => 480 - (R.act - t)).filter((t) => t >= 36 && t < 474)
  return {
    runId: R.id, mode: R.mode, seed: R.seed, rev: R.rev, ord: at.ord, tid: at.tid, mir: at.mir, x: at.x, y: at.y, g: S.geo.g, floor,
    depth: depthOf(R), pouch: R.pouch, reso: R.reso, path, cuts: cuts.length ? spread(cuts) : [360],
  } // prettier-ignore
}
const round3 = (x: number) => Math.round(x * 1000) / 1000 + 0
/** Drops recorded slashes that would leave no readable gap. */
const spread = (xs: number[]) => xs.filter((t, i) => i === 0 || t - xs[i - 1]! >= 48)
export const depthOf = (R: Run) => Math.floor(Math.max(0, R.deep0 - R.low))
