/**
 * Photographs the pages of the Unbound update in the running game and measures them.
 *   node tools/unbound-pages.ts OUT [--size 1280x720] [--ids arsenal,training] [--set '{"locale":"pseudo"}'] [--new]
 * With --new the pages show a beginner who owns almost nothing.
 */
import { MODES } from '../src/unbound/list.ts'
import { free, ring } from '../tests/unbound/util.ts'
import { photographPages } from './pages.ts'
import { copy } from './photo.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const ids = opt('--ids', '').split(',').filter(Boolean)
const tabs = (page: string, n: number) => Array.from({ length: n }, (_, i): [string, string] => [`${page}-${i}`, `nav.push(ui.${page}(() => {})); for (let i = 0; i < ${i}; i++) nav.top.tab(1)`]) // prettier-ignore
const PAGES: [string, string][] = [
  ...tabs('arsenal', 7),
  ...tabs('training', 5),
  ...tabs('codex', 5),
  ['wardrobe', 'nav.push(ui.wardrobe(() => {}))'],
  ['rooms', 'nav.push(ui.rooms())'],
  ['mural', 'nav.push(ui.mural(0))'],
  ['parcel', 'nav.push(ui.parcel(2))'],
  ['scarf', 'nav.push(ui.scarfHook())'],
  ['den', `nav.push(ui.den('0'))`],
  ['pass', 'nav.push(ui.pass())'],
  ...MODES.map((m): [string, string] => [`mode-${m.id}`, `nav.push(ui.mode('${m.id}'))`]),
  ...[0, 1, 2, 3, 4].map((i): [string, string] => [`settings-${i}`, `nav.push(s.settings(${i}))`]),
  ['pause', 'nav.push(s.pause())'],
  ['board', 'nav.push(app.after.ui.board(() => {}))'],
  ['journal', 'nav.push(s.journal())'],
  ['prepare', `nav.push(s.prepare('campaign'))`],
  ['title', 'app.toTitle()'],
] // prettier-ignore
const G = copy((args.includes('--new') ? free(1) : ring()).G)
await photographPages(PAGES.filter(([n]) => !ids.length || ids.some((i) => n.includes(i))), {
  out: args[0] ?? 'reports/unbound-pages', size: opt('--size', '1280x720').split('x').map(Number) as [number, number], set: JSON.parse(opt('--set', '{}')) as object, G, ui: 'app.free.ui',
}) // prettier-ignore
