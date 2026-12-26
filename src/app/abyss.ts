import { goalOf, titanName } from '../abyss/titans.ts'
import { cues, memoryIndex } from '../abyss/arena.ts'
import type { Plunge } from '../abyss/commands.ts'
import { laws } from '../abyss/sin.ts'
import { courses } from '../abyss/course.ts'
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
import { alcove, action } from '../abyss/road/cloister.ts'
import { RoadScreens } from '../ui/road.ts'
import { SPECIES } from '../unbound/species.ts'
import { cracks, gifts, giftOf, vaults } from '../abyss/road/passages.ts'
import { crests, paths } from '../abyss/road/wings.ts'
import { stageOf } from '../abyss/road/road.ts'
import { isSchool, TASKS } from '../abyss/road/lessons.ts'
import { quests, taleOf } from '../abyss/road/tales.ts'
import { PAR, TRIALS } from '../abyss/road/annex.ts'
import type { App } from './app.ts'

/** Everything that the shaft says outside its picture. It reads events and never decides anything. */
export class AbyssApp {
  private readonly app: App
  private pages: AbyssScreens | null = null
  private ways: RoadScreens | null = null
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
  get road(): RoadScreens {
    return (this.ways ??= new RoadScreens(this.app))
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
  async set(order: { act: Plunge; id?: string; n?: number }): Promise<boolean> {
    const { app } = this
    if (!app.abyss) return false
    const cmd = { type: 'af', do: 'abyss', ...order } as AfCommand
    const r = applyCommand(app.G.af ? app.G : app.main, cmd, app.abyss)
    if (!r.ok) {
      app.hud.toast(r.why)
      return false
    }
    // Rules that do not know this command would refuse it in a playback.
    if (app.G.run?.rev === app.abyss.revision) app.noted(cmd)
    else if (app.G.run && app.phase !== 'title') app.record()
    if (r.events.length) app.react(r.events)
    await app.commit()
    return true
  }

  greets(id: string): boolean {
    const { app } = this
    const R = app.G.run
    if (!R?.af?.ab) return false
    if (id.startsWith('rd.')) {
      const st = stageOf(id.slice(3))
      if (st && st.kind !== 'school') app.hud.arrive(st.name, st.goal, app.settings.coach ? st.tip : '')
      return true
    }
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
      case 'sin':
        if (e.id.length > 40) hud.toast(e.id.slice(10), 3600)
        else hud.trick(e.id.slice(10))
        break
      case 'law':
        if (app.settings.coach) hud.toast(laws[n]!, 4600)
        break
      case 'course':
        hud.toast((R?.af?.ab?.sin?.training ? 'Practice' : courses[n]) + ' · Steer to gold. Strike the red cores.', 4100)
        break
      case 'finish':
        hud.trick('Last rites')
        break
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
        if (what.startsWith('road.')) return this.along(what.slice(5), arg, e)
        if (HEARD[what]) this.brief(what, HEARD[what], R ? e.x - R.p.x : 0)
    }
  } // prettier-ignore

  /** Events of the four-hour road. */
  private along(what: string, arg: string, e: GameEvent) {
    const { app } = this
    const { hud } = app
    const R = app.G.run
    const st = stageOf(arg)
    switch (what) {
      case 'enter':
        if (st && st.kind !== 'school') hud.arrive(st.name, st.goal, app.settings.coach ? st.tip : '')
        break
      case 'through':
        if(st)hud.arrive(st.name,st.kind==='vault'?'Hidden chamber  ·  '+SPECIES[Number(st.foes[0]!.kind.slice(2))]!.name:st.kind==='passage'?'The outer road':'', '')
        break
      case 'breach':
        hud.trick('A passage behind the stone')
        break
      case 'relicFree':
        hud.trick('Take the relic at the centre')
        break
      case 'gem':{
        const [name,bonus]=gifts[giftOf(e.n)]!
        hud.toast(name+' · '+bonus,4900)
        break
      }
      case 'unguarded':
        hud.trick('The crest is exposed')
        break
      case 'shortcut':
        hud.trick('Shortcut unlocked')
        break
      case 'crest': {
        const [name,bonus]=crests[e.n]!
        hud.toast(name+' · '+bonus,4400)
        break
      }
      case 'unbarred':
        hud.trick('Gate open · Ring the bell')
        break
      case 'mend':
      case 'surge':
        hud.trick((e.n <= 30 ? 'Attack +' + (e.n / 5) * 4 + '%  ·  ' : '') + (what === 'mend' ? '+1 heart' : '+25 Soul'))
        break
      case 'learned':
        app.audio.ui('Confirm')
        hud.trick(`${TASKS[arg]?.name ?? ''} ✓`)
        break
      case 'left':
        if (isSchool({ id: arg })) app.after.graduate()
        break
      case 'solved':
        if (isSchool(st)) {
          void app.remember(arg)
          break
        }
        if (st?.kind !== 'home') hud.toast(st?.seal ? 'The seal breaks' : st?.kind === 'hidden' ? 'The room opens below' : 'The way is open', 2200)
        break
      case 'save':
        hud.trick('Lantern lit')
        break
      case 'back':
        this.brief('back', 'Back at the lantern')
        break
      case 'wrong':
        this.brief('wrong', 'Wrong order. The marks begin again')
        break
      case 'relic':
        this.dot = true
        hud.toast('A relic for your shelf', 3000)
        break
      case 'page':
        hud.toast('A lost page. 40 shards', 2600)
        break
      case 'lift':
        hud.toast('The chapel lift is running. Find it in The long road on pause.', 4200)
        break
      case 'bread':
        hud.toast(`Bread from the camp heals three hearts. ${e.n} left`, 3000)
        break
      case 'pick':
        hud.toast(e.n === 1 ? 'Somebody below will hear of this.' : 'Twenty shards. Somebody below will hear of this.', 3000)
        break
      case 'talk': {
        const page = taleOf(arg) && R && !R.over ? this.road.tale(arg) : null
        if (page) app.nav.push(page)
        break
      }
      case 'quest': {
        const q = quests.find((v) => v.id === arg)
        if (!q) break
        this.dot = true
        if (e.n < 3) app.world.paper(q.steps[e.n]!, 7, q.name)
        else hud.toast(e.n >= 20 ? 'Everything here has been said.' : `Something is still missing. ${q.hints[e.n - 10]!}`, 3600)
        break
      }
      case 'hidden':
        this.dot = true
        break
      case 'time': {
        const c = TRIALS.indexOf(arg.slice(6) as (typeof TRIALS)[number])
        hud.toast(`${(e.n / 120).toFixed(1)} s${e.n <= PAR[c]! * 120 ? ' · Gold' : ''}`, 4200)
        break
      }
      case 'hunted':
        hud.toast(e.n ? 'The hunt is won. 100 shards' : 'The hunt is won', 3600)
        break
      case 'bridge':
        if (app.settings.coach) hud.toast(BRIDGE[Number(arg)] ?? '', 4200)
        break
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
    if (!w.a.sin?.road?.spine) this.teach('shaft')
    if (w.a.sin && isShaft(R.ord)) {
      const depth = Math.max(0, -R.p.y)
      if (depth > 7) this.teach('look')
      if (depth > 40) this.teach('falling')
      if (depth > 100 && !w.a.sin.road?.spine) this.teach('vows')
      if (depth > 160) this.teach('flock')
    }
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
  recap() {
    const R = this.app.G.run!,
      a = R.af!.ab!,
      g = a.sin!
    const here = this.road.goal()
    if (here) return here.name + ' · ' + here.goal
    if (g.titan) return titanName(g.titan) + ' · Heart ' + (g.titan.phase + 1) + '/3 · ' + goalOf(g.titan)
    if (g.course) return 'Steer to gold. Strike red cores as you pass.'
    if (g.arena) {
      if (g.arena.c === 9)
        return g.arena.ascent >= 1188
          ? 'Nine memories passed · Finish the guardian'
          : 'Rising · ' + CIRCLE[memoryIndex(g.arena)] + ' · ' + (9 - memoryIndex(g.arena)) + '/9'
      if (g.arena.broken === 127) return 'Freefall · Steer in all directions'
      return cues[g.arena.c]!
    }
    if (R.boss && R.boss.mode !== 'dead') return 'Guardian · Phase ' + (R.boss.phase + 1)
    if (isShaft(R.ord)) {
      const c = circleOrd(R.ord)
      const objective =
        a.s.gate >= kit.Descent.starts[c + 1]! ? 'Reach the guardian' : 'Next seal at ' + a.s.gate * 5 + ' m'
      return CIRCLE[c] + ' · ' + Math.max(0, Math.round(-R.p.y)) + ' m · ' + objective
    }
    return R.ord === 0 ? 'Cross the bridge and descend to Limbo.' : 'Return to the shaft to continue your descent.'
  }
  get hint(): string {
    const { app } = this
    const R = app.G.run
    if (!R?.af?.ab || !this.chart) return ''
    const live = R.af.ab.sin?.road?.live
    const st = live && stageOf(live.id)
    if (st && live && st.by !== undefined && R.af.side === 'rd.' + st.id) {
      if (st.id.startsWith('cloister.')) {
        const spot = alcove(R.p.x, R.p.y - st.by)
        if (spot === 'chair') return 'Hold Down to rest and recover hearts'
        if (spot === 'study') return '{interact} ' + action[st.c % 3]
        if (Math.abs(Math.abs(R.p.x) - 14) < 4 && R.p.y - st.by < 7)
          return 'Silver glass · Vault over it or dash through with Mist'
      }
      const crack = cracks.get(st.id)
      if (crack) {
        const u = R.p.x,
          y = R.p.y - st.by
        const secret = st.switches.find(
          (q) => q.look !== 'crack' && !live.v[q.ch] && Math.abs(q.x - u) < 5 && Math.abs(q.y - y) < 3,
        )
        if (secret) return 'A hollow echo  ·  {strike} Strike'
        if (Math.abs(u - crack.x) < 8 && y > 11 && !live.v[crack.ch])
          return 'Light leaks through the stone  ·  {strike} Strike'
      }
      if (st.kind === 'vault') {
        const n = vaults.indexOf(st)
        const [name, bonus] = gifts[giftOf(n)]!
        return (app.G.af!.ab!.atlas!.gems?.includes(n) ? '✓ ' : '') + name + '  ·  ' + bonus
      }
    }
    if (st && live && paths.has(st.id)) {
      const y = R.p.y + st.last * 5
      if (y >= -0.3 && y < st.top + 2) {
        const q = st.signs.find((s) => Math.abs(s.x - R.p.x) < 3.4 && Math.abs(s.y + 0.8 - y) < 2.3)
        if (q) return q.text
        if (app.settings.coach) return app.deep.road.direction(st, live, R.p.x, y)
      }
    }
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
const BRIDGE = [
  '',
  'Follow the shaft. Explore both sides to open the guardian’s gate.',
  'Hold down for nine metres and land. The impact clears a shelf.',
  'Good landing. Ten shards. The first bell tower waits in the mist.',
]

export { bound }
