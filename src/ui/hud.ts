import type { Content } from '../content/load.ts'
import story from '../content/story.json' with { type: 'json' }
import type { Action } from '../input/frame.ts'
import type { SparkName } from './sparks.ts'
import { context, geoFor } from '../sim/kit.ts'
import { BIT, idle } from '../input/frame.ts'
import { peek } from '../afterfall/hooks.ts'
import { BOSS, SIDE } from '../afterfall/state.ts'
import { FACILITY, PROMPT } from '../afterfall/words.ts'
import { choose } from '../living/hooks.ts'
import { spaceId } from '../living/rooms.ts'
import { PROMPT as QUIET, USE } from '../living/words.ts'
import { choose as all } from '../unbound/hooks.ts'
import { PROMPT as PLACES } from '../unbound/words.ts'
import { prompt } from '../sim/rooms.ts'
import { depthOf } from '../sim/shade.ts'
import { ASKS, region } from '../abyss/words.ts'
import { mine } from '../abyss/hooks.ts'
import type { GameState } from '../sim/types.ts'
import { floorOf, REAPER_ORD } from '../world/route.ts'
import { h, picture } from './dom.ts'
import { Extra, placeName, type Beside, type Show } from './extra.ts'
import { tr } from './locale.ts'
import { ASK, METRES, NUM } from './text.ts'
import { NAMES } from '../living/hub.ts'

type Story = Record<string, { arrival: string; memory: string; transition: string; phases: string[] }>
export const STORY = story as Story

/** Heads-up display. Elements change only when their value does. */
export class Hud {
  readonly root: HTMLElement
  private live: HTMLElement
  private el = {
    face: h('div', { class: 'face' }),
    hp: h('div', { class: 'hp' }),
    hpN: h('div', { class: 'hpnum num', 'aria-hidden': 'true' }),
    soul: h('div', { class: 'soulbar' }, h('i')),
    soulN: h('div', { class: 'soulnum num' }),
    dash: h('span', { class: 'arc dash' }, h('i', null, '»')),
    hook: h('span', { class: 'arc hook' }, h('i', null, '⌁')),
    grav: h('span', { class: 'grav' }),
    sup: h('span', { class: 'sup soul' }),
    place: h('b'),
    deep: h('div', { class: 'deep num' }),
    pouch: h('span', { class: 'num' }),
    bank: h('span', { class: 'num' }),
    bounty: h('div', { class: 'num brass', hidden: true }),
    reso: h('span', { class: 'num brass' }),
    sweep: h('span', { class: 'sweep' }),
    boss: h('div', { class: 'bossbar', hidden: true }),
    arrive: h('div', { class: 'arrive', hidden: true }),
    line: h('div', { class: 'line' }),
    caption: h('div', { class: 'caption' }),
    toasts: h('div', { class: 'toasts' }),
    badge: h('div', { class: 'badge', hidden: true }),
    diag: h('div', { class: 'diag', hidden: true }),
  }
  private was: Record<string, unknown> = {}
  private more: Extra
  /** Words that are written once. */
  private labels: [HTMLElement, string][] = []
  private device = 'key'
  private arriveLeft = 0
  private caps: { text: string; until: number; el: HTMLElement }[] = []
  private shard = { n: 0, at: 0, el: null as HTMLElement | null, until: 0 }
  private notes: { el: HTMLElement; until: number }[] = []
  /** Set by the app to a binding-aware glyph renderer. */
  glyph: (a: Action) => HTMLElement = () => h('span')
  hint = ''
  /** Messages that must stay readable over menus and the title. */
  readonly notices = h('div', { id: 'notices' })
  /** Controls of the last second in practice. */
  private readonly strip = h('div', { class: 'reel strip', hidden: true }, h('div', { class: 'keys' }), h('small'))
  constructor(root: HTMLElement, live: HTMLElement) {
    this.root = root
    this.live = live
    const e = this.el
    const sheets = {
      vellum: picture('ui/hud/vellum.webp'), clasp: picture('ui/hud/bell.webp'), socket: picture('ui/hud/socket.webp'),
      fluid: picture('ui/hud/soul.webp'), dash: picture('ui/hud/dash.webp'), hook: picture('ui/hud/hook.webp'),
    } // prettier-ignore
    for (const [k, url] of Object.entries(sheets)) root.style.setProperty(`--${k}`, `url("${url}")`)
    const name = (text: string) => {
      const el = h('span', { class: 'quiet' }, text)
      this.labels.push([el, text])
      return el
    }
    root.append(
      h('div', { class: 'corner' }, h('div', { class: 'skin' }), e.hp, e.face, e.soul, e.soulN, e.hpN,
        h('div', { class: 'tools' }, e.dash, e.hook, e.grav, e.sup)),
      h('div', { class: 'where' }, e.place, e.deep,
        h('div', { class: 'purse' }, h('i', { class: 'sig shard' }), name('Carried'), e.pouch),
        h('div', { class: 'purse bank' }, h('i', { class: 'sig bell' }), name('Secured'), e.bank),
        h('div', { class: 'reso' }, e.sweep, name('Resonance'), e.reso), e.bounty),
      e.boss, e.arrive, e.line, e.caption, e.diag,
    ) // prettier-ignore
    this.more = new Extra(
      (a) => this.glyph(a),
      (t) => this.announce(t),
    )
    root.append(this.more.el, this.strip)
    this.notices.append(e.toasts, e.badge)
  }
  private set(k: string, v: unknown, f: () => void) {
    if (this.was[k] === v) return
    this.was[k] = v
    f()
  }
  /** Held controls as signs with their length in ticks, newest last. */
  keys(el: HTMLElement, runs: [number, number][]) {
    const text = runs.map((r) => r.join('.')).join()
    if (el.dataset.of === text) return
    el.dataset.of = text
    el.replaceChildren(
      ...runs.slice(-14).map(([m, n]) =>
        h('span', { class: m ? '' : 'dim' }, ...(m ? (Object.keys(BIT) as Action[]).filter((a) => m & BIT[a]).map((a) => this.glyph(a)) : ['·']), h('small', null, String(n))),
      ),
    ) // prettier-ignore
  }
  reel(runs: [number, number][], window: string) {
    this.strip.hidden = !runs.length
    if (!runs.length) return
    this.keys(this.strip.firstElementChild as HTMLElement, runs)
    this.strip.lastElementChild!.textContent = window || '–'
  }
  /** Writes every word again after the language has changed. */
  relabel() {
    for (const [el, text] of this.labels) el.textContent = tr(text)
    this.was = {}
    this.more.relabel()
  }
  announce(text: string) {
    this.live.textContent = ''
    // A fresh node makes repeated text audible again.
    this.live.append(h('p', null, text))
  }
  badge(text: string) {
    this.set('badge', text, () => {
      this.el.badge.textContent = tr(text)
      this.el.badge.hidden = !text
    })
  }
  toast(text: string, ms = 2000) {
    const el = h('div', { class: 'toast' }, text)
    this.el.toasts.append(el)
    this.notes.push({ el, until: performance.now() + ms })
    while (this.notes.length > 5) this.notes.shift()!.el.remove()
    this.announce(text)
  }
  /** Takes the present notes away, because the page that opens now says the same. */
  hush() {
    for (const n of this.notes.splice(0)) n.el.remove()
  }
  shards(n: number) {
    const now = performance.now()
    const s = this.shard
    if (!s.el || now - s.at > 250) {
      s.el?.remove()
      s.n = 0
      s.el = h('div', { class: 'toast brass num' })
      this.el.toasts.prepend(s.el)
    }
    s.n += n
    s.at = now
    s.until = now + 2000
    s.el.textContent = tr(`+${NUM(s.n)} shards`)
  }
  caption(text: string, x: number) {
    const t = `${x < -3 ? '◂ ' : ''}${text}${x > 3 ? ' ▸' : ''}`
    const now = performance.now()
    const same = this.caps.find((c) => c.text === t)
    if (same) {
      same.until = now + 1600
      return
    }
    const el = h('span', null, t)
    this.el.caption.append(el)
    this.caps.push({ text: t, until: now + 1600, el })
    while (this.caps.length > 2) this.caps.shift()!.el.remove()
  }
  arrive(name: string, title: string, line: string) {
    this.el.arrive.replaceChildren(
      h('h2', null, name),
      h('p', { class: 'brass' }, title),
      line ? h('p', null, line) : '',
    )
    this.el.arrive.style.opacity = '1'
    this.arriveLeft = 3
    this.announce(`${name}. ${title}. ${line}`)
  }
  clear() {
    this.arriveLeft = 0
    this.caps.splice(0).forEach((c) => c.el.remove())
    this.notes.splice(0).forEach((c) => c.el.remove())
    this.shard.el?.remove()
    this.shard.el = null
    this.hint = ''
    this.was = { badge: this.was.badge }
    this.more.clear()
  }
  /** Name of a rare movement, beside the combo. */
  trick(text: string) {
    this.more.trick(text)
  }
  /** Expansion display. Without a state it disappears. */
  extra(G: null): void
  extra(G: GameState, C: Content, s: Show, by: Beside): void
  extra(G: GameState | null, C?: Content, s?: Show, by?: Beside) {
    if (!G?.run?.af || !C || !s || !by) this.more.hide()
    else this.more.update(G, C, s, by, this.device)
  }
  /** Text with {action} markers replaced by the current device's glyphs. */
  rich(text: string): (Node | string)[] {
    return text.split(/(\{\w+\})/).map((p) => (p.startsWith('{') ? this.glyph(p.slice(1, -1) as Action) : tr(p)))
  }

  /** Retires old messages, also while a menu or the title is open. */
  age(now: number) {
    this.caps = this.caps.filter((c) => c.until > now || (c.el.remove(), false))
    this.notes = this.notes.filter((c) => c.until > now || (c.el.remove(), false))
    if (this.shard.el && this.shard.until < now) {
      this.shard.el.remove()
      this.shard.el = null
    }
  }
  /** Runs once per displayed frame of play. */
  /** Small lights at a part of the display. */
  spark: (name: SparkName, at: Element | undefined, size: number) => void = () => {}
  /** What the display last showed, so that a loss or a gain can be told from a new descent. */
  private last = { run: '', hp: 0, soul: 0, pouch: 0 }
  update(G: GameState, C: Content, dt: number, device: string) {
    const R = G.run
    if (!R) return
    this.device = device
    const e = this.el
    const S = context(C, G, idle())
    const { P, st } = S
    const guard = R.aegis
    this.set('hp', `${R.hp}/${st.maxHp}/${guard}/${P.suture}`, () => {
      e.hp.replaceChildren(
        ...Array.from({ length: Math.max(st.maxHp, R.hp) }, (_, i) =>
          h('span', {
            class: `pip ${i < R.hp ? 'on' : ''} ${i >= Math.max(0, R.hp - guard) && i < R.hp ? 'guard' : ''}`,
            '--i': i,
          }),
        ),
      )
      e.hpN.textContent = `${R.hp}/${st.maxHp}`
      e.hp.setAttribute('aria-label', `Health ${R.hp} of ${st.maxHp}`)
      // Six hearts are painted on the sheet. Any other number is drawn as signs.
      const all = Math.max(st.maxHp, R.hp)
      e.hp.classList.toggle('six', all === 6)
      e.hp.classList.toggle('crowd', all > 22)
      for (const el of [e.hp, e.face]) el.classList.toggle('last', R.hp === 1 && st.maxHp > 1)
      const old = this.last.run === R.id ? this.last.hp : R.hp
      if (R.hp < old) this.spark('wound', e.hp.children[R.hp], 3)
      else if (R.hp > old) this.spark('heal', e.hp.children[R.hp - 1], 2.6)
    })
    const soul = Math.floor(R.soul)
    this.set('soul', soul, () => {
      ;(e.soul.firstElementChild as HTMLElement).style.width = `${soul}%`
      e.soulN.textContent = String(soul)
      e.face.classList.toggle('full', soul >= 100)
      if (soul >= 100 && this.last.run === R.id && this.last.soul < 100) this.spark('full', e.face, 2.6)
    })
    this.set('sup', `${soul >= 100}${device}`, () => {
      if (soul >= 100) e.sup.replaceChildren(this.glyph('super'), ` ${C.weapons[R.weapon].super}`)
      else e.sup.replaceChildren()
    })
    const arc = (k: 'dash' | 'hook', left: number, total: number) => {
      const p = Math.round(100 * (1 - Math.min(1, left / Math.max(1, total))))
      this.set(k, p, () => {
        e[k].style.setProperty('--p', String(p))
        e[k].classList.toggle('ready', p === 100)
      })
    }
    arc('dash', P.dashCd, st.dashCd)
    arc('hook', P.hookCd, C.catalog.controller.grappleCooldown)
    const world = C.worlds[S.geo.room.world]!
    this.set('grav', `${P.g}${world.gravity}`, () => {
      const odd = P.g < 0 || Math.abs(Math.abs(world.gravity) - 1) > 0.01
      e.grav.textContent = odd ? `${P.g < 0 ? '▲' : '▼'} Gravity ×${Math.abs(world.gravity).toFixed(2)}` : ''
    })
    const f = R.mode === 'quantum' ? floorOf(R.ord) : -1
    const own = placeName(C, G)
    const where = own || (R.ord === REAPER_ORD ? world.title : world.name)
    const side = R.ord >= SIDE
    this.set('place', `${where}${f}${R.ord}`, () => {
      e.place.textContent = tr(where)
    })
    const deep = depthOf(R)
    const loop = 1 + Math.floor(R.ord / 6)
    const part = R.af?.ab ? region(S) : ''
    const extra =
      part ||
      (R.mode !== 'quantum' || R.ord === REAPER_ORD || side
        ? ''
        : f < 0
          ? `Loop +${loop} · Rest`
          : `Loop +${loop} · Floor ${(f % 5) + 1}/5`)
    this.set('deep', `${side}${Math.round(deep)}${extra}`, () => {
      e.deep.replaceChildren(
        side ? '' : METRES(deep),
        ...(extra ? [h('br'), h('span', { class: 'region' }, extra)] : []),
      )
    })
    const campaign = !!R.af?.ab?.sin?.road?.spine
    this.set('campaign', String(campaign), () => {
      for (const item of [e.pouch, e.bank, e.reso]) item.parentElement!.style.display = campaign ? 'none' : ''
    })
    this.set('pouch', R.pouch, () => {
      e.pouch.textContent = NUM(R.pouch)
      if (this.last.run === R.id && R.pouch >= this.last.pouch + 5) this.spark('purse', e.pouch, 2)
    })
    this.last = { run: R.id, hp: R.hp, soul, pouch: R.pouch }
    this.set('bank', G.profile.secured, () => (e.bank.textContent = NUM(G.profile.secured)))
    this.set('reso', R.reso.toFixed(2), () => (e.reso.textContent = `×${R.reso.toFixed(2)}`))
    const n = R.af?.ab?.sin?.road?.bounty
    this.set('bounty', String(n), () => {
      e.bounty.hidden = !n
      if (n) {
        const bonus = 4 * Math.min(6, Math.floor(n / 5))
        e.bounty.textContent = (bonus ? 'ATK +' + bonus + '%  ·  ' : '') + (n % 5) + '/5 kills'
      }
    })
    const sweep = R.reso > st.resoMin + 0.001 ? Math.round((100 * R.grace) / 540) : 0
    this.set('sweep', sweep, () => e.sweep.style.setProperty('--p', String(sweep)))
    this.boss(G, C, S)
    if (this.arriveLeft > 0) {
      this.arriveLeft -= dt
      if (
        R.p.atk ||
        (R.boss && R.boss.mode !== 'intro') ||
        R.foes.some((f) => f.ord === R.ord && (f.mode === 'tell' || f.mode === 'act'))
      )
        this.arriveLeft = Math.min(this.arriveLeft, 0.2)
    }
    e.arrive.hidden = this.arriveLeft <= -0.6
    if (this.arriveLeft <= 0) {
      this.arriveLeft = Math.max(-1, this.arriveLeft - dt)
      e.arrive.style.opacity = '0'
    }
    const q =
      P.sup !== null && !R.over && !R.ask
        ? R.af
          ? R.af.ub
            ? ((R.af.ab ? mine(S) : null) ??
              all(
                S,
                choose(
                  S,
                  peek(S, () => prompt(S)),
                ),
              ))
            : choose(
                S,
                peek(S, () => prompt(S)),
              )
          : prompt(S)
        : null
    const near = !q
      ? ''
      : q.kind.startsWith('ub.')
        ? this.placeText(S, q.kind, String(q.p ?? ''))
        : q.kind.startsWith('ab.')
          ? q.kind === 'ab.road.cross' || q.kind === 'ab.road.duel'
            ? String(q.p)
            : (ASKS[q.kind] ?? '')
          : q.kind.startsWith('living.')
            ? this.quietText(q.kind, String(q.p ?? ''), S.geo.room.id)
            : this.promptText(G, C, q.kind, q.i)
    this.set('line', near ? `p${near}${device}` : `h${this.hint}${device}`, () => {
      if (near) e.line.replaceChildren(h('span', null, this.glyph('interact'), h('span', { class: 'say' }, ` ${near}`)))
      else if (this.hint) e.line.replaceChildren(h('span', null, ...this.rich(this.hint)))
      else e.line.replaceChildren()
    })
  }
  /** Words for a place of the Unbound layer. A door that needs something else says so. */
  private placeText(S: ReturnType<typeof context>, kind: string, p: string): string {
    const k = S.G.af!.ub!
    if (kind === 'ub.wall') return k.walls.includes(Number(p)) ? 'Go down' : k.decoded.includes(Number(p)) ? 'A brass seal. Heavy blows break it' : 'A brass seal with old signs'
    if (kind === 'ub.goal' && k.routes.includes(Number(p))) return 'Take the marker again'
    return PLACES[kind] ?? ''
  } // prettier-ignore
  private quietText(kind: string, p: string, room: string): string {
    if (kind === 'living.use') return USE[spaceId(room)] ?? QUIET[kind]!
    if (kind === 'living.talk') return `Speak with ${NAMES[p] ?? ''}`
    return QUIET[`${kind}:${p}`] ?? QUIET[kind] ?? ''
  }
  private promptText(G: GameState, C: Content, kind: string, i: number): string {
    const R = G.run!
    if (kind.startsWith('af.')) return PROMPT[kind] ?? FACILITY[kind.slice(3)]?.use ?? ''
    if (kind === 'bell' && R.banked.includes(`${R.mode}:${R.ord}:${i}`)) return 'Open the tether map'
    if (kind === 'altar') {
      if (R.rooms[R.ord]!.prop[i]) return ''
      const a = geoFor(C, R, R.ord)!.props.find((p) => p.i === i)?.p
      return `${ASK.altar} of the ${String(a)}`
    }
    return ASK[kind] ?? ''
  }
  private boss(G: GameState, C: Content, S: ReturnType<typeof context>) {
    const b = G.run!.boss
    const e = this.el.boss
    this.set('boss', b ? b.id : '', () => {
      e.hidden = !b
      if (!b) return
      const d = C.bosses[b.id]!
      e.replaceChildren(
        h('div', { class: 'name' }, d.name),
        h('div', { class: 'phase' }),
        ...(G.run!.af?.ub ? [h('div', { class: 'parts' }, h('i'), h('i'), h('i'))] : []),
        h('div', { class: 'bar' }, h('i'), ...d.thresholds.map((t) => h('b', { style: { left: `${t * 100}%` } }))),
      )
      this.was.bossHp = this.was.bossPhase = this.was.bossParts = null
    })
    if (!b) return
    this.set('bossPhase', b.phase, () => {
      e.querySelector('.phase')!.textContent = tr((STORY[b.id]?.phases ?? BOSS[b.id.slice(7)]?.phases)?.[b.phase] ?? '')
    })
    this.set('bossHp', b.hp, () => {
      ;(e.querySelector('.bar i') as HTMLElement).style.width = `${(100 * Math.max(0, b.hp)) / b.max}%`
    })
    // Three small seals above the bar: high, middle and low part. A broken one is empty.
    const parts = G.run!.af?.ub?.parts
    if (parts)
      this.set('bossParts', parts.map((n) => (n <= 0 ? 0 : 1)).join(''), () =>
        e.querySelectorAll('.parts i').forEach((q, i) => q.classList.toggle('gone', parts[i]! <= 0)),
      )
    const high = S.P.y > S.R.cam + 3.2 && Math.abs(S.P.x) < 7
    const low = S.P.y < S.R.cam - 4
    if (high || low) this.set('bossLow', high, () => e.classList.toggle('low', high))
  }
  diag(text: string) {
    this.el.diag.hidden = !text
    this.set('diag', text, () => (this.el.diag.textContent = text))
  }
}
