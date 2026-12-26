import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { folder } from '../../src/view/atlas-pack.ts'
import { CLEAN, painted } from '../../src/view/painted.ts'
import { IDLE, OLD_FIGURES } from '../../tools/idle.mjs'

/**
 * The painted cast is the only cast. The supplied older sheets stay in public/ as originals, and these checks keep the
 * game, its builds and its preview tools from ever reaching them.
 */
const mediaTest = it.skipIf(import.meta.env.MODE === 'source')
const json = <T>(f: string) => JSON.parse(readFileSync(`public/${f}`, 'utf8')) as T
interface Rig { pages: string[]; frames: Record<string, { page: number; rect: number[] }>; clips: Record<string, { frames: string[] }> } // prettier-ignore
const files = (dir: string) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.(ts|js|css|html)$/.test(f)).map((f) => `${dir}/${f}`.replaceAll('\\', '/')) // prettier-ignore
const src = files('src').map((f) => [f, readFileSync(f, 'utf8')] as const)
const WEAPONS = ['scythe', 'fangs', 'cleaver', 'whip', 'greatsword', 'spear', 'bells', 'grimoire', 'gauntlets', 'thread', 'hourglass', 'razor'] // prettier-ignore

describe('every figure comes from the painted art', () => {
  mediaTest('sends each rig name to a painted folder', () => {
    const rigs = [
      'living:iri_quiet', ...WEAPONS.flatMap((w) => [`iri_${w}`, `living:iri_${w}`]), 'ub:hero', 'ub:moth', 'moth',
      ...Object.keys(json<Record<string, unknown>>('afterfall/motion.json')).filter((r) => !['objects', 'signals'].includes(r)),
      ...Array.from({ length: 10 }, (_, i) => `crowd_${i}`),
    ] // prettier-ignore
    for (const r of rigs) expect(folder(r), r).toMatch(/^(painted|unbound)\//)
    // What is left of the older sheets holds things and signs, never a person.
    expect(['objects', 'signals', 'wonder'].map(folder)).toEqual(['afterfall/motion/objects', 'afterfall/motion/signals', 'living/motion/wonder']) // prettier-ignore
  })
  mediaTest('has a painted sheet for every actor of the base game', () => {
    for (const id of readdirSync('public/actors')) {
      const rig = json<Rig>(`painted/actors/${id}/rig.json`)
      for (const p of rig.pages) expect(existsSync(`public/painted/actors/${id}/${p}`), `${id}/${p}`).toBe(true)
    }
  })
  mediaTest('prefers the finished copy of a painted sheet, and every copy is there with the same cells', () => {
    expect(painted('actors/courier/rig.json')).toBe('painted/actors/courier/rig.json')
    expect(painted('actors/greed/page-0.webp')).toBe('painted/clean/actors/greed/page-0.webp')
    expect(folder('event_ghost')).toBe('painted/clean/afterfall/event_ghost')
    for (const [k, ids] of Object.entries(CLEAN)) {
      expect(readdirSync(`public/painted/clean/${k}`).sort()).toEqual([...ids].sort())
      for (const id of ids) {
        const rig = json<Rig>(`${painted(`${k}/${id}`)}/rig.json`)
        expect(rig).toEqual(json<Rig>(`painted/${k}/${id}/rig.json`))
        for (const p of rig.pages) expect(existsSync(`public/${painted(`${k}/${id}/${p}`)}`), `${id}/${p}`).toBe(true)
      }
    }
  })
  it('never names an old figure in the source', () => {
    for (const [f, text] of src)
      for (const m of text.matchAll(/['"`/](actors\/|(?:afterfall|living)\/motion\/|afterfall\/portraits\/|iri_)[^'"`\s]*/g)) {
        const at = text.slice(text.lastIndexOf('\n', m.index) + 1, text.indexOf('\n', m.index))
        if (/^\s*(\*|\/\/|\/\*)/.test(at)) continue
        const fine =
          (f === 'src/view/assets.ts' && at.includes('actors/')) ||
          (f === 'src/view/scene.ts' && at.includes('assets.')) || at.includes("p.startsWith('actors/courier')") ||
          (f === 'src/view/atlas-pack.ts' && /objects|wonder/.test(at)) || /living:iri_|unbound|painted/.test(at)
        expect(fine, `${f}: ${at.trim()}`).toBe(true)
      }
    // The loader itself adds the painted folder to every actor, for the data and for the pictures.
    const loader = src.find(([f]) => f === 'src/view/assets.ts')![1]
    expect(loader.match(/path\.startsWith\('actors\/'\) \? painted\(path\) : path/g)).toHaveLength(2)
  }) // prettier-ignore
  mediaTest('draws no person and no moth from the older object sheet', () => {
    const view = src.filter(([f]) => /^src\/view\/living/.test(f)).map(([, t]) => t).join('\n')
    const lists = view.slice(view.indexOf('const TELLS'), view.indexOf('const FOE'))
    for (const c of ['wave', 'mirror', 'frozen']) {
      expect(view).not.toMatch(new RegExp(`(won|foot)\\('${c}'`))
      expect(lists).not.toContain(`'${c}'`)
    }
    const known = json<Rig>('living/motion/wonder/rig.json').clips
    const moth = [...view.slice(view.indexOf('const MOTH'), view.indexOf('export const WINGS')).matchAll(/(\w+): \{ f:/g)].map((m) => m[1]!)
    expect(moth).toHaveLength(17)
    for (const c of moth) expect(known, c).toHaveProperty(c)
  }) // prettier-ignore
  it('keeps the old figures out of every build', () => {
    for (const f of ['actors/courier/rig.json', 'afterfall/motion/iri_scythe/rig.json', 'afterfall/motion/npc_ash/rig.json', 'afterfall/portraits/ash-doubt.webp', 'living/motion/iri_quiet/rig.json']) {
      expect(OLD_FIGURES.test(f), f).toBe(true)
      expect(IDLE.test(f), f).toBe(true)
    }
    for (const f of ['painted/actors/courier/rig.json', 'painted/afterfall/npc_ash/rig.json', 'painted/sharp/living/iri_quiet/rig.json', 'afterfall/motion/objects/rig.json', 'living/motion/wonder/rig.json', 'unbound/sets/hero/rig.json'])
      expect(IDLE.test(f), f).toBe(false)
    // A finished web build, when there is one, holds none of them either.
    if (existsSync('dist')) expect((readdirSync('dist', { recursive: true }) as string[]).filter((f) => /\.\w+$/.test(f) && OLD_FIGURES.test(f.replaceAll('\\', '/')))).toEqual([])
    const media = Object.keys((JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')) as { bundle: { resources: Record<string, string> } }).bundle.resources)
    for (const f of media) expect(OLD_FIGURES.test(`${f.replace('../public/', '')}/`), f).toBe(false)
  }) // prettier-ignore
  it('packs every picture and sound of the web build into the desktop program', () => {
    const kept = Object.values((JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')) as { bundle: { resources: Record<string, string> } }).bundle.resources)
      .filter((f) => f.startsWith('media/'))
      .map((f) => f.slice(6))
    const all = (JSON.parse(readFileSync('tools/assets.lock.json', 'utf8')) as { path: string }[]).map((e) => e.path)
    // Lists for the tools. The game never asks for them.
    const lists = ['living/motion.json', 'living/paint.json', 'painted/arsenal.json', 'painted/arsenal.webp', 'painted/index.json']
    for (const f of lists) for (const [name, text] of src) expect(text.includes(f), `${f} in ${name}`).toBe(false)
    const lost = all.filter((f) => /\.(webp|svg|wav|ogg|json)$/.test(f) && !lists.includes(f) && !IDLE.test(f) && !kept.some((k) => f === k || f.startsWith(`${k}/`)))
    expect(lost).toEqual([])
  }) // prettier-ignore
})
