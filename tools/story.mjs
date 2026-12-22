// Regenerates src/content/story.json from the approved plan copy. Run only when the plan text changes.
import { readFileSync, writeFileSync } from 'node:fs'
const plan = (f) => readFileSync(new URL('../../Plan/' + f, import.meta.url), 'utf8')
const cat = JSON.parse(plan('catalog.json'))
const art = plan('ART.md')
const sys = plan('SYSTEMS.md')
const out = {}
for (const w of cat.worlds) {
  const s = art.slice(art.indexOf(`### ${w.name} · ${w.title}`)).split('\n### ')[0]
  const q = (k) => new RegExp(`\\*\\*${k}\\*\\* · “([^”]+)”`).exec(s)[1]
  const t = /\*\*Transition\*\* · (.+)/.exec(s)[1].trim()
  const row = new RegExp(`\\| ${w.name.split(' ')[0]} \\| ([^|]+) \\| ([^|]+) \\| ([^|]+) \\|`).exec(sys)
  const alias = { Hidden: 'Reaper', Refraction: 'Refraction', Tidal: 'Tidal', Echo: 'Echo' }[w.name.split(' ')[0]]
  const r = row ?? (alias ? new RegExp(`\\| ${alias} \\| ([^|]+) \\| ([^|]+) \\| ([^|]+) \\|`).exec(sys) : null)
  out[w.id] = {
    arrival: q('Arrival'),
    memory: q('Memory'),
    transition: t,
    phases: r ? r.slice(1, 4).filter((x) => x !== 'None') : [],
  }
}
writeFileSync(new URL('../src/content/story.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
