/** Canonical JSON: object keys sorted, array order preserved, non-finite numbers rejected. */
export function canonical(v: unknown): string {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v)
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error('Non-finite number in canonical data')
    return JSON.stringify(v)
  }
  if (Array.isArray(v)) return '[' + v.map((x) => canonical(x === undefined ? null : x)).join(',') + ']'
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    return (
      '{' +
      Object.keys(o)
        .filter((k) => o[k] !== undefined)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(o[k]))
        .join(',') +
      '}'
    )
  }
  throw new Error('Unsupported value in canonical data')
}

/** Fast 106-bit non-cryptographic digest for content revisions and replay comparison. */
export function digestText(s: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  let c = 0x9e3779b9
  let d = 0x5f356495
  for (let i = 0; i < s.length; i++) {
    const n = s.charCodeAt(i)
    a = Math.imul(a ^ n, 2654435761)
    b = Math.imul(b ^ n, 1597334677)
    c = Math.imul(c ^ n, 2246822507)
    d = Math.imul(d ^ (n + a), 3266489909)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  c = Math.imul(c ^ (c >>> 16), 2246822507) ^ Math.imul(d ^ (d >>> 13), 3266489909)
  return [a, b, c].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('')
}
export const digest = (v: unknown) => digestText(canonical(v))
