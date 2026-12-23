/**
 * Photographs the expansion's pages, conversations and scenes in the running game and measures them.
 *   node tools/after-pages.ts OUT [--size 1280x720] [--ids board,chat] [--set '{"locale":"pseudo"}']
 * Reports text that leaves its box, buttons outside the picture and pages without a focused control.
 */
import { D } from '../src/afterfall/kit/rules.ts'
import { newDrill } from '../src/afterfall/modes.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { into, rich } from './after-fuzz.ts'
import { photographPages } from './pages.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const out = args[0] ?? 'reports/pages'
const [w, h] = opt('--size', '1280x720').split('x').map(Number) as [number, number]
const set = JSON.parse(opt('--set', '{}')) as object
const ids = opt('--ids', '').split(',').filter(Boolean)

const coming = () => {
  const G = into(5, '', 0)
  Object.assign(G.af!, { lever: true, leg: 0, cycle: 70, legs: ['limbo'] })
  return G
}
const floor = () => {
  const G = newDrill(fullContent(), rich(), { kind: 'world', id: 'clock', run: 'p' })
  G.run!.af!.ch = null
  return G
}
/** Every page by name and the expression that opens it. `ui`, `s`, `app` and `nav` are in reach. */
const PAGES: [string, string][] = [
  ...['bell', 'lever', 'desk', 'workshop', 'training', 'portal', 'map', 'garden', 'clock', 'residence', 'museum', 'research'].map(
    (id): [string, string] => [`place-${id}`, `nav.push(ui.place('${id}', () => {}))`],
  ),
  ['place-music', `(app.audio.start().then(() => (nav.push(ui.place('music', () => {})), app.audio.jukebox.play('station'))).then(() => nav.refresh()))`],
  ['letter', 'nav.push(ui.letter(() => {}))'],
  ['controls', 'nav.push(ui.controls(() => {}))'],
  ['arsenal', 'nav.push(ui.arsenal(() => {}))'],
  ['board', 'nav.push(ui.board(() => {}))'],
  ...D.modes.map((m): [string, string] => [`mode-${m.id}`, `nav.push(ui.mode('${m.id}'))`]),
  ['stats', 'nav.push(ui.stats())'],
  ['archive', 'nav.push(ui.archive(() => {}))'],
  ['pictures', `app.G.af.p.seen = ['mobius', 'garden', 'clock']; app.G.af.notes.push('mobius.0', 'mobius.3', 'garden.1'); nav.push(ui.archive(() => {})); nav.top.tab(2)`],
  ['bestiary', 'nav.push(ui.bestiary(() => {}))'],
  ['stall', 'nav.push(ui.stall())'],
  ...D.bosses.slice(0, 2).map((b): [string, string] => [`hidden-${b.id}`, `nav.push(ui.hidden('${b.id}'))`]),
  ...D.branches.flatMap((b): [string, string][] => [
    [`task-${b.id}`, `nav.push(ui.task('${b.id}'))`],
    [`talk-${b.id}`, `nav.push(ui.talk('${b.id}'))`],
    [`chat-${b.id}`, `nav.push(ui.chat('${b.id}'))`],
    [`memory-${b.id}`, `nav.push(ui.memory('${b.id}'))`],
  ]),
  ['result', `nav.push(ui.result({ mode: 'rush', over: 'won', title: ${JSON.stringify(D.modes.find((m) => m.id === 'rush')!.title)}, ticks: 81234, wall: 700000, hits: 3, split: [9000, 21000, 40000, 60000, 81234], score: [], seed: 5, day: '2026-12-22', official: false, assisted: false, best: true, loop: 0, marathon: false }))`],
  ...[0, 1, 2, 3, 4].map((i): [string, string] => [`settings-${i}`, `nav.push(s.settings(${i}))`]),
  ['pause', 'nav.push(s.pause())'],
  ['forge', 'nav.push(s.forge())'],
  ['loadout', 'nav.push(s.loadout(() => {}))'],
  ['journal', 'nav.push(s.journal())'],
  ['prepare', `nav.push(s.prepare('campaign'))`],
  ['prepare-quantum', `nav.push(s.prepare('quantum'))`],
  ['slots', 'nav.push(s.slots())'],
  ['copies', 'nav.push(s.copies(1))'],
  ['cloud', 'nav.push(s.cloud())'],
  // In a Sanctuary with an event on its way, in a floor with a law, and in practice.
  ['pause-event', `(app.G = ${JSON.stringify(coming())}, nav.push(s.pause()))`],
  ['bell-event', `(app.G = ${JSON.stringify(coming())}, nav.push(s.bell()))`],
  ['pause-floor', `(app.G = ${JSON.stringify(floor())}, nav.push(s.pause()))`],
  ['practice', `(app.apart = ${JSON.stringify(newDrill(fullContent(), rich(), { kind: 'boss', id: 'hidden.cathedral', run: 'p' }))}, app.where = 'drill', nav.push(s.pause()))`],
  ['title', 'app.toTitle()'],
] // prettier-ignore

const G = into(8, 'station', 0)
G.profile = { ...G.profile, bestDepth: Math.max(G.profile.bestDepth, 1200), quantum: true }
await photographPages(
  PAGES.filter(([n]) => !ids.length || ids.some((i) => n.includes(i))),
  { out, size: [w, h], set, G },
)
