import { D, grade, techniques } from '../afterfall/kit/rules.ts'
import { placeOf } from '../afterfall/looks.ts'
import { ARENA_TICKS, STYLE_GOAL } from '../afterfall/modes.ts'
import { BOSS, BRANCH, FORMS, MODE, WORLD } from '../afterfall/state.ts'
import type { Content } from '../content/load.ts'
import type { Action } from '../input/frame.ts'
import type { GameState } from '../sim/types.ts'
import { h } from './dom.ts'
import { tr } from './locale.ts'

export interface Show { timer: boolean; ghost: boolean } // prettier-ignore
export interface Beside { wall: { ms: number; marks: number } | null; forecast: { name: string; warning: string } | null; ghost: GameState | null } // prettier-ignore
const NAMES: Record<string, string> = Object.fromEntries(techniques.map((t) => [t.key, t.name]))
const MOVES: Record<string, string> = {
  open: 'Cut', return: 'Return', finish: 'Finisher', air: 'Air cut', turn: 'Turn', drop: 'Drop', launch: 'Lift', rush: 'Rush', end: 'Rush end', charge: 'Charge',
  wall: 'Wall cut', sweep: 'Sweep', counter: 'Counter', hook: 'Hook', pogo: 'Plunge', skill: 'Skill', super: 'Super', parry: 'Parry', bounce: 'Bounce', kill: 'Finish',
} // prettier-ignore
const EVENT = Object.fromEntries(D.events.map((e) => [e.id, e]))
const TASK: Record<string, string> = {
  blood: 'Fell the marked enemy', toll: 'Hook two moving ropes', flood: 'Save two caches', hunt: 'Strike the hunter as it lands', caravan: 'Bring the caravan home',
  invasion: 'Ground both wings', silence: 'Pass without waking anyone',
} // prettier-ignore
/** Minutes, seconds and tenths of simulated or real time. */
export const clockText = (ms: number) => {
  const t = Math.floor(ms / 100)
  const m = Math.floor(t / 600)
  return `${m}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`
}
export const moveName = (C: Content, key: string) => {
  const m = C.moves[key]
  return NAMES[key] ?? MOVES[key] ?? (m ? (MOVES[m.id] ?? m.id[0]!.toUpperCase() + m.id.slice(1)) : key)
}
/** Name shown for the present place, or an empty text where the original name is right. */
export function placeName(C: Content, G: GameState): string {
  const R = G.run!
  const p = R.af ? placeOf(C, R, R.ord) : null
  if (!p) return ''
  if (p.hidden) return C.worlds[p.world]?.name ?? ''
  if (p.annex) return BRANCH[p.annex]!.name
  return WORLD[p.world] || p.world === 'station' ? C.worlds[p.world]!.name : ''
}

/** Expansion part of the heads-up display. Only text and widths that changed are written. */
export class Extra {
  readonly el: HTMLElement
  private was: Record<string, unknown> = {}
  private readonly glyph: (a: Action) => HTMLElement
  private readonly say: (t: string) => void
  private e = {
    arms: h('div', { class: 'arms' }),
    form: h('div', { class: 'form' }, h('span', { class: 'lab' }), h('span', { class: 'bar' }, h('i')), h('small', { class: 'num' })),
    task: h('div', { class: 'task' }),
    law: h('div', { class: 'law' }),
    style: h('div', { class: 'style' }, h('b'), h('span', { class: 'meter' }, h('i')), h('small')),
    clock: h('div', { class: 'timer num' }),
  } // prettier-ignore
  constructor(glyph: (a: Action) => HTMLElement, say: (t: string) => void) {
    this.glyph = glyph
    this.say = say
    const e = this.e
    this.el = h('div', { class: 'extra', hidden: true }, h('div', { class: 'left' }, e.arms, e.form, e.law, e.task), e.style, e.clock) // prettier-ignore
  }
  private set(k: string, v: unknown, f: () => void) {
    if (this.was[k] === v) return
    this.was[k] = v
    f()
  }
  clear() {
    this.was = {}
  }
  hide() {
    if (!this.el.hidden) this.el.hidden = true
  }
  update(G: GameState, C: Content, s: Show, by: Beside, device: string) {
    const R = G.run!
    const a = R.af!
    const k = G.af!
    const e = this.e
    this.el.hidden = false
    const q = a.s
    const left = (at: number) => Math.max(0, Math.ceil((at - R.act) / 12) / 10)

    // Second weapon and technique
    const tech = k.tech && k.p.seals.includes(k.tech as never) ? BOSS[k.tech]!.technique : ''
    const rest = tech ? left(a.tech.at) : 0
    const slow = !!q.reserve && R.act < q.swapAt
    this.set('arms', `${q.reserve}|${slow}|${tech}|${rest > 0 ? Math.ceil(rest) : R.soul >= 35}|${device}`, () => {
      e.arms.replaceChildren(
        ...(q.reserve
          ? [h('span', { class: slow ? 'dim' : '' }, this.glyph('swap'), ` ${C.weapons[q.reserve as 'scythe'].name}`)]
          : []),
        ...(tech
          ? [h('span', { class: rest > 0 || R.soul < 35 ? 'dim' : 'soul' }, `${tech}${rest > 0 ? ` ${Math.ceil(rest)}` : ''}`)]
          : []),
      ) // prettier-ignore
    })

    // Form
    const id = q.active || k.form
    const on = !!q.active
    const has = !!id && FORMS.includes(id as never) && (on || k.p.forms.includes(id as never))
    const wait = !on && R.act < q.readyAt
    const part = on ? (q.until - R.act) / 720 : q.charge / 100
    const pct = has ? Math.round(Math.max(0, Math.min(1, part)) * 100) : -1
    this.set('form', `${id}${on}${has}${wait}${pct >= 100}${device}`, () => {
      e.form.hidden = !has
      if (!has) return
      const name = D.forms.find((f) => f.id === id)!.name
      const ready = !on && !wait && pct >= 100
      e.form.className = `form ${on ? 'on' : ready ? 'ready' : ''}`
      e.form.children[0]!.replaceChildren(...(ready ? [this.glyph('transform'), ' '] : []), name)
    })
    this.set('formBar', pct, () => ((e.form.querySelector('i') as HTMLElement).style.width = `${Math.max(0, pct)}%`))
    const count = on ? `${Math.ceil((q.until - R.act) / 120)} s` : wait ? `rests ${Math.ceil((q.readyAt - R.act) / 120)} s` : `${Math.floor(q.charge)}%` // prettier-ignore
    this.set('formN', count, () => (e.form.lastElementChild!.textContent = tr(count)))

    // Floor law
    const f = a.fx && a.fx.ord === R.ord && WORLD[a.fx.id] ? a.fx : null
    const w = f ? WORLD[f.id]! : null
    const turns = f && w!.rule === 'fold' ? ` · Pass ${Math.min(3, f.q.wraps + 1)} of 3` : f && w!.rule === 'paint' ? ` · Pigments ${[0, 1, 2].filter((i) => f.q.bits & (1 << i)).length} of 3` : '' // prettier-ignore
    const held = f && f.q.freeze > f.q.time ? Math.ceil((f.q.freeze - f.q.time) / 120) : 0
    this.set('law', f ? `${f.id}${f.q.energy > 0}${held}${turns}${device}` : '', () => {
      e.law.hidden = !f
      if (!f) return
      e.law.replaceChildren(
        h('span', { class: f.q.energy > 0 || held ? 'soul' : 'dim' }, this.glyph('ability'), ` ${w!.power}`, held ? ` ${held} s` : f.q.energy > 0 ? '' : ' · used', turns),
      ) // prettier-ignore
    })

    // Event of this circle, or the one that waits below
    const ev = a.ev && a.ev.state !== 'forfeit' && a.ev.state !== 'skip' ? a.ev : null
    const soon = !ev && by.forecast
    this.set('task', ev ? `${ev.id}${ev.state}${ev.n}` : soon ? `f${soon.name}` : '', () => {
      e.task.hidden = !ev && !soon
      if (ev) {
        const d = EVENT[ev.id]!
        const done = ev.state === 'done'
        const line = done ? 'Done' : `${TASK[ev.id] ?? d.goal}${ev.need > 1 ? ` ${ev.n}/${ev.need}` : ''}`
        e.task.replaceChildren(h('b', { class: 'brass' }, d.name), h('span', null, line))
        if (done || ev.n > 0) this.say(`${d.name}. ${line}`)
      } else if (soon) e.task.replaceChildren(h('b', { class: 'brass' }, `Ahead: ${soon.name}`), h('span', null, soon.warning)) // prettier-ignore
    })

    // Style
    const live = R.act - q.last < 360 && q.style > 0
    const mark = grade(q.style)
    const steps = [0, 120, 300, 550, 900, 1400, 2200, 2200]
    const i = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].indexOf(mark)
    const span = steps[i + 1]! - steps[i]!
    const fill = span ? Math.round((100 * (q.style - steps[i]!)) / span) : 100
    this.set('styleOn', live, () => (e.style.style.opacity = live ? '1' : '0'))
    if (live) {
      this.set('grade', mark, () => {
        e.style.firstElementChild!.textContent = mark
        e.style.dataset.g = mark
      })
      this.set('styleBar', fill, () => ((e.style.querySelector('.meter i') as HTMLElement).style.width = `${fill}%`))
      this.set('trick', q.trick.join(), () => (e.style.lastElementChild!.textContent = q.trick.map((t) => tr(moveName(C, t))).join(' · '))) // prettier-ignore
    }

    // Challenge clock
    const ch = a.ch
    if (!ch) {
      this.set('mode', '', () => (e.clock.hidden = true))
      return
    }
    const ticks = R.act - ch.start
    const name = ch.practice ? 'Practice' : MODE[ch.mode]!.title
    const style = ch.mode === 'style'
    const main = style ? clockText(Math.max(0, ARENA_TICKS - ch.clock) / 0.12) : s.timer || ['ascent', 'rush', 'daily'].includes(ch.mode) ? clockText(ticks / 0.12) : '' // prettier-ignore
    const more = style
      ? `Arena ${ch.arena + 1} of 3 · ${q.style} of ${STYLE_GOAL}`
      : ch.mode === 'rush' || ch.mode === 'daily'
        ? `${ch.split.length} ${ch.split.length === 1 ? 'guardian' : 'guardians'}${ch.split.length ? ` · last at ${clockText(ch.split.at(-1)! / 0.12)}` : ''}`
        : ch.mode === 'infinite'
          ? `Loop ${ch.arena + 1}`
          : ''
    const wall = s.timer && by.wall ? `with pauses ${clockText(by.wall.ms)}${by.wall.marks ? ` · resumed ${by.wall.marks}×` : ''}` : '' // prettier-ignore
    const g = s.ghost && by.ghost?.run ? by.ghost.run : null
    const ahead = g ? Math.round(R.deep0 - R.low - (g.deep0 - g.low)) : 0
    const race = g ? (Math.abs(ahead) < 1 ? 'Level with the ghost' : `${Math.abs(ahead)} m ${(ahead > 0) === (ch.mode !== 'ascent') ? 'ahead' : 'behind'}`) : '' // prettier-ignore
    this.set('mode', `${name}${more}${wall}${race}${!!main}${ch.official}`, () => {
      e.clock.hidden = false
      e.clock.replaceChildren(
        h('span', { class: 'brass' }, `${name}${ch.official ? ' · official' : ''}`),
        ...(main ? [h('b')] : []),
        ...[more, wall, race].filter(Boolean).map((t) => h('small', null, t)),
      )
      this.was.main = null
    })
    if (main) this.set('main', main, () => (e.clock.querySelector('b')!.textContent = main))
  }
}
