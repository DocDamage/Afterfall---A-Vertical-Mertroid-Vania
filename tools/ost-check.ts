/**
 * Listens to the soundtrack in the running game: every change has to be one piece fading into another.
 *   node tools/ost-check.ts            it needs the development server, because it calls up its own enemies
 * Writes reports/ost/fades.json with the level of every piece five times a second.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { Lane, launch } from './lane.ts'
import { bookScene, leverScene, talkScene } from './road/scenes.ts'

mkdirSync('reports/ost', { recursive: true })
const { browser, url, close } = await launch('', false)
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
const page = await ctx.newPage()
const l = new Lane('ost', page, ctx, url)
l.out = 'reports/ost'
interface Shot { t: number; now: string; mood: string; own: number; rms: number; on: { id: string; level: number; at: number }[] } // prettier-ignore
const nap = (ms: number) => page.waitForTimeout(ms)
let from = 0
const shots = () => l.ev<Shot[]>(`shots`)
/** Follows the music until something plays, and tells how it got there. */
async function hear(what: string, id: string, ms = 30000) {
  const start = from
  try {
    await l.until(`app.audio.ost.now === '${id}' && app.audio.ost.sounding.length === ${id ? 1 : 0} && ${id ? 'app.audio.ost.sounding[0].level > 0.05' : 'true'}`, `${what} (${id || 'older score'})`, ms) // prettier-ignore
  } catch {
    l.ok(
      false,
      `${what}: ${id || 'the older score'} never came, now ${await l.ev(`app.audio.ost.now + ' ' + app.audio.ost.mood`)}`,
    )
  }
  const all = await shots()
  from = all.length
  return all.slice(start)
}
const names = (s: Shot[]) => s.map((x) => x.now).filter((x, i, a) => x !== a[i - 1])
/** One piece gives way to another: at most two at a time, and no hole between them. */
function smooth(what: string, s: Shot[]) {
  const loud = (x: Shot) => x.on.filter((d) => d.level > 0.03)
  l.ok(s.every((x) => loud(x).length <= 2), `${what}: never more than two at a time`) // prettier-ignore
  const first = s.findIndex((x) => loud(x).length > 0)
  const holes = s.slice(first).filter((x) => !loud(x).length && x.own < 0.05)
  l.ok(holes.length <= 3, `${what}: no hole, found ${holes.length * 0.2} s`)
}
await l.listen()
await l.open()
await page.mouse.click(5, 5)
await page.keyboard.press('Shift')
await l.until(`app.audio.ost?.ready`, 'the soundtrack')
await l.ev(`(() => {
  window.shots = []
  const o = app.audio.ost, t0 = performance.now(), buf = new Float32Array(2048)
  setInterval(() => {
    tap.getFloatTimeDomainData(buf)
    shots.push({ t: Math.round(performance.now() - t0) / 1000, now: o.now, mood: o.mood, own: o.veils[0].gain.gain.value, rms: Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / 2048), on: o.sounding })
  }, 200)
  // The test wants to hear the music, and nothing may end it.
  setInterval(() => { const R = app.G.run; if (R && !R.over) { R.hp = Math.max(R.hp, 5); if (window.danger) { R.af.ab.sin.combat = 360; if (danger > 1) for (const [i, f] of R.foes.filter((f) => f.id.startsWith('ost')).entries()) Object.assign(f, { x: R.p.x + 6 + i, y: R.p.y, hp: 900 }) } } }, 50)
})()`)
const title = await hear('title', 'c02')
smooth('title', title)

await l.load(leverScene())
const calm = await hear('Limbo', 'c06')
smooth('Limbo', calm)
await nap(6000)
const before = await l.ev<number>(`app.audio.ost.sounding[0].at`)
await l.ev(`(window.danger = 1)`)
const uneasy = await hear('one enemy', 'm05')
smooth('one enemy', uneasy)
await nap(3000)
// Two enemies nearby are a fight.
await l.ev(`(async () => {
  const [f, c, i] = await Promise.all(['/src/sim/foes.ts', '/src/sim/kit.ts', '/src/input/frame.ts'].map((q) => import(q)))
  const R = app.G.run
  for (const n of [0, 1]) Object.assign(f.spawnFoe(c.context(app.C, app.G, i.idle(R.tick)), { kind: 'duelist', x: R.p.x + 6 + n, sy: R.p.y - 0.8, ord: R.ord, tag: 'wave', seq: n, summon: true }), { id: 'ost' + n, hp: 900, max: 900 })
  window.danger = 2
})()`)
const fight = await hear('a fight', 'c11')
smooth('a fight', fight)
await nap(3000)
await l.ev(`(window.danger = 0, app.G.run.foes = [], app.G.run.af.ab.sin.combat = 0)`)
const down = await hear('calm again', 'c06', 60000)
smooth('calm again', down)
l.same(names(down).filter((n) => n !== 'c11'), ['m05', 'c06'], 'the music calms down through the uneasy piece') // prettier-ignore
const after = await l.ev<number>(`app.audio.ost.sounding[0].at`)
l.ok(after > before - 1 && after < before + 25, `the quiet piece goes on where it was: left at ${before.toFixed(1)} s, now ${after.toFixed(1)} s`) // prettier-ignore

await l.load(talkScene())
await hear('beside the pilgrim', 'c06')
await l.ev(`app.nav.push(app.deep.road.tale('limbo.pilgrim'))`)
smooth('a story', await hear('a story', 'm16'))
await l.ev(`app.unpause()`)
smooth('after the story', await hear('after the story', 'c06'))

await l.load(bookScene())
smooth('sanctuary', await hear('sanctuary', 'c10'))
// The window loses its focus, and the piece waits.
await l.ev(`app.audio.pause()`)
const held = await l.ev<number>(`app.audio.ost.sounding[0].at`)
await nap(1200)
l.ok(Math.abs((await l.ev<number>(`app.audio.ost.sounding[0].at`)) - held) < 0.1, 'a pause stops the piece')
await l.ev(`app.audio.resume()`)
await nap(1200)
l.ok((await l.ev<number>(`app.audio.ost.sounding[0].at`)) > held + 0.6, 'it goes on afterwards')
// A piece near its end gives way to the next one, and the older score has its turn.
await l.load(leverScene())
await hear('Limbo once more', 'c06')
await l.ev(`(app.audio.ost.live.el.currentTime = 189)`)
smooth('the older score takes over', await hear('the older score', ''))
l.ok((await l.ev<number>(`app.audio.ost.veils[0].gain.gain.value`)) > 0.95, 'the older score is heard')
// Switched off, every place keeps its older score. Switched on again, the soundtrack returns.
await l.ev(`app.audio.volumes({ ...app.settings, ost: false })`)
await nap(1500)
l.same(await l.ev(`[app.audio.ost.now, app.audio.ost.sounding.length]`), ['', 0], 'switched off')
await l.ev(
  `([...app.audio.ost.turn.keys()].filter((k) => k.startsWith('calm:')).forEach((k) => app.audio.ost.turn.delete(k)), app.audio.volumes({ ...app.settings, ost: true }))`,
)
await hear('switched on again', 'c06')
await l.ev(`app.toTitle()`)
await hear('the second title', 'm02')
const all = await shots()
writeFileSync('reports/ost/fades.json', JSON.stringify(all.map((s) => ({ ...s, on: s.on.map((d) => ({ ...d, level: +d.level.toFixed(3), at: +d.at.toFixed(1) })) })), null, 0).replaceAll('},{"t"', '},\n{"t"')) // prettier-ignore
const db = (now: string) => { const x = all.filter((s) => s.now === now && s.on.length === 1).map((s) => s.rms ** 2); return (10 * Math.log10(x.reduce((a, b) => a + b, 0) / x.length)).toFixed(1) } // prettier-ignore
console.log(
  `heard in this order: ${names(all)
    .map((n) => n || '(older score)')
    .join(' → ')}`,
)
console.log(`level at the exit: title ${db('c02')}, calm ${db('c06')}, uneasy ${db('m05')}, fight ${db('c11')}, sanctuary ${db('c10')} dB`) // prettier-ignore
console.log(`${l.checks} checks, ${l.failures.length} failures, ${l.problems.length} problems`)
for (const f of [...l.failures, ...l.problems]) console.log(`  ${f}`)
await close()
process.exit(l.failures.length + l.problems.length ? 1 : 0)
