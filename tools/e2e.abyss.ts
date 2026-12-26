/** Play-test lanes of the shaft. Each one uses the real page, the real loop and real presses. */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { abyssContent } from '../src/abyss/registry.ts'
import { ordAt, SHAFT, starts } from '../src/abyss/state.ts'
import { openTrace, play, type Trace } from '../src/input/trace.ts'
import type { GameState } from '../src/sim/types.ts'
import { startRun } from '../src/meta/profile.ts'
import { unboundContent } from '../src/unbound/registry.ts'
import { deep, Descent, fresh } from '../tests/abyss/util.ts'
import type { Lane } from './lane.ts'

const C = abyssContent()
const leg = (k: number) => JSON.parse(gunzipSync(readFileSync(new URL(`./fixtures/abyss/leg-${k}.json.gz`, import.meta.url))).toString()) as Trace // prettier-ignore
const at = `app.G.run.af.ab.s`
const text = `document.querySelector('#menu').innerText`
const clean = async (t: Lane, what: string) =>
  t.ok(!/undefined|NaN|\[object|null|\{\w+\}/.test(await t.ev<string>(text)), `${what} has no broken words`)
/** Watches the picture frame by frame: jumps of the camera, closed curtains and waiting for files. */
const watcher = `(() => {
  const w = window
  w.seen = { jump: 0, at: '', dark: 0, waits: 0, where: '', ords: [], frames: 0 }
  let last = null
  // The first picture after a descent is loaded may wait.
  w.since = app.G.run ? app.G.run.tick + 5 : 0
  const look = () => {
    const R = app.G.run
    if (app.phase === 'playing' && !app.nav.open && R) {
      const cam = app.view.y
      const step = R.tick
      // Time stands still while play waits for files, so this is counted before anything asks for a new tick.
      if (app.waited > 0 && (R.ord === 0 || R.ord >= ${SHAFT}) && R.tick > w.since) {
        w.seen.waits++
        w.seen.where = R.ord + ' at ' + R.tick
      }
      if (last && last.id === R.id && R.tick > last.tick && R.ord >= ${SHAFT} && last.ord >= ${SHAFT}) {
        // The camera may not move further than the courier at top speed in the same number of ticks.
        const extra = Math.abs(cam - last.cam) - (R.tick - last.tick + 1) * 0.45
        if (extra > w.seen.jump) { w.seen.jump = extra; w.seen.at = last.ord + '>' + R.ord + ' at ' + R.tick }
        if (last.ord !== R.ord) w.seen.ords.push(R.ord)
        w.seen.dark = Math.max(w.seen.dark, Number(getComputedStyle(app.veil).opacity))
        w.seen.frames++
      }
      last = { cam, tick: step, ord: R.ord, id: R.id }
    } else last = null
    requestAnimationFrame(look)
  }
  look()
})()`
interface Seen { jump: number; at: string; dark: number; waits: number; where: string; ords: number[]; frames: number } // prettier-ignore
const smooth = async (t: Lane, what: string) => {
  const s = await t.ev<Seen>(`seen`)
  t.ok(s.jump <= 0.01, `${what}: the camera never jumps (${s.jump.toFixed(2)} m, ${s.at})`)
  t.ok(s.dark < 0.01, `${what}: no curtain falls (${s.dark})`)
  t.ok(s.waits === 0, `${what}: play never waits for files (${s.waits} frames, ${s.where})`)
  return s
}
const first = (c: number) => {
  let n = starts[c]!
  while (Descent.rowAt(n).kind !== 'trial') n++
  return n
}
/** Walks to a place in short presses, as a player corrects a run. */
async function go(t: Lane, x: number, near = 0.7) {
  const px = await t.ev<number>(`app.G.run.p.x`)
  if (Math.abs(px - x) > 1.5) await t.hold([x > px ? 'KeyD' : 'KeyA'], `Math.abs(app.G.run.p.x - ${x}) < 1.4`, 'a walk') // prettier-ignore
  for (let i = 0; i < 20; i++) {
    await t.page.waitForTimeout(140)
    const dx = x - (await t.ev<number>(`app.G.run.p.x`))
    if (Math.abs(dx) < near) return
    await t.page.keyboard.press(dx > 0 ? 'KeyD' : 'KeyA', { delay: 45 })
  }
}

/** Leaves the bridge the way a player does: over one edge, over the other, and through the boards that reach both walls. */
async function down(t: Lane, js: string) {
  await t.ev(keep)
  for (let i = 0; i < 12; i++) {
    if (await t.ev<boolean>(`!!(${js})`)) return
    const y = await t.ev<number>(`app.G.run.p.y`)
    if (i % 3 === 2) {
      await t.page.keyboard.down('KeyS')
      await t.page.waitForTimeout(60)
      await t.page.keyboard.press('Space', { delay: 60 })
      await t.page.keyboard.up('KeyS')
      await t.page.waitForTimeout(700)
    } else await t.hold([i % 3 ? 'KeyA' : 'KeyD'], `(${js}) || app.G.run.p.y < ${y} - 3 || Math.abs(app.G.run.p.x) > 13.3`, 'a step over the edge', 9000) // prettier-ignore
    await t.until(`(${js}) || app.G.run.p.sup !== null`, 'the ground', 6000)
  }
  t.ok(await t.ev(`!!(${js})`), 'the way down from the bridge')
}

/** Keeps the courier alive. These lanes prove the way, and other checks prove the fights. */
const keep = `(window.alive = setInterval(() => { const R = app.G.run; if (R && !R.over) R.hp = Math.max(R.hp, 6) }, 30))`

async function bellsAt(t: Lane, n: number) {
  for (const x of Descent.targets(0, n)) {
    await go(t, x)
    await t.tap('KeyJ', `${at}.cleared.includes(${n}) || ${at}.progress & ${1 << Descent.targets(0, n).indexOf(x)}`, `the bell at ${x}`) // prettier-ignore
    await t.page.waitForTimeout(300)
  }
  await t.until(`app.G.af.ab.seals[0] === ${n}`, 'the seal to break')
}

export const ABYSS: Record<string, (t: Lane) => Promise<void>> = {
  /** A fresh slot takes the shaft: letter, bridge, first ledges, suspend in the air, restart and the same place again. */
  async abfirst(t) {
    await t.open()
    await t.key('Enter')
    await t.until(`app.nav.top?.id === 'welcome'`, 'the question about the school')
    await t.press('bridge')
    await t.until(`app.phase === 'opening'`, 'the opening letter')
    await t.until(`app.G.run && app.canSkip()`, 'the moment from which the letter can be skipped')
    await t.key('Enter')
    await t.until(`app.phase === 'playing' && !app.nav.open`, 'play', 40000)
    t.ok(await t.ev(`app.C === app.abyss && app.G.run.route.at(-1) === 'shaft'`), 'a new campaign takes the shaft')
    await t.ev(watcher)
    await down(t, `app.G.run.ord >= ${SHAFT}`)
    await t.until(`${at}.on !== null`, 'the first ledge')
    await t.shot('ledge')
    await t.until(`app.hud.hint.length > 0`, 'help for the ledge', 15000)
    t.ok(!/\{\w+\}/.test(await t.ev<string>(`document.querySelector('#hud').innerText`)), 'controls are shown as keys')
    const start = await t.ev<number>(at + '.on')
    const seal = first(0)
    for (let row = start; row <= seal;) {
      if (row === seal) await bellsAt(t, seal)
      await t.until('!app.nav.open && !app.busy && !app.G.run.p.atk && app.G.run.p.sup !== null', 'ready to drop')
      const y = await t.ev<number>('app.G.run.p.y')
      await t.hold(['KeyS', 'Space'], 'app.G.run.p.y < ' + (y - 1.5), 'drop through the open ledge')
      await t.until(at + '.on !== null && ' + at + '.on > ' + row, 'land deeper in the shaft', 6000)
      row = await t.ev<number>(at + '.on')
    }
    t.ok(await t.ev(at + '.on > ' + seal), 'land below the first seal')
    await smooth(t, 'the first ledges')
    await t.page.waitForTimeout(400)
    await t.pause()
    await clean(t, 'the pause page')
    const kept = await t.ev<string>(`JSON.stringify([app.G.run.af.ab, app.G.run.p, app.G.run.ord])`)
    await t.press('suspend')
    await t.until(`app.phase === 'title' && !app.busy`, 'the title')
    await t.open()
    t.same(await t.ev(`JSON.stringify([app.G.run.af.ab, app.G.run.p, app.G.run.ord])`), JSON.parse(JSON.stringify(kept)), 'the fall after a restart') // prettier-ignore
    await t.key('Enter')
    await t.until(`app.nav.top?.id === 'pause'`, 'pause on return')
    await t.key('Enter')
    await t.until(
      `!app.nav.open && app.here && !app.hud.root.hidden && app.G.run.act > ${await t.ev<number>('app.G.run.act')}`,
      'play to go on',
      40000,
    )
    await t.shot('again')
  },

  /** The recorded first circle runs through the live loop to the same end, without one cut in the picture. */
  async abroute(t) {
    t.before = true
    await t.open()
    const all = leg(0)
    // The last entry opens the next circle. The lane looks at the state right before the tale that covers it.
    const tr = { ...all, items: all.items.slice(0, -1) }
    const G = openTrace(C, tr)
    const end = play(C, tr)
    await t.load(G, false)
    await t.ev(watcher)
    await t.ev(`(app.descend = () => { window.final = JSON.parse(JSON.stringify(app.G)); app.clock.rate = 0 })`)
    await t.auto(tr, 0, 500)
    await t.until(`window.final`, 'the end of the first circle', 420000)
    const s = await smooth(t, 'the first circle')
    t.ok(new Set(s.ords).size >= 55, `${new Set(s.ords).size} borders between stretches were crossed`)
    const live = await t.ev<GameState>(`final`)
    t.same(live.run!.ord, end.run!.ord, 'the place at the end')
    t.same(live.run!.af!.ab, JSON.parse(JSON.stringify(end.run!.af!.ab)), 'the shaft at the end')
    t.same(live.af!.ab!.seals, end.af!.ab!.seals, 'its seals')
    t.same(live.run!.hp, end.run!.hp, 'the health at the end')
    t.same(live.run!.tick, end.run!.tick, 'the time at the end')
    await t.shot('end')
  },

  /** The whole proof, surface to thirty thousand metres, ends in the same states in this browser as in Node. */
  async abproof(t) {
    await t.open()
    // The finished build does not offer its modules one by one. Its rules are compared by the lane `abroute`.
    const open = `fetch('/src/input/trace.ts').then((r) => r.ok && /javascript/.test(r.headers.get('content-type') ?? ''))`
    if (!(await t.ev<boolean>(open))) return
    t.page.setDefaultTimeout(0)
    for (let k = 0; k < 10; k++) {
      const tr = leg(k)
      const got = await t.page.evaluate(async (tr) => {
        const m = await import(/* @vite-ignore */ '/src/input/trace.ts' as string)
        return m.stateDigest(m.play((globalThis as any).app.abyss, tr)) as string
      }, tr)
      t.same(got, tr.digest, `leg ${k} in the browser`)
    }
  },

  /** A seal is broken by hand, kept, offered as a beginning, and the descent starts below it. */
  async abseal(t) {
    await t.open()
    const n = first(0)
    const L = deep(1).put(n, 0)
    L.press(0, 20)
    await t.load(L.G)
    await bellsAt(t, n)
    await t.shot('broken')
    await t.until(`!app.busy`, 'the save')
    await t.pause()
    await t.press('chronicle')
    for (const page of ['circles', 'scenes', 'angel', 'signs']) {
      await clean(t, `the chronicle, ${page}`)
      await t.shot(`chronicle-${page}`)
      await t.key('PageDown')
    }
    await t.key('Escape')
    await t.press('retire')
    await t.press('yes')
    await t.until(`app.nav.top?.id === 'summary'`, 'the ledger')
    t.ok(/below seal 1/.test(await t.ev<string>(text)), 'the ledger offers the broken seal')
    await t.shot('ledger')
    await t.press('prepare')
    await t.until(`app.nav.top?.id === 'prepare'`, 'the start list')
    await t.press('limbo-seal')
    await t.shot('prepare')
    for (let i = 0; i < 20 && !['back', 'start'].includes(await t.focus()); i++) await t.key('ArrowDown')
    if ((await t.focus()) === 'back') await t.key('ArrowLeft')
    t.same(await t.focus(), 'start', 'the way from the list to Start')
    await t.key('Enter')
    await t.until(`app.phase === 'playing' && !app.nav.open && app.view.ready(app.G)`, 'play below the seal', 40000)
    t.ok(await t.ev(`app.G.run.ord >= ${ordAt(n)} && app.G.run.p.y <= ${-5 * n + 6}`), 'the descent begins at the seal')
    await t.shot('below')
  },

  /** The three controls of the shaft from the keyboard and from a controller, and their labels on both. */
  async abkeys(t) {
    await t.page.addInitScript(() => {
      const w = window as any
      const p = { id: 'Test Pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) } // prettier-ignore
      w.pad = p
      w.padOn = false
      navigator.getGamepads = () => (w.padOn ? [p] : []) as any
      w.push = (i: number, on: boolean) => {
        p.buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }
        p.timestamp++
      }
    })
    await t.open()
    const n = starts[2]! + 6
    const L = deep(11).put(n, 0)
    L.press(0, 30)
    await t.load(L.G)
    await t.ev(keep)
    // A way opens from the ground only, and a creature may push the courier off it just then. A player tries again.
    const cross = async (press: () => Promise<unknown>, js: string, what: string) => {
      for (let i = 0; i < 6 && !(await t.ev<boolean>(`!!(${js})`)); i++) {
        await t.until(`!app.nav.open && app.G.run.p.sup !== null`, 'the ground', 8000)
        await press()
        await t.page.waitForTimeout(400)
      }
      await t.until(js, what, 6000)
    }
    await cross(() => t.key('Digit2'), `${at}.crossing || ${at}.plane === 1`, 'the way into the picture')
    await t.until(`!${at}.crossing && app.G.run.p.sup !== null`, 'the end of the crossing', 12000)
    t.ok(await t.ev(`app.G.run.af.ab.s.plane > 0`), 'the courier walks the far plane')
    await t.shot('far')
    await cross(() => t.key('Digit1'), `${at}.crossing || !(${at}.plane > 0)`, 'the way back')
    await t.until(`!${at}.crossing && !(${at}.plane > 0)`, 'the near side again', 12000)
    const combo = async (d: number) => {
      await t.ev(`push(4, true)`)
      await t.page.waitForTimeout(60)
      await t.ev(`push(${d}, true)`)
      await t.page.waitForTimeout(90)
      await t.ev(`(push(${d}, false), push(4, false))`)
    }
    await t.ev(`(padOn = true, dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: pad })))`)
    await t.until(`!app.nav.open && app.G.run.p.sup !== null`, 'rest')
    await t.page.waitForTimeout(700)
    await cross(() => combo(13), `${at}.crossing || ${at}.plane > 0`, 'the same way with LB and down')
    await t.until(`app.sampler.device === 'pad' && !${at}.crossing`, 'the controller', 12000)
    await t.page.waitForTimeout(300)
    await t.shot('pad')
    t.ok(!/\{\w+\}/.test(await t.ev<string>(`document.querySelector('#hud').innerText`)), 'labels for the controller')
    // A pool of the same circle under the third control.
    const P = starts[2]! + 3
    const M = deep(11).put(P, 0)
    M.press(0, 30)
    await t.load(M.G)
    const was = await t.ev<string>(`JSON.stringify(${at}.flow?.basins?.[${P}] ?? null)`)
    await t.tap('Digit3', `JSON.stringify(${at}.flow?.basins?.[${P}] ?? null) !== ${JSON.stringify(was)}`, 'the flood')
    await t.page.waitForTimeout(500)
    await t.shot('flood')
  },

  /** Chapels by hand: the old halls with their way back, and a hidden chapel with its find. */
  async abrooms(t) {
    await t.open()
    const c = 0
    const hall = starts[c]! + 12
    const L = deep(1).put(hall, 0)
    L.press(0, 30)
    await t.load(L.G)
    await go(t, Descent.rowAt(hall).x)
    await t.tap('KeyE', `app.G.run.ord === 1`, 'the old halls')
    await t.until(`app.view.ready(app.G)`, 'their picture')
    await t.page.waitForTimeout(500)
    await t.shot('halls')
    let n = hall + 1
    while (Descent.rowAt(n).kind !== 'chapel') n++
    const M = deep(1).put(n, 0)
    M.press(0, 30)
    await t.load(M.G)
    await go(t, Descent.rowAt(n).x)
    const ord = await t.ev<number>(`app.G.run.ord`)
    await t.tap('KeyE', `app.G.run.ord !== ${ord}`, 'the hidden chapel')
    await t.until(`app.view.ready(app.G)`, 'its picture')
    await t.shot('chapel')
    await go(t, 8)
    await t.tap('KeyE', `app.G.af.ab.chapels.length === 1`, 'the find')
    await t.page.waitForTimeout(300)
    await t.shot('found')
    await go(t, -11)
    await t.tap('KeyE', `app.G.run.ord === ${ord}`, 'the way back')
    await t.until(`${at}.on === ${n}`, 'the same ledge')
  },

  /** The older route can be chosen, and a suspended descent of the version before keeps its rules to the end. */
  async abold(t) {
    await t.open()
    await t.press('settings')
    const there = () => t.ev<boolean>(`!!document.querySelector('[data-key="a-on"]')`)
    for (let i = 0; i < 9 && !(await there()); i++) await t.key('PageUp')
    await clean(t, 'the settings')
    await t.press('a-on')
    await t.until(`app.main.af.ab.on === false && !app.busy`, 'the choice')
    await t.shot('settings')
    await t.ev(`app.begin({ mode: 'campaign', start: 0, seed: 5 })`)
    await t.until(`app.G.run?.route.length === 47`, 'the older route')
    t.ok(await t.ev(`app.C === app.unbound && !app.G.run.af.ab`), 'with the older rules')
    const U = unboundContent()
    const G = fresh()
    delete G.af!.ab
    startRun(U, G, { id: 'older', seed: 11, mode: 'campaign', start: 0 })
    await t.load(G)
    await down(t, `app.G.run.ord >= 1 && app.G.run.ord < 47`)
    t.ok(await t.ev(`app.C === app.unbound`), 'the running descent keeps its rules')
    await t.shot('older')
  },

  /** Reduced motion and high contrast from the system settings and from the page. */
  async abcalm(t) {
    t.before = true
    await t.page.emulateMedia({ reducedMotion: 'reduce' })
    await t.open()
    t.ok(await t.ev(`app.settings.calm`), 'a new slot follows the system')
    const tr = leg(4)
    await t.load(openTrace(C, tr), false)
    await t.ev(watcher)
    await t.ev(`app.apply({ ...app.settings, contrast: true })`)
    await t.ev(`(() => { window.drift = 0; const f = app.view.render.bind(app.view); app.view.render = (...a) => { f(...a); drift = Math.max(drift, Math.abs(app.view.cam.position.x - app.view.x)) } })()`) // prettier-ignore
    await t.auto({ ...tr, items: tr.items.slice(0, 260) }, 0, 200)
    await t.until(`left() === 0`, 'a part of the fifth circle', 120000)
    await smooth(t, 'reduced motion')
    t.ok((await t.ev<number>(`drift`)) < 0.05, 'the picture does not shake')
    await t.shot('calm')
  },
}
