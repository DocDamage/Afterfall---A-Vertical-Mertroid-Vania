/** First row of each circle. The kit measures the same numbers. */
export const starts = [0, 600, 1200, 1800, 2450, 3100, 3800, 4500, 5250]
import type {
  Act, Block, Channel, Cond, Field, Guest, Harm, Loot, Motion, Piece, Prize, Sign, Stage, Switch, Zone,
} from './types.ts' // prettier-ignore

type More<T, K extends keyof T> = Partial<Omit<T, K>>
export const zone = (x0: number, y0: number, x1: number, y1: number): Zone => ({ x0, y0, x1, y1 })

/** Drawing board for one stage. Heights count upward from its floor, sideways from the middle of the shaft. */
export class Plan {
  readonly s: Stage
  constructor(
    id: string,
    c: number,
    rows: readonly [number, number],
    text: { name: string; goal: string; tip: string },
    more: Partial<Stage> = {},
  ) {
    this.s = {
      id, c, first: (starts[c] ?? 0) + rows[0], last: (starts[c] ?? 0) + rows[1], seal: false, half: 14, ...text, top: 5 * (rows[1] - rows[0]),
      pieces: [], blocks: [], channels: [], switches: [], fields: [], harms: [], loot: [], hooks: [], foes: [], folk: [], signs: [], win: { all: [] },
      grip: false, mark: '', way: [], ...more,
    } // prettier-ignore
    // The floor is always the first piece. The engine opens its middle when the stage is solved.
    this.piece(0, 0, 2 * this.s.half, { mat: 'gate', look: 'gate' })
  }
  get top() {
    return this.s.top
  }
  // Channels
  channel(c: Channel): number {
    return this.s.channels.push(c) - 1
  }
  swing(every: number, o: { push?: number; damp?: number; max?: number } = {}) {
    return this.channel({ k: 'swing', every, push: o.push ?? 0.95, damp: o.damp ?? 0.035, max: o.max ?? 1.1 })
  }
  lever(rate = 120, o: { n?: number; at?: number; back?: number } = {}) {
    return this.channel({ k: 'lever', n: o.n ?? 2, rate, ...(o.at === undefined ? {} : { at: o.at }), ...(o.back ? { back: o.back } : {}) }) // prettier-ignore
  }
  clock(every: number, at = 0, o: { wave?: 'sin' | 'ramp'; stop?: Cond } = {}) {
    return this.channel({ k: 'clock', every, at, ...o })
  }
  load(on: number[], o: Partial<Extract<Channel, { k: 'load' }>> = {}) {
    return this.channel({ k: 'load', on, rate: 90, fall: 150, ...o })
  }
  run(ticks: number, o: { from?: Cond[]; zone?: Zone; hold?: Cond } = {}) {
    return this.channel({ k: 'run', ticks, ...o })
  }
  fact(id: string) {
    return this.channel({ k: 'fact', id })
  }
  order(n: number) {
    return this.channel({ k: 'order', n })
  }
  // Things
  piece(x: number, y: number, w: number, o: More<Piece, 'x' | 'y' | 'w'> = {}): number {
    const mat = o.mat ?? (o.move || o.when || o.crumble ? 'arch' : 'stone')
    return this.s.pieces.push({ x, y, w, look: 'stone', ...o, mat }) - 1
  }
  /** Solid rock between two corners. */
  rock(x0: number, y0: number, x1: number, y1: number, o: More<Block, 'x0' | 'y0' | 'x1' | 'y1'> = {}) {
    return this.s.blocks.push({ x0, y0, x1, y1, look: 'rock', ...o }) - 1
  }
  /** A thin door that stands while its condition holds. */
  door(x: number, y0: number, y1: number, when: Cond[], look = 'door') {
    return this.rock(x - 0.5, y0, x + 0.5, y1, { look, when })
  }
  /** A shelf that reaches from one wall to the other, with openings. */
  deck(y: number, gaps: readonly (readonly [number, number])[] = [], o: More<Piece, 'x' | 'y' | 'w'> = {}): number[] {
    const out: number[] = []
    let x = -this.s.half
    for (const [a, b] of [...gaps, [this.s.half, this.s.half] as const]) {
      if (a - x > 0.3) out.push(this.piece((x + a) / 2, y, a - x, { mat: 'rest', look: 'deck', ...o }))
      x = b
    }
    return out
  }
  cp(x: number, y: number, w: number, o: More<Piece, 'x' | 'y' | 'w'> = {}) {
    return this.piece(x, y, w, { cp: true, look: 'rest', mat: 'rest', ...o })
  }
  hang(ch: number, x: number, y: number, w: number, arc: number, o: More<Piece, 'x' | 'y' | 'w'> = {}) {
    return this.piece(x, y, w, { look: 'cradle', ...o, move: [{ ch, arc }, ...(o.move ?? [])] })
  }
  slide(ch: number, x: number, y: number, w: number, dx: number, dy: number, o: More<Piece, 'x' | 'y' | 'w'> = {}) {
    return this.piece(x, y, w, { look: 'cart', ...o, move: [{ ch, dx, dy }, ...(o.move ?? [])] })
  }
  switch(
    x: number,
    y: number,
    ch: number,
    act: Act,
    look: string,
    o: More<Switch, 'x' | 'y' | 'ch' | 'act' | 'look'> = {},
  ) {
    return this.s.switches.push({ x, y, ch, act, look, r: 1.1, n: 0, ...o }) - 1
  }
  wind(box: Zone, vx: number, vy: number, o: More<Field, 'k' | 'box' | 'vx' | 'vy'> = {}) {
    this.s.fields.push({ k: 'wind', box, vx, vy, ...o })
  }
  water(box: Zone, o: More<Field, 'k' | 'box'> = {}) {
    this.s.fields.push({ k: 'water', box, vx: 0, vy: 0, ...o })
  }
  flip(box: Zone, when?: Cond[]) {
    this.s.fields.push({ k: 'flip', box, vx: 0, vy: 0, ...(when ? { when } : {}) })
  }
  harm(
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    look: string,
    o: More<Harm, 'id' | 'x' | 'y' | 'w' | 'h' | 'look'> = {},
  ) {
    this.s.harms.push({ id, x, y, w, h, look, ...o })
  }
  loot(k: Prize, x: number, y: number, n = 1, o: More<Loot, 'x' | 'y' | 'k' | 'n'> = {}) {
    return this.s.loot.push({ k, x, y, n, ...o }) - 1
  }
  hook(x: number, y: number, o: { on?: number; when?: Cond[] } = {}) {
    this.s.hooks.push({ x, y, ...o })
  }
  foe(kind: string, x: number, on: number, o: More<Guest, 'kind' | 'x' | 'on'> = {}) {
    this.s.foes.push({ kind, x, on, ...o })
  }
  folk(x: number, y: number, id: string, look: string, when?: Cond[]) {
    this.s.folk.push({ x, y, id, look, ...(when ? { when } : {}) })
  }
  sign(x: number, y: number, text: string, look: Sign['look']) {
    this.s.signs.push({ x, y, text, look })
  }
  /** Carries anybody who stands on it from one height to another and comes back. */
  lift(x: number, y0: number, y1: number, w = 3.4, o: { ticks?: number; look?: string; when?: Cond[] } = {}) {
    const i = this.s.pieces.length
    const ch = this.load([i], {
      rate: o.ticks ?? Math.round((y1 - y0) * 14),
      fall: Math.round((y1 - y0) * 12),
      linger: 30,
    })
    this.slide(ch, x, y0, w, 0, y1 - y0, { look: o.look ?? 'lift', ...(o.when ? { when: o.when } : {}) })
    return i
  }
  /** Steps that can be climbed without any machine. */
  steps(x0: number, x1: number, y0: number, y1: number, w = 3.4, rise = 2.9): number[] {
    const n = Math.max(1, Math.ceil((y1 - y0) / rise) - 1)
    return Array.from({ length: n }, (_, k) => this.piece(k % 2 ? x1 : x0, y0 + ((k + 1) * (y1 - y0)) / (n + 1), w))
  }
  /** A pit whose thorns only cost the way back to the last checkpoint. */
  pit(id: string, x0: number, x1: number, y: number, look = 'thorn', h = 1) {
    this.harm(id, (x0 + x1) / 2, y + h / 2, x1 - x0, h, look, { back: true })
  }
  /** The floor opens as soon as all of this holds. */
  win(all: Cond[], at?: Zone) {
    this.s.win = { all, ...(at ? { in: at } : {}) }
    return this
  }
  /** Way that the proving tool takes: `p3` stands on a piece, `s1` strikes a switch, `c2>0.9` waits for a channel. */
  way(...steps: string[]) {
    this.s.way.push(steps)
    return this
  }
}
export const swing = (ch: number, arc: number): Motion[] => [{ ch, arc }]

export const NAMES = [
  'limbo',
  'lust',
  'gluttony',
  'greed',
  'wrath',
  'heresy',
  'violence',
  'fraud',
  'treachery',
] as const
/** Somebody with a story. Whoever met them well one circle earlier has left something here. */
export function pilgrim(p: Plan, c: number, x: number, y: number) {
  p.folk(x, y, `${NAMES[c]!}.pilgrim`, `pilgrim${c}`)
  if (!c) return
  const f = p.fact(`${NAMES[c - 1]!}.pilgrim`)
  p.loot('shard', x + 1.8, y + 1.2, 2, { when: [[f, 1, 1]] })
}
/** Way into the hidden room of a circle. */
export const den = (p: Plan, c: number, x: number, y: number) => p.folk(x, y, `door.hidden.${NAMES[c]!}`, 'door')

/** Turns a finished plan upside down. What fell now rises, and the porch lies at the bottom. */
export function turned(s: Stage): Stage {
  const H = s.top
  const box = (z: Zone): Zone => ({ x0: z.x0, x1: z.x1, y0: H - z.y1, y1: H - z.y0 })
  const move = (m: Motion[] | undefined): { move?: Motion[] } =>
    m ? { move: m.map((q) => ('arc' in q ? { ...q, up: !q.up } : { ...q, dy: -(q.dy ?? 0) })) } : {}
  const lift = <T extends { y: number; on?: number }>(q: T): T => ({ ...q, y: q.on === undefined ? H - q.y : -q.y })
  return {
    ...s,
    g: -1,
    pieces: s.pieces.map((p) => ({ ...p, y: H - p.y, ...move(p.move) })),
    blocks: s.blocks.map((b) => ({ ...b, y0: H - b.y1, y1: H - b.y0 })),
    channels: s.channels.map((c) => (c.k === 'run' && c.zone ? { ...c, zone: box(c.zone) } : c)),
    switches: s.switches.map(lift),
    fields: s.fields.map((f) => ({
      ...f,
      box: box(f.box),
      vy: -f.vy,
      ...(f.rise ? { rise: { ...f.rise, dy: -f.rise.dy } } : {}),
    })),
    harms: s.harms.map((h) => ({ ...h, y: H - h.y, ...move(h.move) })),
    loot: s.loot.map(lift),
    hooks: s.hooks.map(lift),
    folk: s.folk.map((q) => ({ ...q, y: H - q.y })),
    signs: s.signs.map((q) => ({ ...q, y: H - q.y })),
    win: { all: s.win.all, ...(s.win.in ? { in: box(s.win.in) } : {}) },
    way: s.way.map((w) =>
      w.map((q) => (q[0] === '@' ? `@${q.slice(1).split(',')[0]},${H - Number(q.split(',')[1])}` : q)),
    ),
  }
}
