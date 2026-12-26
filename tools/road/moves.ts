/** Everything the courier can do, in hand at once, with a list on the screen that ticks itself off. For tests only. */
import { BOSS, FORMS } from '../../src/afterfall/state.ts'
import { newChart } from '../../src/abyss/state.ts'
import { bosses, forms, travel } from '../../src/unbound/kit/content.mjs'
import type { GameState } from '../../src/sim/types.ts'
import { FAMILY, kitOf } from '../../src/unbound/state.ts'
import { CLASSIC, SLOTS } from '../../src/unbound/tech.ts'
import moves from '../../src/content/base/moves.json' with { type: 'json' }
import { rich } from '../../tests/unbound/util.ts'

/** A save with every weapon, technique, power, form and world ability, all at their highest rank. */
export function everything(): GameState {
  const G = rich()
  const k = G.af!
  k.ab = newChart(true)
  k.p.xp = Object.fromEntries(FAMILY.slice(0, 12).map((w) => [w, 999]))
  k.p.skills = Object.fromEntries(FAMILY.slice(0, 12).map((w) => [w, ['edge', 'flow', 'depth', 'legend']]))
  k.primary = 'scythe'
  k.reserve = 'spear'
  k.form = 'pride'
  k.tech = Object.keys(BOSS)[0]!
  return G
}

const BUTTON: Record<string, string> = { strike: 'X', heavy: 'Y', art: 'LB+X', execute: 'B', dash: 'RT', up: 'Up', down: 'Down' } // prettier-ignore
const words = (t: string) => t.replace(/\{(\w+)\}/g, (_, k: string) => BUTTON[k] ?? k)
export interface Item { id: string; name: string; how: string } // prettier-ignore
export interface Group { name: string; items: Item[] } // prettier-ignore
/** Needs that a technique has besides its button. */
const NEEDS: Record<number, string> = { 2: 'at a wall', 3: 'below a ceiling', 4: 'near an enemy', 6: 'in the air', 8: 'as you land', 11: 'near an enemy', 13: 'at a wall' } // prettier-ignore
export const GROUPS: Group[] = [
  {
    name: 'Moves',
    items: [
      ['jump', 'Jump', 'A'],
      ['glide', 'Glide', 'hold A while falling'],
      ['dash', 'Dash', 'RT'],
      ['hook', 'Grapple', 'RB'],
      ['swing', 'Swing', 'hold RB on the rope'],
      ['guard', 'Guard', 'LT'],
      ['swap', 'Change weapon', 'right stick click'],
      ['skill', 'Weapon skill', 'RB and X together, weapons 5 to 12'],
      ['super', 'Super', 'LB+Y'],
      ['overdrive', 'Overdrive', 'LB+LT'],
      ['choice', 'Next traversal technique', 'LB+B'],
      ['near', 'Nearer plane', 'LB+D-pad up'],
      ['far', 'Farther plane', 'LB+D-pad down'],
      ['flood', 'Turn the valve', 'LB+D-pad left, at a valve'],
      ['leisure', 'Quiet actions', 'LB+D-pad right'],
      ['photo', 'Photo mode', 'LB+Menu'],
      ['map', 'Map', 'tap LB'],
      ['loadout', 'Loadout', 'Flick right stick down'],
    ].map(([id, name, how]) => ({ id: id!, name: name!, how: how! })),
  },
  { name: 'Weapon techniques', items: SLOTS.map((s, i) => ({ id: `slot:${i}`, name: '', how: words(s.how) })) },
  {
    name: 'More of the first four weapons',
    items: FAMILY.slice(0, 4).flatMap((w) =>
      CLASSIC.map((c) => ({
        id: `old:${w}.${c.verb}`,
        name: `${kitOf(w).name}: ${moves.moves.find((m) => m.key === `${w}.${c.verb}`)!.label}`,
        how: words(c.how),
      })),
    ),
  },
  {
    name: 'Traversal, LB+A',
    items: travel.map((name, i) => ({ id: `move:${i}`, name, how: `LB+A${NEEDS[i] ? `, ${NEEDS[i]}` : ''}` })),
  },
  { name: 'Guardian powers, LB+RT', items: bosses.map((b, i) => ({ id: `power:${i}`, name: b.spell, how: 'LB+RT' })) },
  {
    name: 'Forms',
    items: forms.flatMap((f, i) => {
      const id = [...FORMS, 'unbound'][i]!
      return [
        { id: `form:${id}`, name: f.name, how: 'left stick click' },
        { id: `stride:${i}`, name: `${f.name}, step`, how: 'LB+left stick click' },
        { id: `finish:${i}`, name: f.finish, how: 'LB+right stick click' },
      ]
    }),
  },
  {
    name: 'Techniques of the hidden guardians',
    items: Object.values(BOSS).map((b) => ({ id: `tech:${b.id}`, name: b.name, how: 'hold LB+RB, press X' })),
  },
  {
    name: 'Weapons',
    items: FAMILY.flatMap((w) => [
      { id: `arm:${w}`, name: kitOf(w).name, how: 'X' },
      { id: `great:${w}`, name: kitOf(w).ultimate, how: 'LB+Y' },
    ]),
  },
]
export const KIT = {
  groups: GROUPS,
  weapons: FAMILY,
  weaponNames: FAMILY.map((w) => kitOf(w).name),
  slots: FAMILY.map((w) => kitOf(w).moves.map((m) => m.name)),
  travel: [...travel],
  powers: bosses.map((b) => b.spell),
  forms: [...FORMS, 'unbound'],
  formNames: forms.map((f) => f.name),
  techs: Object.values(BOSS).map((b) => b.id),
  techNames: Object.values(BOSS).map((b) => b.name),
}

/**
 * Runs in the page. Flick the right stick up to open the equipment selector.
 * Soul, strength, form charge and health stay full.
 */
export function install([K, bits, bench]: [typeof KIT, Record<string, number>, boolean]) {
  const w = window as any
  const app = w.app
  const done: Set<string> = (w.done = new Set<string>())
  w.answers = {} as Record<string, number>
  w.said = [] as string[]
  let page = 0
  let choosing = false
  let shown = true
  let last = ''
  const mark = (id: string) => {
    if (done.has(id) || !known.has(id)) return
    done.add(id)
    draw()
  }
  const known = new Set(K.groups.flatMap((g) => g.items.map((i) => i.id)))
  let called = ''
  /** What the called enemy does: it stands still, it fights, or it reels. */
  let part: 'post' | 'fight' | 'reel' = 'post'
  let post = [0, 0]
  let look = 1
  const live = () => app.G.run?.af?.ub && app.G.run
  const box = document.createElement('div')
  box.id = 'moves'
  box.style.cssText = 'position:fixed;left:14px;top:262px;width:340px;z-index:99998;pointer-events:none;background:#0b0d12d9;color:#fff;border:1px solid #ffdda066;border-radius:8px;padding:9px 12px;font:12.5px/1.5 system-ui' // prettier-ignore
  document.body.append(box)
  const row = (a: string, b: string, css = '') => {
    const d = document.createElement('div')
    d.style.cssText = `display:flex;justify-content:space-between;gap:10px;${css}`
    for (const t of [a, b]) {
      const s = document.createElement('span')
      s.textContent = t
      if (t === b) s.style.cssText = 'color:#ffdda0;text-align:right;flex:none;max-width:60%'
      d.append(s)
    }
    return d
  }
  function draw() {
    const R = live()
    box.hidden = (!shown && !choosing) || !R
    if (!R) return
    const g = K.groups[page]!
    const at = K.weapons.indexOf(R.weapon)
    const k = app.G.af
    const open = g.items.filter((i) => !done.has(i.id))
    const name = (i: { id: string; name: string }) => i.name || K.slots[at]?.[Number(i.id.slice(5))] || i.id
    box.replaceChildren(
      row(`${g.name}`, `${g.items.length - open.length} of ${g.items.length} tried`, 'font-weight:700;font-size:14px'),
      ...open.slice(0, 8).map((i) => row(name(i), i.how)),
      ...(open.length ? [] : [row('All tried', '')]),
      row(
        choosing ? 'Choose equipment' : 'Equipment',
        choosing ? 'Flick up to close' : 'Flick right stick up',
        'margin-top:6px;border-top:1px solid #ffffff33;padding-top:5px;font-weight:700',
      ),
      ...(choosing
        ? [
            row(K.weaponNames[at] ?? R.weapon, 'D-pad left, right: weapon'),
            row(K.powers[k.ub.cast] ?? '', 'D-pad up, down: power'),
            row(K.formNames[K.forms.indexOf(k.form)] ?? '', 'RB: form'),
            row(K.travel[k.ub.move] ?? '', 'X: traversal'),
            row(K.techNames[K.techs.indexOf(k.tech)] ?? '', 'Y: hidden technique'),
            row('', 'B: enemy that stands, fights, reels'),
            row('', 'RT, LT: next, last list'),
            row('', 'A: hide this'),
          ]
        : []),
    )
  }
  const turn = (list: readonly string[], now: string, n: number) => list[(list.indexOf(now) + n + list.length) % list.length]! // prettier-ignore
  const say = (t: string) => {
    app.hud.toast(t)
    draw()
  }
  /** The next one that nobody has tried, or simply the next one. */
  const fresh = (kind: string, n: number, now: number) => {
    for (let i = 1; i <= n; i++) if (!done.has(`${kind}:${(now + i) % n}`)) return (now + i) % n
    return (now + 1) % n
  }
  w.arm = (id: string) => {
    const R = live()
    if (!R) return
    const relic = K.weapons.indexOf(id) >= 12
    const second = turn(K.weapons, id, 1)
    const k = app.G.af
    k.ub.first = relic ? id : ''
    k.ub.second = K.weapons.indexOf(second) >= 12 ? second : ''
    // A relic replaces the corresponding normal slot. Don't leave a duplicate
    // primary and reserve behind when cycling through the end of the list.
    k.primary = relic ? '' : id
    k.reserve = k.ub.second ? '' : second
    R.weapon = id
    R.p.atk = R.p.sup2 = null
    Object.assign(R.af.s, { primary: id, reserve: second })
    say(K.weaponNames[K.weapons.indexOf(id)]!)
  }
  w.wear = (id: string) => {
    app.G.af.form = id
    const R = live()
    if (R) Object.assign(R.af.s, { active: '', until: 0, readyAt: 0, charge: 100, copied: '' })
    say(`${K.formNames[K.forms.indexOf(id)]}: press the left stick`)
  }
  w.foe = async () => {
    const R = live()
    const near = R?.foes.find((f: any) => f.id === called && f.hp > 0 && Math.hypot(f.x - R.p.x, f.y - R.p.y) < 7)
    if (near) {
      part = part === 'post' ? 'fight' : 'reel'
      if (part === 'fight') return say('It fights')
      // Weak and reeling, which is when it can be finished.
      Object.assign(near, { hp: near.max * 0.15, mode: 'stagger', t: 420, summon: false })
      return say('It reels: finish it with B')
    }
    if (!R || !R.p.sup) return say('Stand on a floor to call an enemy')
    const [f, c, i] = await Promise.all(['/src/sim/foes.ts', '/src/sim/kit.ts', '/src/input/frame.ts'].map((q) => import(q))) // prettier-ignore
    const S = c.context(app.C, app.G, i.idle(R.tick))
    const x = R.p.x + (R.p.face || 1) * 2.6
    // Summoned: it belongs to no room, so that its end leaves nothing behind in the save.
    const q = f.spawnFoe(S, { kind: 'duelist', x, sy: R.p.y - 0.8, ord: R.ord, tag: 'wave', seq: 0, summon: true })
    // It looks at whoever called it. Seen from behind, a heavy blow becomes the attack in the back.
    Object.assign(q, { mode: 'move', t: 0, lx: R.p.x, ly: R.p.y, face: -(R.p.face || 1) })
    look = q.face
    q.hp = q.max = 900
    called = q.id
    part = 'post'
    post = [q.x, q.y]
    say('An enemy that stands still')
  }
  const layer = (b: number) => {
    const R = live()
    if (!R) return
    const k = app.G.af
    if (b === 15 || b === 14) w.arm(turn(K.weapons, R.weapon, b === 15 ? 1 : -1))
    else if (b === 12 || b === 13)
      say(K.powers[(k.ub.cast = b === 12 ? fresh('power', 22, k.ub.cast) : (k.ub.cast + 21) % 22)]!) // prettier-ignore
    else if (b === 5) w.wear(turn(K.forms, k.form, 1))
    else if (b === 2) say(K.travel[(k.ub.move = fresh('move', 16, k.ub.move))]!)
    else if (b === 3) say(K.techNames[K.techs.indexOf((k.tech = turn(K.techs, k.tech, 1)))]!)
    else if (b === 1) void w.foe()
    else if (b === 7 || b === 6) page = (page + (b === 7 ? 1 : -1) + K.groups.length) % K.groups.length
    else if (b === 0) shown = !shown
    draw()
  }
  w.layer = layer
  w.move = (x: number, y: number) => (post = [x, y])
  // A flick arms one selection. Consume that press until release so it cannot also swing or move.
  const s = app.sampler
  const real = s.pad.bind(s)
  let flick = false
  let prior: boolean[] = []
  const mute = new Set<number>()
  s.pad = (p: Gamepad | null) => {
    if (!p) {
      choosing = flick = false
      prior = []
      mute.clear()
      return real(p)
    }
    const on = p.buttons.map((b) => b.pressed || b.value > 0.5)
    for (const i of mute) if (!on[i]) mute.delete(i)
    const axis = p.axes[3] ?? 0
    if (app.nav.open || !live()) choosing = false
    else if (!flick && axis < -0.72) {
      choosing = !choosing
      draw()
    } else if (choosing) {
      const index = on.findIndex((down, i) => down && !prior[i] && !mute.has(i))
      if (index >= 0) {
        choosing = false
        mute.add(index)
        layer(index)
      }
    }
    flick = axis < (flick ? -0.35 : -0.72)
    prior = on
    if (!choosing && !mute.size) return real(p)
    return real({
      index: p.index,
      connected: p.connected,
      axes: choosing ? [0, 0] : p.axes,
      buttons: p.buttons.map((b, i) => (choosing || mute.has(i) ? { pressed: false, value: 0 } : b)),
    })
  }
  const tick = app.tick.bind(app)
  app.tick = () => {
    const R = live()
    if (R) {
      R.soul = 100
      R.hp = Math.max(R.hp, (w.most = Math.max(w.most ?? 0, R.hp)))
      R.af.ub.st = Math.max(R.af.ub.st, 100)
      R.af.ub.powerAt = R.af.tech.at = 0
      if (!R.af.s.active) Object.assign(R.af.s, { charge: 100, readyAt: 0 })
    }
    const f = part === 'post' && R?.foes.find((x: any) => x.id === called && x.hp > 0)
    if (f)
      Object.assign(f, {
        x: post[0],
        px: post[0],
        y: post[1],
        py: post[1],
        vx: 0,
        vy: 0,
        mode: 'idle',
        t: 0,
        hp: f.max,
        ...(w.back ? {} : { face: look }),
      })
    const was = R?.af.ub.judge
    const r = tick()
    const Q = live()
    if (Q) {
      const P = Q.p
      if (P.glide > 0) mark('glide')
      if (P.dash) mark('dash')
      if (P.hook) mark('hook')
      if (P.hook?.swing) mark('swing')
      if (P.sup2 || P.atk?.key.endsWith('.super')) {
        mark('super')
        mark(`great:${Q.weapon}`)
      }
      if (P.atk) mark(`old:${P.atk.key}`)
      const j = Q.af.ub.judge
      if (j && !was) mark(j.form >= 0 ? `finish:${j.form}` : `great:${Q.weapon}`)
      const f = s.prior
      for (const b of ['near', 'far', 'flood']) if (f & bits[b]!) mark(b)
      if (Q.weapon !== last) draw()
      last = Q.weapon
    }
    return r
  }
  const react = app.react.bind(app)
  app.react = (ev: { kind: string; id: string }[]) => {
    const R = live()
    for (const e of ev) {
      const id = e.id ?? ''
      const [a = '', b = ''] = id.replace(/^ub\./, '').split(/[:.](.*)/)
      w.answers[id] = (w.answers[id] ?? 0) + 1
      if (e.kind === 'af' || e.kind === 'strike')
        w.said = [...w.said, `${R?.act}:${e.kind === 'strike' ? 'strike ' : ''}${id}`].slice(-40)
      if (e.kind === 'jump') mark('jump')
      if (e.kind !== 'af' || !R) continue
      if (id.startsWith('ub.slot:')) {
        mark(`slot:${b}`)
        mark(`arm:${R.weapon}`)
      } else if (id.startsWith('ub.move:')) {
        mark(`move:${b}`)
        const f = K.forms.indexOf(R.af.s.active)
        if (s.prior & bits.stride! && f >= 0) mark(`stride:${f}`)
      } else if (id.startsWith('ub.power:')) mark(`power:${b}`)
      else if (id.startsWith('ub.choice:')) mark('choice')
      else if (a === 'form' && K.forms.includes(b)) mark(`form:${b}`)
      else if (a === 'tech') mark(`tech:${app.G.af.tech}`)
      else if (a === 'super' && K.weapons.includes(b)) {
        mark(`great:${b}`)
        mark('super')
      } else if (['guard', 'overdrive', 'swap', 'skill'].includes(a)) mark(a)
      else if (id === 'execute') mark('slot:21')
    }
    return react(ev)
  }
  setInterval(() => {
    const top = app.nav.top?.id
    if (top === 'map' || top === 'loadout') mark(top)
    if (top === 'photo') mark('photo')
    if (top === 'leisure' || app.G.run?.af?.lw?.leis > 0) mark('leisure')
    box.hidden = (!shown && !choosing) || !live() || app.nav.open || app.phase !== 'playing'
  }, 200)
  if (bench) w.pageOf = (n: number) => ((page = n), draw())
  draw()
}
