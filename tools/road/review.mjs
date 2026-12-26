import fs from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const sharp = createRequire(resolve('../ArtTools/package.json'))('sharp')
sharp.cache(false)

const out = 'reports/atlas/walk/',
  read = (n) => JSON.parse(fs.readFileSync(out + n + '.json'))
const index = read('index'),
  rows = index.filter((x) => fs.existsSync(out + x.name + '.json')).map((x) => read(x.name))
const bad = rows.filter(
  (r) => r.problems.length || r.missing.length || r.phase !== 'playing' || r.room !== r.tid || r.seen.length < 4,
)
const foes = rows.filter((x) => {
  // The flooded nave keeps its original Unbound creature on the east floor.
  if (/^east\.walk\.\d\.2$/.test(x.name)) return !x.seen.some((t) => /^clip\/ub\.c\d/.test(t))
  return /^rd\.(walk|cloister)\.|^(visitor|move|east)\./.test(x.name) && !x.seen.some((t) => t.includes('returns'))
})
console.log(
  rows.length,
  '/',
  index.length,
  'registered',
  new Set(rows.map((x) => x.room)).size,
  'bad',
  bad.length,
  bad.slice(0, 4).map((x) => x.name),
  'no returns',
  foes.length,
  foes.slice(0, 8).map((r) => r.name),
)
if (!read('overlook').seen.includes('road/quiet.png')) throw Error('Missing embroidered scarf')
const incomplete = index.filter((x) => !fs.existsSync(out + x.name + '.jpg') || !fs.existsSync(out + x.name + '.json'))
const issues = read('issues')
if (incomplete.length || issues.missing.length || issues.errors.length || bad.length || foes.length)
  throw Error('Incomplete room review ' + JSON.stringify({ incomplete, issues, bad: bad.length, foes: foes.length }))
const sections = [
  rows.filter(
    (r) =>
      !r.name.startsWith('move.') &&
      !r.name.startsWith('shaft.') &&
      !r.name.startsWith('rd.') &&
      !r.name.startsWith('visitor.') &&
      !r.name.startsWith('east.'),
  ),
  rows.filter((r) => r.name.startsWith('shaft.')),
  rows.filter((r) => r.name.startsWith('rd.') || r.name.startsWith('visitor.') || r.name.startsWith('east.')),
  rows.filter((r) => r.name.startsWith('move.')),
]
const count = new Set(rows.map((r) => r.room)).size
const html = [
  `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vertical Vania · Room review</title>
<style>
body{background:#10111b;color:#ede3cc;margin:auto;padding:2% 3%;max-width:1800px;font:16px/1.5 system-ui}
h1,h2{font-family:Georgia,serif;font-weight:400;color:#f2d49b}h1{margin:12px 0 6px;font-size:clamp(30px,4vw,52px)}h2{font-size:1.6rem;margin:28px 0 12px}
nav{position:sticky;top:0;z-index:1;padding:12px 0;display:flex;align-items:center;flex-wrap:wrap;gap:.7em;background:#10111bf7;border-bottom:1px solid #5e493d}
input,select{color:inherit;background:#1c1d2d;padding:.55em .8em;border:1px solid #8d7865;border-radius:4px;font:inherit}input{flex:1;min-width:150px}output{font-variant-numeric:tabular-nums;margin-left:auto}
section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,335px),1fr));gap:18px 14px}figure{margin:0}img{width:100%;aspect-ratio:16/9;display:block;object-fit:contain;background:#0d0d12}a{color:#bdd7e9;text-underline-offset:3px}a:focus-visible img,a:hover img{outline:2px solid #f2d49b}figcaption{font:14px/1.5 ui-monospace,monospace;padding:6px 0;overflow-wrap:anywhere}a:focus-visible{outline:2px solid #f2d49b}
[hidden]{display:none}
</style>
<h1>Vertical Vania · Room review</h1>
<p>${rows.length} views across ${count} rooms. Select a picture for the full capture or its name for the texture record.</p>
<nav aria-label="Filter room views">
<input type="search" aria-label="Find room or texture" placeholder="Find a room or texture">
<select aria-label="Collection"><option value="">All views</option><option value="^lesson[.]">Afterfall lessons</option><option value="^living[.]">Living World</option><option value="^ub[.]">Unbound</option><option value="^(shaft|rd|move|visitor|east)[.]|^overlook$">Abyss roads and shafts</option><option value="^visitor[.]">Visitors</option><option value="^move[.]">Warden attacks</option></select>
<output aria-live="polite">${rows.length} views</output></nav>`,
]
let ctr = 0
for (const [k, section] of sections.entries()) {
  html.push(
    '<h2>' +
      [
        'Campaign and expansions',
        'Abyss · shaft stages',
        'Abyss · rooms and outer roads',
        'Wardens · tells and attacks',
      ][k] +
      '</h2><section>',
  )
  for (const { name, room, seen } of section)
    html.push(
      '<figure data-index="' +
        [name, room, ...seen]
          .join(' ')
          .toLowerCase()
          .replaceAll('&', '&amp;')
          .replaceAll('"', '&quot;')
          .replaceAll('<', '&lt;') +
        '"><a href="' +
        name +
        '.jpg"><img loading=lazy src="' +
        name +
        '.jpg" alt="' +
        name +
        '"></a><figcaption><a href="' +
        name +
        '.json">' +
        name +
        '</a></figcaption></figure>',
    )
  html.push('</section>')
  if (process.argv.includes('--skip')) continue
  for (let start = 0; start < section.length; start += 120) {
    const batch = section.slice(start, start + 120)
    const tiles = await Promise.all(
      batch.map(async ({ name }, i) => ({
        input: await sharp(out + name + '.jpg')
          .resize(120, 68)
          .jpeg()
          .toBuffer(),
        left: (i % 10) * 121,
        top: Math.floor(i / 10) * 69,
      })),
    )
    await sharp({
      create: { width: 1210, height: Math.ceil(batch.length / 10) * 69, channels: 3, background: '#0c0d15' },
    })
      .composite(tiles)
      .jpeg({ quality: 88 })
      .toFile('reports/atlas/survey' + ctr + '.jpg')
    console.log(ctr++, batch[0].name, batch.at(-1).name, batch.length)
  }
}
html.push(`<script>
const field=document.querySelector('input'), group=document.querySelector('select')
const sections=[...document.querySelectorAll('section')]
function filter(){
  const text=field.value.trim().toLowerCase(), re=new RegExp(group.value)
  let visible=0
  for(const section of sections){
    let shown=0
    for(const f of section.children){
      const match=re.test(f.querySelector('img').alt)&&f.dataset.index.includes(text)
      f.hidden=!match
      if(match)shown++
    }
    section.hidden=section.previousElementSibling.hidden=!shown
    visible+=shown
  }
  document.querySelector('output').textContent=visible+(visible===1?' view':' views')
}
field.oninput=group.onchange=filter
filter()
</script></html>`)
fs.writeFileSync(out + 'index.html', html.join('\n'))
