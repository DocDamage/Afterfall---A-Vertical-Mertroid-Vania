import type { Card } from '../abyss/road/pupil.ts'
import { D, grade, techniques } from '../afterfall/kit/rules.ts'
import { placeOf } from '../afterfall/looks.ts'
import { ARENA_TICKS, STYLE_GOAL } from '../afterfall/modes.ts'
import { BOSS, BRANCH, FORMS, MODE, WORLD } from '../afterfall/state.ts'
import type { Content } from '../content/load.ts'
import type { Action } from '../input/frame.ts'
import type { GameState } from '../sim/types.ts'
import { bosses, travel } from '../unbound/kit/content.mjs'
import { costOf } from '../unbound/travel.ts'
import { maxStrength, powerCost } from '../unbound/state.ts'
import { isMode } from '../unbound/list.ts'
import { h } from './dom.ts'
import { tr } from './locale.ts'

export interface Show { timer: boolean; ghost: boolean } // prettier-ignore
export interface Beside { wall: { ms: number; marks: number } | null; forecast: { name: string; warning: string } | null; ghost: GameState | null; card?: Card | null; guide?: { name: string; steps: readonly string[]; at: number; done: number } | null } // prettier-ignore
const NAMES: Record<string, string> = Object.fromEntries(techniques.map((t) => [t.key, t.name]))
/** Actions that count for Style without being an attack of their own. */
const MOVES: Record<string, string> = { counter: 'Counter', pogo: 'Plunge', skill: 'Skill', super: 'Super', parry: 'Parry', bounce: 'Bounce', kill: 'Finish' } // prettier-ignore
const EVENT = Object.fromEntries(D.events.map((e) => [e.id, e]))
/** Minutes, seconds and tenths of simulated or real time. */
export const clockText = (ms: number) => {
  const t = Math.floor(ms / 100)
  const m = Math.floor(t / 600)
  return `${m}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`
}
/** How each kind of attack is asked for. */
const HOW: Record<string, string> = {
  open: '{strike}', return: '{strike}', finish: '{strike}', air: '{strike} in the air', turn: '{strike}', drop: '{strike}', launch: 'Up + {strike}', rush: '{dash}, then {strike}',
  end: 'Down + {strike}', charge: 'Hold {strike}, then let go', wall: 'Jump off a wall, then {strike}', sweep: 'Slide, then {strike}', counter: 'Parry, then {strike}',
  hook: '{hook}, then {strike}', pogo: 'Down + {strike} in the air', skill: 'Hold {hook} + {strike}', super: '{super}',
} // prettier-ignore
export const moveName = (C: Content, key: string) => NAMES[key] ?? MOVES[key] ?? C.moves[key]?.label ?? key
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
    free: h('div', { class: 'free', hidden: true }, h('div', { class: 'go' }, h('span', { class: 'lab' }), h('span', { class: 'bar' }, h('i'), h('b'))), h('div', { class: 'cast' }), h('div', { class: 'run' })),
    form: h('div', { class: 'form' }, h('span', { class: 'lab' }), h('span', { class: 'bar' }, h('i')), h('small', { class: 'num' })),
    task: h('div', { class: 'task' }),
    law: h('div', { class: 'law' }),
    style: h('div', { class: 'style' }, h('b'), h('span', { class: 'meter' }, h('i')), h('small')),
    clock: h('div', { class: 'timer num' }),
    trick: h('div', { class: 'trick' }),
    lesson: h('div', { class: 'lesson', hidden: true }),
  } // prettier-ignore
  relabel() {
    this.was = {}
  }
  constructor(glyph: (a: Action) => HTMLElement, say: (t: string) => void) {
    this.glyph = glyph
    this.say = say
    const e = this.e
    this.el = h('div', { class: 'extra', hidden: true }, h('div', { class: 'left' }, e.arms, e.free, e.form, e.law, e.task), e.style, e.trick, e.clock, e.lesson) // prettier-ignore
  }
  /** The practice route that is being learned: its steps, the next one, and how to ask for it. */
  private route(C: Content, g: NonNullable<Beside['guide']>): Node[] {
    const next = g.steps[g.at]
    const from = g.steps[g.at - 1]?.split('.')[0]
    const [w, id = ''] = next?.split('.') ?? []
    const how = `${from && w !== from ? '{swap}, then ' : ''}${w === 'whip' && C.feel?.impact && id === 'charge' ? 'Hold {heavy}, then let go' : HOW[id] ?? ''}`
    return [
      h('b', { class: 'brass' }, g.name),
      h('span', null, ...g.steps.flatMap((k, i) => [i ? ' → ' : '', h('span', { class: i < g.at ? 'soul' : i === g.at ? '' : 'dim' }, moveName(C, k))])),
      h('span', null, ...(next ? how.split(/(\{\w+\})/).map((p) => (p.startsWith('{') ? this.glyph(p.slice(1, -1) as Action) : p)) : ['Done']), g.done ? ` · ${g.done}×` : ''),
    ]
  } // prettier-ignore
  private set(k: string, v: unknown, f: () => void) {
    if (this.was[k] === v) return
    this.was[k] = v
    f()
  }
  clear() {
    this.was = {}
    this.e.trick.textContent = ''
  }
  /** Traversal technique with its strength, guardian power, and what the present string is worth. */
  private free(G: GameState, device: string) {
    const R = G.run!
    const a = R.af!.ub
    const k = G.af!.ub
    const e = this.e.free
    this.set('free', !!a && !!k, () => (e.hidden = !a || !k))
    if (!a || !k) return
    const all = !!R.af!.ch?.practice
    const has = all || k.moves.includes(k.move)
    this.set('freeGo', `${has ? k.move : -1}${a.cd > 0}${device}`, () => {
      ;(e.children[0] as HTMLElement).hidden = !has
      if (has) e.querySelector('.lab')!.replaceChildren(this.glyph('travel'), ` ${travel[k.move]}`)
    })
    const top = maxStrength(k)
    this.set('freeBar', `${Math.round((a.st / top) * 100)}|${costOf(a, k.move)}`, () => {
      const [i, b] = e.querySelectorAll<HTMLElement>('.go .bar > *')
      i!.style.width = `${(100 * a.st) / top}%`
      b!.style.insetInlineStart = `${(100 * costOf(a, k.move)) / top}%`
      e.children[0]!.classList.toggle('low', a.st < costOf(a, k.move))
    })
    const power = k.cast >= 0 && (all || k.power.includes(k.cast)) ? k.cast : -1
    const poor = R.soul < powerCost(k)
    this.set('freeCast', `${power}${poor}${device}`, () => {
      const c = e.children[1] as HTMLElement
      c.hidden = power < 0
      c.classList.toggle('dim', poor)
      if (power >= 0) c.replaceChildren(this.glyph('power'), ` ${bosses[power]!.spell}`)
    })
    const n = a.link > 0 ? a.n : 0
    const boost = Math.ceil(a.boost / 120)
    this.set('freeRun', `${n}|${boost}`, () => {
      const c = e.children[2] as HTMLElement
      c.hidden = n < 3 && !boost
      c.textContent = [n >= 3 ? `String ${n}` : '', boost ? `Overdrive ${boost}` : ''].filter(Boolean).join(' · ')
    })
  } // prettier-ignore
  private trickAt = 0
  trick(text: string) {
    const e = this.e.trick
    e.textContent = tr(text)
    e.classList.remove('gone')
    this.trickAt = performance.now() + 1100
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
    if (this.trickAt && performance.now() > this.trickAt) {
      this.trickAt = 0
      e.trick.classList.add('gone')
    }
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

    this.free(G, device)

    // Form
    const id = q.active || k.form
    const on = !!q.active
    const has =
      !!id &&
      (FORMS.includes(id as never) || id === 'unbound') &&
      (on || k.p.forms.includes(id as never) || id === 'unbound')
    const wait = !on && R.act < q.readyAt
    const part = on ? (q.until - R.act) / 720 : q.charge / 100
    const pct = has ? Math.round(Math.max(0, Math.min(1, part)) * 100) : -1
    this.set('form', `${id}${on}${has}${wait}${pct >= 100}${device}`, () => {
      e.form.hidden = !has
      if (!has) return
      const name = D.forms.find((f) => f.id === id)?.name ?? 'Unbound'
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
    const lead = by.guide
    this.set(
      'task',
      lead
        ? `g${lead.name}${lead.at}${lead.done}${device}`
        : ev
          ? `${ev.id}${ev.state}${ev.n}`
          : soon
            ? `f${soon.name}`
            : '',
      () => {
        e.task.hidden = !ev && !soon && !lead
        if (lead) return e.task.replaceChildren(...this.route(C, lead))
        if (ev) {
        const d = EVENT[ev.id]!
        const done = ev.state === 'done'
        const line = done ? 'Done' : `${d.goal}${ev.need > 1 ? ` ${ev.n}/${ev.need}` : ''}`
        e.task.replaceChildren(h('b', { class: 'brass' }, d.name), h('span', null, line))
        if (done || ev.n > 0) this.say(`${d.name}. ${line}`)
      } else if (soon) e.task.replaceChildren(h('b', { class: 'brass' }, `Ahead: ${soon.name}`), h('span', null, soon.warning)) // prettier-ignore
      },
    )

    // The school says what to try, with the controls that are in the hands of the player.
    const c = by.card
    this.set('lesson', c ? `${c.hall}${c.title}${c.text}${c.n}${c.done}${device}` : '', () => {
      e.lesson.hidden = !c
      if (!c) return
      e.lesson.replaceChildren(
        h('div', { class: 'top' }, h('b', { class: 'brass' }, tr(c.title)), h('small', { class: 'num' }, `${tr(c.name)} · ${c.done} of ${c.all}`)),
        h('p', null, ...c.text.split(/(\{\w+\})/).map((p) => (p.startsWith('{') ? this.glyph(p.slice(1, -1) as Action) : tr(p))), c.of ? h('span', { class: 'num soul' }, `  ${c.n} of ${c.of}`) : null),
        h('span', { class: 'bar' }, h('i', { style: { width: `${(100 * c.done) / Math.max(1, c.all)}%` } })),
      )
      this.say(`${c.title}. ${c.text.replace(/[{}]/g, '')}`)
    }) // prettier-ignore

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
    const name = ch.practice ? 'Practice' : isMode(ch.mode) ? MODE[ch.mode]!.name : MODE[ch.mode]!.title
    const style = ch.mode === 'style'
    const main = style ? clockText(Math.max(0, ARENA_TICKS - ch.clock) / 0.12) : s.timer || ['ascent', 'rush', 'daily'].includes(ch.mode) ? clockText(ticks / 0.12) : '' // prettier-ignore
    const more = style
      ? `Arena ${ch.arena + 1} of 3 · ${q.style} of ${STYLE_GOAL}`
      : ch.mode === 'rush' || ch.mode === 'daily'
        ? ch.split.length
          ? `${ch.split.length} ${ch.split.length === 1 ? 'guardian' : 'guardians'} · last at ${clockText(ch.split.at(-1)! / 0.12)}`
          : ''
        : ch.mode === 'infinite'
          ? `Loop ${ch.arena + 1}`
          : ch.mode === 'letters' || ch.mode === 'eclipse'
            ? `${Math.min(88, ch.start + R.ord + 1)} of 88`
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
