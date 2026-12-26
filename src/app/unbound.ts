import type { AfCommand } from '../afterfall/commands.ts'
import { idle } from '../input/frame.ts'
import { applyCommand, type Result } from '../meta/commands.ts'
import { context } from '../sim/kit.ts'
import type { GameEvent } from '../sim/types.ts'
import { FORM_NAMES, pairOf } from '../unbound/arsenal.ts'
import type { UnboundCommand } from '../unbound/commands.ts'
import { bosses, travel } from '../unbound/kit/content.mjs'
import { stageAt } from '../unbound/modes.ts'
import { circleHere, spots, type Spot } from '../unbound/places.ts'
import { partOf, TRACKS } from '../unbound/rooms.ts'
import { SPECIES } from '../unbound/species.ts'
import { CHAPTER_NAMES, FAMILY, familyOf, speciesOf } from '../unbound/state.ts'
import { CLASSIC, SLOTS, techName } from '../unbound/tech.ts'
import type { Post, Vault } from '../unbound/types.ts'
import {
  found,
  GUEST_LINES,
  GUESTS,
  HEARD,
  LESSONS,
  RANK_NAME,
  speciesName,
  UNDER,
  weaponName,
  WHY,
} from '../unbound/words.ts'
import { UnboundScreens } from '../ui/unbound.ts'
import { dyePixels } from '../view/dye.ts'
import type { App } from './app.ts'
import type { Settings } from './settings.ts'

interface Rig { pages: string[]; frames: Record<string, { page: number; rect: [number, number, number, number] }> } // prettier-ignore
export type Order = Omit<UnboundCommand, 'type' | 'do'>
/** Shortest pause between two short answers of the same kind, in ticks. */
const AGAIN = 90

/** Everything the Unbound layer shows outside the picture itself. It reads events and never decides anything. */
export class UnboundApp {
  private readonly app: App
  private pages: UnboundScreens | null = null
  /** Something was found since the vault page was opened last. */
  dot = false
  private said = new Map<string, number>()
  /** Lessons that wait until the present one is gone. */
  private queue: string[] = []
  private until = 0
  constructor(app: App) {
    this.app = app
  }
  get ui(): UnboundScreens {
    return (this.pages ??= new UnboundScreens(this.app))
  }
  get vault(): Vault | null {
    return (this.app.unbound && this.app.G?.af?.ub) || null
  }
  /** The pages of this layer stand in for older ones while its rules are in force. */
  get live(): boolean {
    const { app } = this
    return !!this.vault && (app.G.run ? !!this.post : this.vault.on)
  }
  get post(): Post | null {
    return this.app.G?.run?.af?.ub ?? null
  }
  apply(_s: Settings) {}

  // Commands

  /** A choice that belongs to the player and not to one descent. */
  async set(order: Order): Promise<Result> {
    const { app } = this
    const C = app.unbound
    if (!C) return { ok: false, why: 'The Unbound update is not part of this game.' }
    const cmd = { type: 'af', do: 'unbound', ...order } as AfCommand
    const r = applyCommand(app.G.af?.ub ? app.G : app.main, cmd, C)
    if (!r.ok) {
      app.hud.toast(r.why)
      return r
    }
    app.noted(cmd)
    await app.commit()
    return r
  }
  /** One action inside the running descent. */
  send(order: Order, say = '') {
    return this.app.act({ type: 'af', do: 'unbound', ...order } as AfCommand, say)
  }

  /** The way home opens at every Sanctuary and at the Station. */
  canRest(): boolean {
    const { app } = this
    const R = app.G.run
    if (!this.post || !R || app.where === 'drill' || R.boss || !this.vault) return false
    const S = context(app.C, app.G, idle())
    const id = S.geo.room.id
    return id !== 'ub.home' && (S.geo.room.role === 'sanctuary' || id === 'station')
  }
  async goHome() {
    if ((await this.send({ act: 'home' })).ok) this.app.unpause()
  }

  // Arrival

  greets(id: string): boolean {
    const { app } = this
    if (!id.startsWith('ub.')) return false
    const k = this.vault
    if (id === 'ub.home') app.hud.arrive('Above the Post', 'Your own room', 'Nobody asks for a letter here.')
    else if (id === 'ub.arena') app.hud.arrive(app.where === 'forge' ? 'Weapon Challenge' : 'Survival', 'One floor', '')
    else if (id === 'ub.flight') app.hud.arrive('Traversal Trial', 'Five gates', 'The clock starts with your first step.')
    else if (id.startsWith('ub.l.')) {
      const n = Number(id.slice(5))
      const c = Math.floor(n / 8)
      app.hud.arrive(`Letter ${n + 1} of 88`, CHAPTER_NAMES[c] ?? '', '')
    } else {
      const at = partOf(id)
      if (!at) return false
      if (at.part === 'under') app.hud.arrive(UNDER[at.c]!, CHAPTER_NAMES[at.c]!, k?.solved.includes(at.c) ? '' : 'Three seals. One order.')
      else if (at.part === 'run') app.hud.arrive(TRACKS[at.c]!.name, 'Hidden route', `Reach the marker. Under ${TRACKS[at.c]!.par} seconds counts double.`)
      else app.hud.arrive('A den', CHAPTER_NAMES[at.c]!, 'Somebody lives here.')
    }
    return true
  } // prettier-ignore

  // Events

  react(events: readonly GameEvent[]) {
    if (!this.app.unbound) return
    for (const e of events) if (e.kind === 'af' && e.id.startsWith('ub.')) this.news(e)
  }
  /** Says a short answer once in a while, so that a held key never fills the screen. */
  private brief(key: string, text: string, x = 0) {
    const R = this.app.G.run
    if (!text || !R) return
    if (R.act - (this.said.get(key) ?? -9999) < AGAIN && R.act >= (this.said.get(key) ?? 0)) return
    this.said.set(key, R.act)
    this.app.hud.caption(text, x)
  }
  private news(e: GameEvent) {
    const { app } = this
    const { hud } = app
    const k = this.vault
    const R = app.G.run
    if (!k || !R) return
    const [what, arg = '', more = ''] = e.id.slice(3).split(':')
    const dx = e.x - R.p.x
    switch (what) {
      case 'new': {
        const f = found(arg!, Number(more))
        if (!f) break
        this.dot = true
        hud.toast(`${f.title}. ${f.line}.`.replace(/\.\.$/, '.'), 4200)
        if (arg === 'power' && k.power.length === 1) this.teach('power')
        break
      }
      case 'slot':
        this.landedOne(Number(arg), e.n)
        break
      case 'rank':
        hud.toast(`${weaponName(arg!)} reaches rank ${e.n}. ${SLOTS.filter((s) => s.rank === e.n).map((s) => techName(arg!, SLOTS.indexOf(s))).join(', ') || 'Its strings flow better'}.`, 3600)
        break
      case 'pair': {
        const [a, b] = arg!.split('-').map(Number)
        hud.trick(pairOf(FAMILY[a!]!, FAMILY[b!]!)?.name ?? '')
        break
      }
      case 'mastered':
        hud.toast(`${FORM_NAMES[Number(arg)]} is mastered`, 3600)
        break
      case 'choice':
        hud.trick(travel[Number(arg)] ?? '')
        break
      case 'move':
        if (app.where === 'drill') hud.trick(travel[Number(arg)] ?? '')
        break
      case 'power':
        hud.trick(bosses[Number(arg)]?.spell ?? '')
        break
      case 'judge':
        hud.trick(arg!)
        break
      case 'overdrive':
        hud.trick('Overdrive')
        break
      case 'travel.no':
        this.brief(`no.${arg}`, WHY[arg!] ?? '')
        break
      case 'travel.none':
        this.brief('none', WHY.none!)
        break
      case 'met': {
        const s = SPECIES[Number(arg)]
        if (s) hud.caption(s.rank ? `${speciesName(Number(arg))}. ${RANK_NAME[s.rank]}` : speciesName(Number(arg)), dx)
        this.dot = true
        break
      }
      case 'den':
      case 'legend':
      case 'hunter': {
        const i = what === 'den' ? Number(arg) : speciesOf(arg!)
        hud.arrive(speciesName(i), RANK_NAME[SPECIES[i]!.rank]!, '')
        this.teach(what === 'hunter' ? 'hunter' : 'den')
        break
      }
      case 'hunt':
        hud.toast(`${speciesName(Number(arg))} has picked up your trail`, 3400)
        this.teach('hunter')
        break
      case 'part': {
        const b = bosses[Number(arg)]
        hud.toast(`${b ? `The ${b.part}` : 'A part'} breaks ${['above', 'in the middle', 'below'][Number(more)] ?? ''}`.trim(), 2400)
        break
      }
      case 'guard':
        this.teach('parts')
        break
      case 'wall':
        hud.toast('The brass seal breaks. A stair leads down.', 3200)
        break
      case 'gate':
        hud.trick(`Gate ${e.n}`)
        break
      case 'route':
        if (e.n) hud.toast(`Marker taken after ${(e.n / 120).toFixed(1)} seconds`, 3200)
        break
      case 'wave':
        hud.arrive(`Wave ${arg}`, '', '')
        break
      case 'wave.over':
        hud.toast(`Wave ${arg} is over`, 1800)
        break
      case 'guest':
        app.world.paper(GUEST_LINES[e.n] ?? '', 4.5, GUESTS[Number(arg)] ?? '')
        break
      case 'harp':
        break
      case 'fox':
        hud.caption(e.n % 5 === 0 ? 'Kite rolls onto the back' : 'Kite closes both eyes', 0)
        break
      default:
        if (HEARD[what!]) this.brief(what!, HEARD[what!]!, dx)
    }
  } // prettier-ignore
  /** Name of a technique the first few times it lands. Later the hands know it. */
  private landedOne(slot: number, w: number) {
    const { app } = this
    const k = this.vault!
    const arms = app.G.run!.weapon
    if (!SLOTS[slot] || familyOf(arms) !== w) return
    const seen = Math.floor((k.used[arms] ?? 0) / 2 ** slot) % 2
    const m = app.C.moves[app.G.run!.p.atk?.key ?? '']
    const name = CLASSIC.some((c) => c.verb === m?.id) ? m!.label : techName(arms, slot)
    if (app.where === 'drill' || (app.settings.coach && !seen)) app.hud.trick(name)
  }

  // Lessons

  /** Shows a lesson once in the life of a save. */
  teach(id: string) {
    const k = this.vault
    if (!k || !this.app.settings.coach || k.shown.includes(id) || this.queue.includes(id) || this.app.where === 'drill')
      return
    this.queue.push(id)
  }
  tick(ev: readonly GameEvent[]) {
    const { app } = this
    const R = app.G.run
    if (!R || !this.post || !this.vault) return
    if (R.act % 30 === 0) this.watch()
    void ev
  }
  /** First moments in which a new control is worth a word. */
  private watch() {
    const { app } = this
    const k = this.vault!
    const R = app.G.run!
    const S = context(app.C, app.G, idle(R.tick))
    const near = (kind: string) => spots(S).some((q) => q.kind === kind && Math.hypot(q.x - R.p.x, q.fy + 0.8 - R.p.y) < 5)
    const foe = R.foes.some((f) => f.ord === R.ord && f.kind !== 'fly' && Math.hypot(f.x - R.p.x, f.y - R.p.y) < 9)
    if (near('ub.mural')) this.teach('mural')
    if (near('ub.den')) this.teach('den')
    if (foe && R.ord >= 2) this.teach('heavy')
    if (foe && k.shown.includes('heavy') && R.stats.kills > 6) this.teach('string')
    if (foe && k.shown.includes('string') && R.soul >= 30) this.teach('art')
    if (foe && k.shown.includes('art')) this.teach('guard')
    if (k.moves.length) this.teach('travel')
    if (R.boss && R.boss.mode !== 'intro') this.teach('parts')
    if (k.shown.includes('art') && R.soul >= 60 && foe) this.teach('overdrive')
    if (R.af!.s.active) {
      this.teach('stride')
      this.teach('finish')
    }
  } // prettier-ignore
  frame(now: number) {
    const { app } = this
    if (app.nav.open)
      for (const c of document.querySelectorAll<HTMLCanvasElement>('#menu canvas[data-set]')) this.paint(c)
    if (app.phase !== 'playing' || app.nav.open || app.hints.text || now < this.until) return
    const id = this.queue.shift()
    if (this.note && !id) {
      this.note = ''
      return
    }
    if (!id) return
    this.note = LESSONS.find((l) => l.id === id)?.text ?? ''
    this.until = now + Math.max(4200, this.note.length * 55)
    void this.set({ act: 'seen', id })
  }
  /** Lesson on the prompt line. Prompts of places and older lessons come first. */
  note = ''

  // Still pictures of the pages

  private sheets = new Map<string, HTMLImageElement>()
  private rigs = new Map<string, Rig | null>()
  /** Draws one painted cell into a page. Sheets stay in memory only while a few pages need them. */
  private paint(c: HTMLCanvasElement) {
    const id = c.dataset.set!
    const dye = Number(c.dataset.dye ?? 0)
    const key = `${id}/${c.dataset.frame}/${dye}`
    if (c.dataset.done === key) return
    const base = `${this.app.platform.media}unbound/sets/${id}/`
    if (!this.rigs.has(id)) {
      this.rigs.set(id, null)
      void fetch(`${base}rig.json`).then((r) => r.json()).then((r: Rig) => this.rigs.set(id, r)).catch(() => {})
    }
    const rig = this.rigs.get(id)
    const f = rig?.frames[c.dataset.frame!]
    if (!rig || !f) return
    const url = new URL(rig.pages[f.page]!, new URL(base, location.href)).href
    let im = this.sheets.get(url)
    if (!im) {
      if (this.sheets.size >= 4) this.sheets.delete(this.sheets.keys().next().value!)
      im = new Image()
      im.src = url
      this.sheets.set(url, im)
    }
    if (!im.complete || !im.naturalWidth) return
    const g = c.getContext('2d')
    if (!g) return
    const [x, y, w, h] = f.rect
    const s = Math.min(c.width / w, c.height / h)
    g.clearRect(0, 0, c.width, c.height)
    g.imageSmoothingQuality = 'high'
    // The outer rim of a cell may hold a hair of its neighbour.
    g.drawImage(im, x + 3, y + 3, w - 6, h - 6, (c.width - w * s) / 2, (c.height - h * s) / 2, w * s, h * s)
    if (dye) {
      const d = g.getImageData(0, 0, c.width, c.height)
      dyePixels(d.data, dye, c.width, c.height)
      g.putImageData(d, 0, 0)
    }
    c.dataset.done = key
  } // prettier-ignore

  // Requests of the simulation

  /** The place that the present prompt belongs to. */
  private at(kind: string): Spot | undefined {
    const { app } = this
    const S = context(app.C, app.G, idle())
    const { p } = app.G.run!
    return spots(S)
      .filter((q) => q.kind === kind)
      .sort((a, b) => Math.hypot(a.x - p.x, a.fy + 0.8 - p.y) - Math.hypot(b.x - p.x, b.fy + 0.8 - p.y))[0]
  }
  ask(kind: string) {
    const { app, ui } = this
    const q = this.at(kind)
    const n = Number(q?.p ?? 0)
    const open = {
      'ub.mural': () => ui.mural(n), 'ub.parcel': () => ui.parcel(n), 'ub.scarf': () => ui.scarfHook(), 'ub.den': () => ui.den(String(q?.p ?? 'a')), 'ub.pass': () => ui.pass(),
      'ub.mirror': () => ui.wardrobe(app.closeAsk), 'ub.train': () => ui.training(app.closeAsk), 'ub.item0': () => ui.arsenal(app.closeAsk), 'ub.item10': () => ui.codex(app.closeAsk), 'ub.item11': () => ui.rooms(),
    }[kind] // prettier-ignore
    if (['ub.mural', 'ub.parcel', 'ub.scarf'].includes(kind)) app.hud.hush()
    if (open) return app.nav.push(open())
    void app.act({ type: 'close' })
  }
  /** Chapter of the present room. */
  chapter(): number {
    const { app } = this
    return circleHere(context(app.C, app.G, idle()))?.c ?? 0
  }
  /** Number of the present letter, or −1. */
  stage(): number {
    const { app } = this
    return app.G.run?.af?.ub ? stageAt(context(app.C, app.G, idle())) : -1
  }
}
