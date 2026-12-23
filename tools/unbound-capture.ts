/**
 * Photographs the Unbound update in the running game.
 *   node tools/unbound-capture.ts OUT [--only arms,slots,moves,forms,foes,bosses,rooms,home,fx] [--ids a,b] [--set '{}'] [--big] [--near 7]
 */
import { D } from '../src/afterfall/kit/rules.ts'
import { enterSide } from '../src/afterfall/pocket.ts'
import { SPAN } from '../src/unbound/travel.ts'
import { SPECIES } from '../src/unbound/species.ts'
import { FAMILY } from '../src/unbound/state.ts'
import { arenaOf } from '../src/unbound/modes.ts'
import { arena, contest, type Free, free, ord, range, rich, ring, U } from '../tests/unbound/util.ts'
import { copy, photograph, type Shot } from './photo.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const only = opt('--only', '').split(',').filter(Boolean)
const ids = opt('--ids', '').split(',').filter(Boolean)
const near = Number(opt('--near', '0'))
const shot = (name: string, s: Free, more: Partial<Shot> = {}): Shot => {
  s.R.hp = Math.max(s.R.hp, 5)
  return { name, G: copy(s.G), ...(near ? { near } : {}), ...more }
}
const floor = (w: string, more: { form?: string; reserve?: string } = {}) => free(ord('limbo.lesson'), { weapon: w, ...more }).stand(0, 1).go(30) // prettier-ignore
const AIR = [13, 14, 20, 23]
const inAir = (s: Free) => {
  s.put(s.P.x, s.P.y + 3)
  Object.assign(s.P, { sup: null, vy: 0 })
  return s
}

const SHOTS: Record<string, () => Shot[]> = {
  /** Every weapon: stance, light, heavy, launcher, air and art. */
  arms: () =>
    FAMILY.flatMap((w) =>
      [0, 5, 12, 24].map((slot) => shot(`arm-${w}-${slot}`, floor(w).swing(slot, 0.45), { wait: 200 })),
    ),
  /** Every movement of the original controller. */
  walk: () => {
    const A = (n: string, up: number, f: (s: Free) => void) => {
      const s = floor(ids[0] ?? 'scythe')
      s.R.foes = []
      if (up) {
        s.put(s.P.x, s.P.y + up)
        Object.assign(s.P, { sup: null, vy: 0 })
      }
      f(s)
      return shot(`walk-${n}`, s, { wait: 200 })
    }
    const set = (o: object) => (s: Free) => void Object.assign(s.P, o)
    return [
      A('idle', 0, () => {}),
      A('run-a', 0, set({ vx: 9 })),
      A('run-b', 0, (s) => void (Object.assign(s.P, { vx: 9 }), (s.R.act += 20))),
      A('run-c', 0, (s) => void (Object.assign(s.P, { vx: 9 }), (s.R.act += 40))),
      A('rise', 2, set({ vy: 12 })),
      A('apex', 3, set({ vy: 2 })),
      A('fall', 4, set({ vy: -12 })),
      A('dive', 4, set({ vy: -22, fast: 12 })),
      A('glide', 4, set({ vy: -2, glide: 30 })),
      A('dash', 0, set({ dash: { t: 8, dir: 1 } })),
      A('slide', 0, set({ slide: { t: 12, dir: 1, roll: false } })),
      A('roll-a', 0, set({ slide: { t: 8, dir: 1, roll: true } })),
      A('roll-b', 0, set({ slide: { t: 14, dir: 1, roll: true } })),
      A('turn', 3, set({ turnT: 6 })),
      A('kick', 3, set({ kickT: 14 })),
      A('climb', 3, set({ climb: 10 })),
      A('land', 0, set({ landT: 8 })),
      A('parry', 0, set({ parryPose: 16 })),
      A('hurt', 0, set({ stun: 14 })),
      A('ring', 0, set({ ringT: 40 })),
      A('hook', 3, set({ hook: { x: 3, y: 8, t: 14, r: 5, swing: false } })),
      A('swing', 3, set({ hook: { x: 1, y: 8, t: 30, r: 5, swing: true } })),
    ]
  },
  slots: () =>
    (ids.length ? FAMILY.filter((w) => ids.includes(w)) : ['scythe', 'unwritten']).flatMap((w) =>
      range(25)
        .filter((k) => k !== 21)
        .map((slot) => {
          const s = floor(w)
          if (AIR.includes(slot)) inAir(s)
          return shot(`slot-${w}-${slot}`, s.swing(slot, 0.5), { wait: 200 })
        }),
    ),
  moves: () =>
    range(16).flatMap((m) =>
      [0.25, 0.7].map((k, i) => {
        const s = floor('scythe')
        if (![1, 5, 8, 9].includes(m)) inAir(s)
        const a = s.ub
        Object.assign(a, { move: m, mt: Math.round(SPAN[m]! * (1 - k)), dir: 1 })
        if (m === 0) a.rope = { x: s.P.x + 3, y: s.P.y + 4, len: 5 }
        if (m === 14) a.anchor = { ord: s.R.ord, x: s.P.x - 3, y: s.P.y, vx: 0, vy: 0, g: 1 }
        if ([1, 5, 9].includes(m)) s.P.vx = 12
        return shot(`move-${m}-${i}`, s, { wait: 200 })
      }),
    ),
  forms: () =>
    [...D.forms.map((f) => f.id), 'unbound'].flatMap((f) => {
      const G = rich((g) => void (g.af!.form = f as never))
      const make = () => {
        const s = free(ord('limbo.lesson'), { G: copy(G), weapon: 'scythe', form: f })
          .stand(0, 1)
          .go(20)
        s.a.s.active = f as never
        return s
      }
      const cut = make()
      cut.a.s.active = f as never
      return [shot(`form-${f}-idle`, make()), shot(`form-${f}-cut`, cut.swing(0, 0.5), { wait: 200 })]
    }),
  judge: () =>
    range(8).flatMap((i) =>
      [0.35, 0.6].map((k, j) => {
        const f = [...D.forms.map((x) => x.id), 'unbound'][i]!
        const s = floor('scythe', { form: f })
        s.G.af!.form = f as never
        s.a.s.active = f as never
        const t = Math.round(108 * k)
        s.ub.judge = { a: 'x', t, form: i, dmg: 10 }
        s.ub.fx.push({ id: 900, k: 'judge', a: 'x', x: s.P.x, y: s.P.y, vx: 0, vy: 0, t: 108 - t, n: 108, r: 6, dmg: 0, f: 1, hits: [] }) // prettier-ignore
        return shot(`judge-${f}-${j}`, s, { wait: 200 })
      }),
    ),
  /** Four creatures a picture: idle, walking, warning and attacking. */
  foes: () =>
    SPECIES.filter((s) => !ids.length || ids.includes(String(s.id))).map((q) => {
      const s = ring()
      s.R.foes = []
      s.put(-10, s.P.y)
      s.stand(-10, 0)
      for (const [i, m] of (['move', 'tell', 'act'] as const).entries()) s.creature(q.id, 5 + i * 7, m, 0)
      return shot(`foe-${String(q.id).padStart(3, '0')}`, s, { wait: 250 })
    }),
  bosses: () =>
    range(22).flatMap((i) =>
      [0, 1].map((late) => {
        const last = i < 14 ? U.bosses[arenaOf(i).replace('.boss', '')]!.phases.length - 1 : 2
        const s = arena(i, late ? last : 0)
        s.go(700, {}, 0, (r) => {
          r.R.hp = 6
          const h = r.a.hb
          const m = h && r.R.boss!.id.startsWith('hidden') ? h.mode : r.R.boss?.mode
          return r.R.act > 200 && m === 'tell'
        })
        s.go(18)
        return shot(`boss-${String(i).padStart(2, '0')}-${late}`, s, { wait: 900 })
      }),
    ),
  rooms: () =>
    range(11).flatMap((c) =>
      ['under', 'a', 'b', 'run'].map((p) => {
        const s = free(ord('limbo.lesson')).visit(`ub.${c}.${p}`)
        s.go(p === 'under' ? 40 : 150)
        return shot(`room-${String(c).padStart(2, '0')}-${p}`, s, { wait: 900 })
      }),
    ),
  signs: () =>
    ['limbo', 'greed', 'treachery'].flatMap((c) =>
      ['lesson', 'vault', 'rest'].map((r) => {
        const G = rich((g) => void Object.assign(g.af!.ub!, { decoded: [], walls: [] }))
        const s = free(ord(`${c}.${r}`), { G })
        return shot(`sign-${c}-${r}`, s.go(60), { wait: 900 })
      }),
    ),
  home: () => {
    const G = rich(
      (g) => void (g.af!.ub!.home = Object.fromEntries(range(12).map((i) => [i, [-9 + (i % 8) * 2.8, 0]]))),
    )
    const s = free(ord('limbo.rest'), { G }).visit('ub.home').go(60)
    const t = free(ord('limbo.rest'), { G: rich((g) => void Object.assign(g.af!.ub!, { coat: 1, scarf: 1 })) }).visit('ub.home').go(60) // prettier-ignore
    return [shot('home-full', s), shot('home-dye', t)]
  },
  /** The new tenants of an annex whose letter is home. */
  annex: () =>
    D.branches.map((b, i) => {
      const s = free(ord(`${b.from}.vault`), { seed: 70 + i })
      enterSide(s.ctx(), `annex.${b.id}`, -7.5, -4)
      s.go(40)
      const f = s.R.foes[0]!
      s.put(f.x > 0 ? f.x0 + 1 : f.x1 - 1, f.sy + 0.8)
      s.P.face = f.x > 0 ? 1 : -1
      return shot(`annex-${b.id}`, s.go(4), { wait: 700 })
    }),
  /** The same place in each of the four weathers. */
  air: () =>
    range(4).map((n) => {
      const s = free(ord('wrath.trial')).go(60)
      s.ub.weather = n
      return shot(`air-${n}`, s, { wait: 900 })
    }),
  letters: () =>
    [0, 9, 19, 28, 33, 43, 52, 57, 66, 72, 73, 74, 80, 81].map((n) => {
      const s = contest(
        'letters',
        {},
        rich((g) => void (g.af!.ub!.stage = n)),
      )
      return shot(`letter-${n}`, s.go(120))
    }),
}

if (process.argv[1]?.endsWith('unbound-capture.ts')) {
  const out = args[0] ?? 'reports/unbound'
  const big = args.includes('--big')
  const list = Object.entries(SHOTS)
    .filter(([k]) => !only.length || only.includes(k))
    .flatMap(([, make]) => make())
    .filter(
      (s) => !ids.length || only.includes('slots') || only.includes('foes') || ids.some((i) => s.name.includes(i)),
    )
  const errors = await photograph(list, {
    out, size: near ? [1920, 1080] : big ? [1280, 720] : [720, 405], set: JSON.parse(opt('--set', '{}')) as object, sheet: only.join('-') || 'all', cols: Number(opt('--cols', '4')),
  }) // prettier-ignore
  console.log(`${list.length} pictures. ${errors.length ? errors.slice(0, 20).join('\n') : 'No browser errors.'}`)
}
