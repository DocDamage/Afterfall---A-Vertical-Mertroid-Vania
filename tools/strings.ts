/**
 * Lists every text of the interface with its stable key, for a translator.
 *   node tools/strings.ts [OUT.json]
 * The words of the game live in the source as plain English sentences. This reads the string literals of the interface and
 * of the expansion's words, removes the numbers, and writes `{ key: { text, from } }`. Texts that are put together while the
 * game runs appear as their parts. The exit code is 1 when two different texts share a key.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { D } from '../src/afterfall/kit/rules.ts'
import { D as living } from '../src/living/state.ts'
import { keyOf, template } from '../src/ui/locale.ts'

const files = [
  ...readdirSync('src/ui').filter((f) => f.endsWith('.ts')).map((f) => `src/ui/${f}`), 'src/afterfall/words.ts', 'src/app/app.ts', 'src/app/after.ts', 'src/save/store.ts',
  'src/save/envelope.ts', 'src/save/cloud.ts', 'src/meta/commands.ts', 'src/afterfall/commands.ts', 'src/afterfall/modes.ts',
  'src/app/living.ts', 'src/living/words.ts', 'src/living/hub.ts', 'src/living/commands.ts', 'src/living/complete.ts', 'src/living/state.ts',
] // prettier-ignore
const found: Record<string, { text: string; from: string[] }> = {}
let clashes = 0
function add(text: string, from: string) {
  const s = text.trim()
  // Sentences and names start with a capital or a number and hold letters. Class names, keys and paths do not.
  if (
    !/^[A-Z0-9“‘"'(]/.test(s) ||
    !/[a-z]{2}/.test(s) ||
    (/^[A-Z][A-Za-z]*\d*$/.test(s) === false && !/[ .?!…]/.test(s))
  )
    return
  if (/^(Key[A-Z]|Digit\d|Arrow|F\d+$|DUp|DDown|DLeft|DRight)/.test(s)) return
  const { source } = template(s)
  const k = keyOf(source)
  const e = (found[k] ??= { text: source, from: [] })
  if (e.text !== source) {
    clashes++
    console.log(`Shared key ${k}: "${e.text}" and "${source}"`)
  }
  if (!e.from.includes(from)) e.from.push(from)
}
for (const f of files) {
  const src = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true)
  const visit = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n)) return
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) add(n.text, f)
    else if (ts.isTemplateExpression(n)) {
      add(n.head.text, f)
      for (const s of n.templateSpans) add(s.literal.text, f)
    }
    ts.forEachChild(n, visit)
  }
  visit(src)
}
const walk = (v: unknown): void => {
  if (typeof v === 'string') add(v, 'content.json')
  else if (v && typeof v === 'object') Object.values(v).forEach(walk)
}
walk(D)
walk(living)
const sorted = Object.fromEntries(Object.entries(found).sort((a, b) => a[1].text.localeCompare(b[1].text)))
const out = process.argv[2]
if (out) writeFileSync(out, `${JSON.stringify(sorted, null, 1)}\n`)
console.log(`${Object.keys(sorted).length} texts, ${clashes} shared keys${out ? `, written to ${out}` : ''}.`)
process.exitCode = clashes ? 1 : 0
