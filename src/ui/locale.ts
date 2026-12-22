/**
 * Translation layer of the interface. Every text passes through `tr` when an element is built.
 * The English sentence, with its numbers taken out, is the source of a message, and its stable key is derived from it by
 * `keyOf`. `tools/strings.ts` lists every key. A language is one JSON file of `{ key: text }` where `{0}` marks a number and
 * plural forms may be given as `{ one, few, many, other }`.
 */
export type Message = string | Partial<Record<Intl.LDMLPluralRule, string>>
export type Catalog = Record<string, Message>
export type LocaleId = 'en' | 'pseudo' | 'mirror'

const NUMBER = /\d[\d,.]*\d|\d/g
/** Numbers never belong to a message. They are taken out and put back by position. */
export function template(text: string): { source: string; args: string[] } {
  const args: string[] = []
  const source = text.replace(NUMBER, (n) => `{${args.push(n) - 1}}`)
  return { source, args }
}
export function keyOf(source: string): string {
  let h = 2166136261
  for (let i = 0; i < source.length; i++) h = Math.imul(h ^ source.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}
const WIDE: Record<string, string> = {
  a: 'á', b: 'ƀ', c: 'ç', d: 'ð', e: 'é', f: 'ƒ', g: 'ğ', h: 'ħ', i: 'í', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ', n: 'ñ', o: 'ó', p: 'þ', q: 'ɋ', r: 'ŕ', s: 'š',
  t: 'ţ', u: 'ú', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž', A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Î', J: 'Ĵ', K: 'Ķ', L: 'Ļ',
  M: 'Ṁ', N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Û', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
} // prettier-ignore
/** Accented and two fifths longer, so a missing key or a tight box is easy to see. */
export function pseudo(text: string): string {
  const letters = text.replace(/[^A-Za-z]/g, '').length
  if (letters < 2) return text
  const long = text.replace(/[A-Za-z]/g, (c) => WIDE[c] ?? c)
  // Short groups, so that the filling breaks into lines like words do.
  return `${long}${'~'.repeat(Math.ceil(letters * 0.4)).replace(/~{6}(?=~)/g, '$& ')}`
}

let id: LocaleId = 'en'
let book: Catalog = {}
let plurals = new Intl.PluralRules('en')
let numbers = new Intl.NumberFormat('en-US')
export const direction = () => (id === 'mirror' ? 'rtl' : 'ltr')
/** Chooses a language. Only reviewed catalogs may be listed in the settings. */
export function setLocale(next: LocaleId, catalog: Catalog = {}, tag = 'en-US') {
  id = next
  book = catalog
  plurals = new Intl.PluralRules(tag)
  numbers = new Intl.NumberFormat(tag)
}
export const formatNumber = (n: number) => numbers.format(Math.round(n))
export function tr(text: string): string {
  // A shared code is the same in every language.
  if (/^AF1-/.test(text)) return text
  if (id === 'pseudo') return pseudo(text)
  if (id === 'en' || !/[A-Za-z]/.test(text)) return text
  // The isolate marks make the browser lay the sentence out from the right, as it would a real right-to-left text.
  if (id === 'mirror') return `\u202e${text}\u202c`
  const { source, args } = template(text)
  const m = book[keyOf(source)]
  if (m === undefined) return text
  const form = typeof m === 'string' ? m : (m[plurals.select(Number((args[0] ?? '0').replace(/,/g, '')))] ?? m.other ?? source)
  return form.replace(/\{(\d+)\}/g, (_, i: string) => args[Number(i)] ?? '')
} // prettier-ignore
