/** Decodes every supplied sound of the Unbound update in a browser and compares it with the older libraries. */
import { readdirSync } from 'node:fs'
import { launch } from './lane.ts'
import { LOOPS } from '../src/audio/unbound.ts'

const { browser, url: base, close } = await launch('', false)
const page = await browser.newPage()
await page.goto(base + 'unbound/audio/catalog.json')
const files = readdirSync('public/unbound/audio').filter((f) => f.endsWith('.ogg'))
const read = (list: string[]) =>
  page.evaluate(async (urls: string[]) => {
    const ctx = new OfflineAudioContext(2, 48000, 48000)
    const out: { url: string; rate: number; ch: number; sec: number; peak: number; rms: number; loud: number; seam: number; over: number }[] = []
    for (const url of urls) {
      const b = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())
      let peak = 0
      let sum = 0
      let over = 0
      const win: number[] = []
      const d = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i))
      let part = 0
      for (let i = 0; i < b.length; i++) {
        for (const c of d) {
          const v = Math.abs(c[i]!)
          if (v > peak) peak = v
          if (v >= 0.999) over++
          sum += v * v
          part += v * v
        }
        if (i % 4800 === 4799) {
          win.push(part / 4800 / d.length)
          part = 0
        }
      }
      win.sort((a, b) => b - a)
      const top = win.slice(0, Math.max(1, Math.ceil(win.length * 0.3)))
      out.push({
        url, rate: b.sampleRate, ch: b.numberOfChannels, sec: b.duration, peak, rms: Math.sqrt(sum / b.length / d.length),
        loud: Math.sqrt(top.reduce((a, v) => a + v, 0) / top.length), seam: Math.max(...d.map((c) => Math.abs(c[0]! - c[c.length - 1]!))), over,
      })
    }
    return out
  }, list) // prettier-ignore
const db = (x: number) => (20 * Math.log10(x || 1e-9)).toFixed(1)
const u = (f: string) => `${base}unbound/audio/${f}`
const loops = await read(LOOPS.flatMap(([id]) => [u(`${id}0.ogg`), u(`${id}1.ogg`)]))
LOOPS.forEach(([id, , , sec], i) => {
  const [a, b] = [loops[2 * i]!, loops[2 * i + 1]!]
  console.log(`${id.padEnd(10)} ${a.sec.toFixed(4)} ${b.sec.toFixed(4)} want ${sec.toFixed(4)} rms ${db(a.rms)} ${db(b.rms)} peak ${db(a.peak)} ${db(b.peak)} seam ${a.seam.toFixed(4)} ${b.seam.toFixed(4)} full ${a.over + b.over}`)
}) // prettier-ignore
const fx = await read(files.filter((f) => !LOOPS.some(([id]) => f === `${id}0.ogg` || f === `${id}1.ogg`)).map(u))
const by: Record<string, typeof fx> = {}
for (const x of fx) (by[/audio\/([a-zA-Z]+)/.exec(x.url)![1]!] ??= []).push(x)
for (const [k, l] of Object.entries(by)) {
  const r = (f: (x: (typeof fx)[number]) => number) => `${db(Math.min(...l.map(f)))}…${db(Math.max(...l.map(f)))}`
  console.log(`${k.padEnd(10)} ${l.length} × ${Math.min(...l.map((x) => x.sec)).toFixed(2)}–${Math.max(...l.map((x) => x.sec)).toFixed(2)} s loud ${r((x) => x.loud)} peak ${r((x) => x.peak)} full ${l.reduce((a, x) => a + x.over, 0)}`)
} // prettier-ignore
const old = await page.evaluate(async (b: string) => {
  const m = await (await fetch(`${b}afterfall/audio/music.json`)).json()
  const f = await (await fetch(`${b}afterfall/audio/fx.json`)).json()
  const l = await (await fetch(`${b}living/index.json`)).json()
  return { music: m.cues.slice(0, 5).map((c: { stems: Record<string, string>; gain: number }) => [Object.values(c.stems), c.gain]), fx: Object.values(f).filter((_, i) => i % 40 === 0).map((x) => (x as { path: string }).path), living: Object.values(l.audio.music).slice(0, 3).map((x) => [(x as { files: string[] }).files, (x as { gain: number }).gain]) }
}, base) // prettier-ignore
for (const [stems, gain] of old.music as [string[], number][]) {
  const r = await read(stems.map((s) => `${base}afterfall/audio/${s}`))
  console.log(`afterfall ${stems[0]} gain ${gain} rms ${r.map((x) => db(x.rms)).join(' ')} sum ${db(gain * Math.sqrt(r.reduce((a, x) => a + x.rms ** 2, 0)))}`) // prettier-ignore
}
for (const [stems, gain] of old.living as [string[], number][]) {
  const r = await read(stems.map((s) => `${base}living/audio/${s}`))
  console.log(`living ${stems[0]} gain ${gain} rms ${r.map((x) => db(x.rms)).join(' ')} sum ${db(gain * Math.sqrt(r.reduce((a, x) => a + x.rms ** 2, 0)))}`) // prettier-ignore
}
const f = await read((old.fx as string[]).map((s) => `${base}afterfall/audio/${s}`))
console.log(`afterfall effects loud ${f.map((x) => db(x.loud)).join(' ')}`)
await close()
