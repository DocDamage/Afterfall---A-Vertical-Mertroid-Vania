/** xorshift32 with the 13/17/5 triple. Zero seeds are replaced with one. */
export const seedOf = (n: number) => n >>> 0 || 1
export function next(state: number): number {
  let x = state >>> 0
  x ^= x << 13
  x >>>= 0
  x ^= x >>> 17
  x ^= x << 5
  return x >>> 0
}
/** Fisher-Yates from the last index down to one; returns the shuffled copy. */
export function shuffle<T>(xs: readonly T[], seed: number): T[] {
  const a = [...xs]
  let s = seedOf(seed)
  for (let i = a.length - 1; i > 0; i--) {
    s = next(s)
    const j = Math.floor((s / 4294967296) * (i + 1))
    const t = a[i]!
    a[i] = a[j]!
    a[j] = t
  }
  return a
}
