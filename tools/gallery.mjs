// Keep the historical capture set separate from the campaign screenshots in the README.
//   node tools/gallery.mjs [group …]        groups: iri arms moves forms people creatures bosses places pages
// Each entry names the picture of a capture tool and the file it becomes.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'

const OUT = 'reports/gallery/legacy'
const TMP = 'reports/gallery'
/** `near`: world units around Iri, cut from a 1920 by 1080 picture. */
const U = (only, near = 0) => [
  'tools/unbound-capture.ts',
  '--only',
  only,
  ...(near ? ['--near', String(near)] : ['--big']),
]
const A = (only) => ['tools/after-capture.ts', '--only', only]
const L = (only) => ['tools/living-capture.ts', '--only', only, '--big']
const P = ['tools/unbound-pages.ts']
const GROUPS = {
  iri: [
    [U('walk', 7), { 'walk-idle': 'iri-standing', 'walk-run-b': 'iri-running', 'walk-rise': 'iri-jumping', 'walk-dash': 'iri-dashing', 'walk-roll-b': 'iri-rolling', 'walk-swing': 'iri-swinging', 'walk-climb': 'iri-climbing', 'walk-parry': 'iri-parrying' }, false],
    [U('arms'), { 'arm-spear-0': 'gameplay-scale' }],
    [L('iri'), { 'iri-sit': 'iri-sitting', 'iri-journal': 'iri-writing', 'iri-play': 'iri-flute' }],
  ],
  arms: [
    [U('arms', 8), { 'arm-scythe-5': 'weapon-scythe-heavy', 'arm-fangs-0': 'weapon-fangs', 'arm-greatsword-5': 'weapon-greatsword', 'arm-razor-0': 'weapon-razor', 'arm-unwritten-5': 'secret-unwritten', 'arm-leviathan-12': 'secret-leviathan-launcher', 'arm-zero-5': 'secret-zero', 'arm-labyrinth-0': 'secret-labyrinth' }],
    [U('arms', 12), { 'arm-scarf-24': 'super-scarf', 'arm-spear-24': 'super-spear', 'arm-bells-24': 'super-bells', 'arm-letter-24': 'super-letter', 'arm-fangs-24': 'super-fangs' }],
  ],
  moves: [[U('moves', 8), { 'move-0-1': 'technique-scarf-swing', 'move-3-1': 'technique-ceiling', 'move-5-1': 'technique-weapon-surf', 'move-6-1': 'technique-meteor', 'move-9-1': 'technique-soul-skating', 'move-11-0': 'technique-chain-blink', 'move-15-1': 'technique-parachute' }]],
  forms: [
    [U('forms', 8), { 'form-wrath-idle': 'form-wrath', 'form-envy-cut': 'form-envy', 'form-sloth-idle': 'form-sloth', 'form-unbound-idle': 'form-unbound' }],
    [U('judge'), { 'judge-pride-1': 'judgement-pride', 'judge-unbound-1': 'judgement-unbound' }],
  ],
  people: [
    [L('meet'), { 'meet-mothcity': 'encounter-moth-city', 'meet-truce': 'encounter-truce' }],
    [L('hub'), { 'hub-1': 'station-evening', 'hub-2': 'station-people', 'hub-3': 'station-market' }],
    [A('event'), { 'event-hunt': 'event-hunter' }],
    [A('scene'), { 'scene-opening-3': 'cinematic-opening', 'scene-chorus-1': 'cinematic-tea-table', 'scene-letter-2': 'cinematic-letter' }],
    [['tools/after-pages.ts'], { 'chat-ash': 'conversation' }],
  ],
  creatures: [[[...U('foes'), '--ids', '0,13,18,22,42,54,58,78,79,86,96,103,105,106,111'], { 'foe-000': 'creature-forgotten-knight', 'foe-013': 'creature-hunger-worm', 'foe-022': 'creature-gilded-archer', 'foe-042': 'creature-mirror-assassin', 'foe-054': 'creature-prism-crab', 'foe-078': 'miniboss-last-philosopher', 'foe-079': 'miniboss-keeper-of-the-unsent', 'foe-086': 'miniboss-siege-barge', 'foe-096': 'hunter-hollow-magistrate', 'foe-103': 'hunter-false-iri', 'foe-105': 'legendary-moonlit-kirin', 'foe-106': 'legendary-orchid-phoenix', 'foe-111': 'legendary-scarlet-griffin' }]],
  bosses: [[U('bosses'), { 'boss-02-0': 'guardian-bloated-maw', 'boss-03-0': 'guardian-aurum', 'boss-03-1': 'guardian-aurum-evolved', 'boss-07-0': 'guardian-glass-sovereign', 'boss-10-0': 'guardian-mirror-warden', 'boss-15-0': 'guardian-bell-that-walks', 'boss-18-1': 'guardian-unborn-king-evolved', 'boss-20-0': 'guardian-ninth-reflection' }]],
  places: [
    [U('rooms'), { 'room-00-run': 'route-limbo', 'room-03-a': 'route-greed', 'room-05-under': 'chamber-heresy', 'room-08-b': 'route-treachery' }],
    [U('annex'), { 'annex-bellspring': 'annex-submerged-city', 'annex-lake': 'annex-choir-below', 'annex-glass': 'annex-honest-mirror' }],
    [U('air'), { 'air-1': 'weather-wind' }],
    [U('home'), { 'home-full': 'home-furnished', 'home-dye': 'home-dyed-coat' }],
    [A('world'), { 'world-mobius': 'quantum-mobius', 'world-garden': 'quantum-garden' }],
  ],
  pages: [[P, { 'arsenal-0': 'page-arsenal', 'arsenal-2': 'page-pairings', 'arsenal-3': 'page-traversal', 'training-1': 'page-training', 'codex-0': 'page-codex', 'codex-2': 'page-codex-places', wardrobe: 'page-wardrobe', journal: 'page-journal', board: 'page-board', pause: 'page-pause', 'settings-0': 'page-settings', title: 'page-title' }]],
} // prettier-ignore

const groups = process.argv.slice(2)
const jobs = Object.entries(GROUPS)
  .filter(([k]) => !groups.length || groups.includes(k))
  .flatMap(([k, list]) => list.map((j, i) => [`${TMP}/${k}-${i}`, ...j]))
mkdirSync(OUT, { recursive: true })
const missing = []
async function run([dir, [tool, ...args], names, filter = true]) {
  const ids = Object.keys(names)
  const pick = filter && ids.length && !args.includes('--ids') ? ['--ids', ids.join(',')] : []
  const text = await new Promise((done) => {
    const p = spawn(process.execPath, [tool, dir, ...args, ...pick])
    let t = ''
    p.stdout.on('data', (d) => (t += d))
    p.stderr.on('data', (d) => (t += d))
    p.on('close', (code) => done(`${t.trim()}${code ? ` (exit ${code})` : ''}`))
  })
  for (const [from, to] of Object.entries(names)) {
    const f = `${dir}/${from}.jpg`
    if (existsSync(f)) copyFileSync(f, `${OUT}/${to}.jpg`)
    else missing.push(from)
  }
  console.log(`${dir}: ${text.split('\n').slice(-3).join(' | ').slice(0, 400)}`)
}
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await run(jobs.shift()) })) // prettier-ignore
if (missing.length) console.log(`No picture: ${missing.join(', ')}`)
