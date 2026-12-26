/**
 * The forty pieces of the soundtrack in public/ost: twenty of “Crimson Nocturne” (c) and twenty of “The Haunted Manor” (m).
 * Tempo, key, loudness and marks were measured from the files, so tempo and key are estimates.
 */
export interface Track {
  title: string
  /** Length in seconds. */
  sec: number
  bpm: number
  key: Key
  /** Integrated loudness in LUFS. */
  lufs: number
  /** First sound, first full bar, and the point where the piece starts to end. */
  in: number
  hot: number
  out: number
}
/** Steps on the circle of fifths. A minor key shares the place of its major key. */
export const WHEEL = { Am: 0, C: 0, Em: 1, G: 1, Bm: 2, D: 2, 'F#m': 3, A: 3, 'C#m': 4, E: 4, 'G#m': 5, 'Ebm': 6, Bbm: 7, Fm: 8, Cm: 9, Eb: 9, Gm: 10, Bb: 10, Dm: 11, F: 11 } as const // prettier-ignore
export type Key = keyof typeof WHEEL
/** How far two keys lie apart: 0 shares every note, 1 all but one, 6 is as strange as it gets. */
export function apart(a: Key, b: Key) {
  const d = Math.abs(WHEEL[a] - WHEEL[b])
  return Math.min(d, 12 - d)
}
const rows = {
  c01: ['Crimson Nocturne', 204.8, 79, 'Em', -13.1, 1.17, 14.6, 204],
  c02: ['Moonlit Waltz', 199.8, 136, 'Gm', -11.6, 0.81, 24, 187],
  c03: ['Garden of Thorns', 174.8, 129.25, 'Em', -12, 0.7, 39.37, 173],
  c04: ['Midnight Bazaar', 174, 132.5, 'F', -11.6, 0.99, 41.24, 173],
  c05: ['Whispers in Velvet', 204.8, 64.5, 'Dm', -11.7, 0.94, 32.39, 204],
  c06: ['Blood Rain Sonata', 204.4, 112.25, 'Am', -13.3, 0, 72.42, 193],
  c07: ['The Black Tome', 202.4, 98.5, 'Em', -13.5, 0, 61.13, 200],
  c08: ['Roses Beneath the Moon', 194.4, 93, 'Em', -12.1, 0.65, 46.3, 193],
  c09: ['Tiny Bat Butler', 122.6, 143.5, 'Am', -14.7, 0, 23.12, 121],
  c10: ['Candlelight Curiosities', 218.3, 129.25, 'Em', -13.2, 0, 67.33, 212],
  c11: ['Dance of the Crimson Blades', 198, 139.75, 'Em', -11.3, 0.63, 21.05, 197],
  c12: ['The Hollow Count', 199.4, 130.75, 'Em', -12.3, 0, 14.07, 198],
  c13: ['Cathedral of Echoes', 167.5, 123, 'Em', -12.7, 0.86, 31.06, 166],
  c14: ['The Crimson Depths', 209.7, 93, 'Dm', -11.8, 0, 20.08, 209],
  c15: ['The Eternal Queen', 187.2, 132.5, 'Em', -10.4, 0.4, 41.22, 186],
  c16: ['Ashes of the Ballroom', 218.3, 129.25, 'Fm', -12.2, 0.92, 45.23, 217],
  c17: ['Dawn Beyond the Castle', 174.4, 137.75, 'F', -11.6, 1.22, 12.41, 170],
  c18: ['The Endless Night', 229.4, 80.75, 'Em', -11.9, 0, 38.1, 228],
  c19: ['Elegy of the Damned', 159.6, 161.5, 'Em', -12.2, 0, 36.2, 158],
  c20: ['The Blood Moon King', 173.4, 94, 'Em', -11.9, 0.67, 19.25, 172],
  m01: ['The Haunted Manor', 128.5, 96.5, 'Cm', -13.2, 0, 16.29, 123],
  m02: ['The Invitation', 104.4, 120, 'Cm', -12.6, 0, 93.18, 103],
  m03: ['Behind the Iron Gates', 83.2, 120.25, 'Em', -12.5, 0, 69.4, 82],
  m04: ['Whispers Between Pages', 165, 75, 'C#m', -14, 0, 23.21, 164],
  m05: ['Footsteps Upstairs', 159.8, 143.5, 'C', -12.3, 0, 7.05, 155],
  m06: ['Moonlight Through Broken Glass', 182.1, 66.25, 'F', -13.6, 1.67, 27.64, 181],
  m07: ['The Locked Chamber', 174.8, 98.5, 'C', -11.8, 1.15, 60.41, 174],
  m08: ['Behind the Walls', 189.4, 120.25, 'Dm', -12.3, 0, 10.37, 188],
  m09: ['The Nervous Caretaker', 78.1, 120.25, 'Em', -12.7, 0, 12.1, 77],
  m10: ['Curiosities & Relics', 239.4, 84.75, 'C', -14.4, 1.17, 23.19, 236],
  m11: ['Something Is Watching', 167.2, 90, 'Em', -12.5, 0, 28.51, 166],
  m12: ['The Weeping Widow', 163.4, 116, 'A', -11, 0, 15.09, 162],
  m13: ['The Forgotten Attic', 124.6, 114.75, 'D', -12.9, 1.07, 19.2, 123],
  m14: ['Beneath the Manor', 74.9, 129.25, 'C', -14, 0, 21.35, 73],
  m15: ['The Master of Shadows', 178, 123, 'Dm', -12.1, 0, 9.29, 177],
  m16: ['Her Last Letter', 159.2, 139.75, 'Dm', -12.6, 0.99, 79.29, 158],
  m17: ['The Morning After', 189.8, 132.5, 'Bb', -11.6, 1.67, 43.43, 185],
  m18: ['Forever Trapped', 174.3, 123.25, 'C', -11.3, 1.19, 13.31, 173],
  m19: ['Echoes of the Manor', 154, 114.75, 'Cm', -14.8, 0, 74.32, 151],
  m20: ['The House Itself', 147.6, 93, 'Dm', -11.6, 1.11, 31.36, 146],
} as const satisfies Record<string, readonly [string, number, number, Key, number, number, number, number]> // prettier-ignore
export type TrackId = keyof typeof rows
export const TRACKS = Object.fromEntries(
  Object.entries(rows).map(([id, [title, sec, bpm, key, lufs, start, hot, out]]) => [id, { title, sec, bpm, key, lufs, in: start, hot, out }]),
) as Record<TrackId, Track> // prettier-ignore
