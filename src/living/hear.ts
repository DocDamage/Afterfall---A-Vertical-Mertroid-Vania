import { FORMS, plain, story } from '../afterfall/state.ts'
import { hiddenId } from '../afterfall/bosses.ts'
import type { S } from '../sim/kit.ts'
import type { GameEvent, Player } from '../sim/types.ts'
import { felled, foeKey, opened, witness } from './foes.ts'
import type { Event } from './kit/world.ts'
import { bump, D, find, flag, put, tell, trim } from './state.ts'
import { bellKey, bellList, lessonBell, toneOf } from './terrain.ts'
import { ring } from './kit/world.ts'
import type { Life, Live } from './types.ts'

const done = new WeakMap<S, number>()
export const cues = new WeakMap<Player, string[]>()
/** Room-local, unmirrored place. */
export const local = (S: S, x: number, y: number) => ({ x: r2(S.room.mir ? -x : x), y: r2(y - S.geo.top) })
const r2 = (v: number) => Math.round(v * 100) / 100 + 0
export const roomKey = (S: S) => plain(S.geo.room.id)

/** Facts of this layer that the kit's ledger understands. */
const FACTS = new Set([
  'eligible', 'spare', 'campaign', 'fast', 'reflectKill', 'envBoss', 'traversalExit', 'loop', 'upDoor', 'alternate', 'shortcut', 'ascent', 'recursive',
]) // prettier-ignore

/** Reads the finished part of a batch once and adds the facts that follow from it. */
export function relate(S: S, k: Life, a: Live) {
  const { P } = S
  let i = done.get(S) ?? 0
  for (; i < S.ev.length; i++) {
    const e = S.ev[i]!
    switch (e.kind) {
      case 'strike':
        if (P.atk && !P.atk.chained && e.id === P.atk.key) opened(S, a, e.id)
        noise(S, a, 6)
        break
      case 'land':
        noise(S, a, e.n > 16 ? 8 : 6)
        break
      case 'hurt':
        noise(S, a, 8)
        break
      case 'kill':
        if (e.n > 0) felled(k, e.id)
        break
      case 'victory':
        won(S, k, a, e.id.replace('hidden.', ''))
        break
      case 'death':
        died(S, k, a)
        break
      case 'gate':
        k.fresh = true
        break
      case 'break':
        if (e.id === 'cache') find(k, `cache.${roomKey(S)}`, roomKey(S))
        break
      case 'af':
        if (e.id === 'execute.strike') witness(S, a, e.x, e.y)
        break
    }
  }
  done.set(S, i)
}
function noise(S: S, a: Live, r: number) {
  a.noise = { x: S.P.x, y: S.P.y, t: S.R.act, r }
}

function won(S: S, k: Life, a: Live, id: string) {
  const { R } = S
  a.wonHp = a.hpWas
  k.losses[id] ??= 0
  if (id === 'nadir' && R.mode === 'campaign' && story(S)) {
    tell(S, 'campaign')
    k.cycle = { name: 'Iri', ending: S.G.af!.p.endings.at(-1) ?? 'letter' }
  }
  const at = a.circle === id || a.circle === roomKey(S).split('.')[0] ? R.act - a.circleAt : Infinity
  // A circle counts as fast when its guardian falls within a minute of the first step into it.
  if (R.mode === 'campaign' && at < 7200) tell(S, `fast:${id}`)
  if (put(k.bows, id, 64)) tell(S, `bow:${id}`)
  if (R.mode === 'quantum' && R.ord % 6 === 4 && R.startOrd === 0) {
    a.loops++
    tell(S, 'loop', S.P.x, S.P.y, a.loops)
  }
}

function died(S: S, k: Life, a: Live) {
  const { R, P } = S
  const at = local(S, P.x, P.y)
  const boss = R.boss && R.boss.mode !== 'dead' ? hiddenId(R.boss) || R.boss.id : ''
  if (boss) {
    bump(k.losses, boss)
    k.victor = boss
  }
  k.last = {
    tid: roomKey(S), seed: R.seed, top: S.geo.top, mir: S.room.mir, weapon: R.weapon, cause: a.killer || 'world', x: at.x, y: at.y, run: R.id,
  } // prettier-ignore
  bump(k.q.answers, roomKey(S))
}

/** The kit's view of a batch: known ids in local coordinates, everything else left out. */
export function translate(S: S, a: Live): GameEvent[] {
  const out: Event[] = []
  for (const e of S.ev) {
    const put = (kind: string, id = e.id, n = e.n) =>
      out.push({ kind, id, n, seq: e.seq, runId: e.runId, x: e.x, y: e.y })
    switch (e.kind) {
      case 'land':
        // Coming to rest on the entry shelf is the way in, not a landing.
        if (a.t > 20 && S.P.sup !== S.geo.plats[0]?.key) put('land')
        break
      case 'hurt':
        if (e.n > 0) put('hurt')
        break
      case 'strike':
      case 'hit':
      case 'kill':
        put(e.kind)
        break
      case 'victory':
        put('victory', e.id.replace('hidden.', ''))
        break
      case 'death': {
        const at = local(S, e.x, e.y)
        out.push({ kind: 'death', id: a.killer, n: e.n, seq: e.seq, runId: e.runId, ...at })
        break
      }
      case 'break':
        if (e.id === 'cache') put('cache', `cache.${roomKey(S)}`)
        break
      case 'af': {
        const [head, form] = e.id.split('.')
        if (e.id === 'execute.strike') put('execution')
        else if (head === 'form' && FORMS.includes(form ?? '')) put('transform', form)
        else if (head === 'living') {
          const [fact, key] = split(e.id.slice(7))
          if (FACTS.has(fact)) put(fact, key)
        }
        break
      }
    }
  }
  return out as unknown as GameEvent[]
}
export const split = (id: string): [string, string] => {
  const i = id.indexOf(':')
  return i < 0 ? [id, ''] : [id.slice(0, i), id.slice(i + 1)]
}

/** New goals and names since the last look, each announced once. */
export function announce(S: S, k: Life, was: { a: number; t: number; b: number }) {
  k.p.achievements.slice(was.a).forEach((name) => {
    const i = D.achievements.indexOf(name)
    put(k.queue, `living.${String(i + 1).padStart(2, '0')}`, 32)
    tell(S, 'trophy', S.P.x, S.P.y, i + 1)
  })
  k.p.titles.slice(was.t).forEach((t) => tell(S, `title:${t}`, S.P.x, S.P.y, D.titles.indexOf(t)))
  if (Object.keys(k.p.heat).length > 2048 || Object.keys(k.p.scars).length > 2048) trim(k)
}
export const counts = (k: Life) => ({ a: k.p.achievements.length, t: k.p.titles.length, b: k.p.bells.length })

/** A real bell sounded, by ledger or by blade. */
export function toll(S: S, k: Life, a: Live, i: number): number {
  const q = S.geo.props[i]
  if (!q || q.kind !== 'bell') return 0
  const tid = roomKey(S)
  const key = bellKey(tid, i)
  const world = tid.split('.')[0]!
  const n = toneOf(world) || 9
  a.rings[`${S.R.ord}:${i}`] = S.R.act
  a.skip = ''
  const old = k.p.bells.length
  if (k.slow) a.run.lastBell = a.run.last
  const all = tid === 'station' ? [] : bellList(S.C)
  if (tid !== 'station' && ring(k.p, a.run, key, n, all)) flag(S, k, 'chamber')
  if (key === lessonBell(world)) flag(S, k, `tone.${n}`)
  tell(S, 'toll', q.x, q.fy + 1.6, n)
  if (k.p.bells.length > old) find(k, `bell.${key}`, tid)
  return n
}
export { foeKey }
