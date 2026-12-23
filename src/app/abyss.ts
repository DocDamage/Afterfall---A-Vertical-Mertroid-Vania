import type { AfCommand } from '../afterfall/commands.ts'
import { inShaft, isShaft, circleOrd, circleAt, STEP } from '../abyss/state.ts'
import type { Chart } from '../abyss/types.ts'
import {
  bound, CIRCLE, HEARD, hint, LESSONS, links, planes, RARE, relicLine, relicName, sceneName,
} from '../abyss/words.ts' // prettier-ignore
import { kit } from '../abyss/kit.ts'
import { idle } from '../input/frame.ts'
import { applyCommand } from '../meta/commands.ts'
import { context } from '../sim/kit.ts'
import type { GameEvent } from '../sim/types.ts'
import { AbyssScreens } from '../ui/abyss.ts'
import type { App } from './app.ts'

/** Everything that the shaft says outside its picture. It reads events and never decides anything. */
export class AbyssApp {
  private readonly app: App
  private pages: AbyssScreens | null = null
  /** Something new stands in the chronicle since it was opened last. */
  dot = false
  /** Lesson on the prompt line. */
  note = ''
  private queue: string[] = []
  private until = 0
  private said = new Map<string, number>()
  constructor(app: App) {
    this.app = app
  }
  get ui(): AbyssScreens {
    return (this.pages ??= new AbyssScreens(this.app))
  }
  get chart(): Chart | null {
    return (this.app.abyss && this.app.G?.af?.ab) || null
  }
  /** New campaigns take the shaft. */
  get on() {
    const { af } = this.app.main
    return !!this.app.abyss && !!af?.ub?.on && !!af.ab?.on
  }
  /** Choices belong to the player and not to one descent. */
  async set(order: { act: 'on' | 'seen'; id?: string; n?: number }) {
    const { app } = this
    if (!app.abyss) return
    const cmd = { type: 'af', do: 'abyss', ...order } as AfCommand
    const r = applyCommand(app.G.af ? app.G : app.main, cmd, app.abyss)
    if (!r.ok) return app.hud.toast(r.why)
    // Rules that do not know this command would refuse it in a playback.
    if (app.G.run?.rev === app.abyss.revision) app.noted(cmd)
    else if (app.G.run && app.phase !== 'title') app.record()
    await app.commit()
  }

  greets(id: string): boolean {
    const { app } = this
    const R = app.G.run
    if (!R?.af?.ab) return false
    if (id.startsWith('ab.chapel.')) {
      app.hud.arrive('Hidden chapel', CIRCLE[Number(id.slice(10))] ?? '', '')
      return true
    }
    return false
  }

  // Events

  react(events: readonly GameEvent[]) {
    if (!this.chart) return
    for (const e of events) if (e.kind === 'af' && e.id.startsWith('abyss.')) this.news(e)
  }
  private brief(key: string, text: string, x = 0) {
    const R = this.app.G.run
    if (!text || !R) return
    const at = this.said.get(key) ?? -9999
    if (R.act >= at && R.act - at < 150) return
    this.said.set(key, R.act)
    this.app.hud.caption(text, x)
  }
  private news(e: GameEvent) {
    const { app } = this
    const { hud } = app
    const R = app.G.run
    const [what, arg = ''] = e.id.slice(6).split(':') as [string, string?]
    const n = Number(arg)
    switch (what) {
      case 'cross':
        hud.trick(planes[e.n + 1] ?? '')
        if (e.n) this.teach('planes')
        break
      case 'link':
        hud.trick(links[n] ?? '')
        break
      case 'seal':
      case 'grand': {
        const c = R && isShaft(R.ord) ? circleOrd(R.ord) : 0
        if (what === 'grand') hud.toast(`The last seal of ${CIRCLE[c]!} breaks. Its guardian waits below.`, 3600)
        else hud.toast('The seal breaks', 2200)
        break
      }
      case 'scene.new':
        this.dot = true
        hud.toast(`${sceneName(n)}. Answered.`, 3400)
        break
      case 'relic.seen':
        this.teach('relics')
        this.dot = true
        break
      case 'relic':
        this.dot = true
        app.world.paper(relicLine(n), 6, relicName(n))
        break
      case 'omen':
        hud.caption(RARE[n] ?? '', 0)
        break
      case 'omen.new':
        this.dot = true
        break
      case 'halls':
        hud.arrive(`The old halls of ${CIRCLE[n]!}`, 'Bell, cache and broker', 'The vault below leads back to the shaft.')
        break
      case 'found':
        this.dot = true
        hud.toast('Somebody left a plate of armor and a purse here.', 3400)
        break
      default:
        if (HEARD[what]) this.brief(what, HEARD[what], R ? e.x - R.p.x : 0)
    }
  } // prettier-ignore

  // Help

  private teach(id: string) {
    const k = this.chart
    if (!k || !this.app.settings.coach || k.shown.includes(id) || this.queue.includes(id)) return
    if (this.app.where !== 'drill') this.queue.push(id)
  }
  /** First moments in which the shaft asks for something new. */
  tick() {
    const R = this.app.G.run
    if (!R?.af?.ab || !this.chart || R.act % 30) return
    const S = context(this.app.C, this.app.G, idle(R.tick))
    const w = inShaft(S)
    if (!w) return
    this.teach('shaft')
    const { s } = w.a
    if (s.on === null) return
    const r = kit.Descent.rowAt(s.on)
    if (s.on === s.gate) this.teach('seal')
    if (r.pool) this.teach('pools')
    if (r.kind === 'chapel' && r.n === kit.Descent.starts[circleAt(r.n)]! + 12) this.teach('halls')
  }
  frame(now: number) {
    const { app } = this
    if (app.phase !== 'playing' || app.nav.open || app.hints.text || app.free.note || now < this.until) return
    const id = this.queue.shift()
    this.note = LESSONS.find((l) => l.id === id)?.text ?? ''
    if (!id) return
    this.until = now + Math.max(4200, this.note.length * 55)
    void this.set({ act: 'seen', id })
  }
  /** Help for the shelf under the courier, with the controls of the player. */
  get hint(): string {
    const { app } = this
    const R = app.G.run
    if (!R?.af?.ab || !this.chart) return ''
    return hint(context(app.C, app.G, idle()), !app.settings.coach)
  }
  /** Deepest opened seal of a circle as words for the start list, or null. */
  seal(c: number): { label: string; note: string } | null {
    const n = this.app.main.af?.ab?.seals[c] ?? -1
    if (!this.on || n < 0) return null
    const seals = []
    for (let i = kit.Descent.starts[c]!; i <= n; i++) if (kit.Descent.rowAt(i).kind === 'trial') seals.push(i)
    return { label: `${CIRCLE[c]!}, below seal ${seals.length}`, note: `${(n * STEP).toLocaleString('en-US')} m` }
  }
}
export { bound }
