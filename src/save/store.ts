import type { Content } from '../content/load.ts'
import { mendSettings, type Settings } from '../app/settings.ts'
import { newKeep } from '../afterfall/state.ts'
import { newProfile } from '../meta/profile.ts'
import type { Profile, Run } from '../sim/types.ts'
import { older, stampOf, StaleError, type Backend, type Stamp } from './backend.ts'
import {
  library, open, schemaOf, seal, type Envelope, type Library, type Lineage, type Opened, type Payload, type SlotId,
} from './envelope.ts' // prettier-ignore

export type SlotState =
  | { status: 'empty'; notes: string[] }
  | { status: 'ok'; env: Envelope; notes: string[]; stranded: boolean }
  | { status: 'damaged'; notes: string[]; text: string }
  | { status: 'newer'; notes: string[]; text: string }

export interface Receipt { commit: number; at: string } // prettier-ignore

/** True for a game version before the given one of the first main line. */
const early = (v: string, minor: number) => {
  const [a = 0, b = 0] = v.split('.').map(Number)
  return a < 1 || (a === 1 && b < minor)
}

/** Single writer for the three slots. Writes run in order and only the newest waiting autosave is kept. */
export class Store {
  readonly backend: Backend
  private lib: Content | Library
  private version: string
  private stamps = new Map<SlotId, Stamp>()
  private chain: Promise<unknown> = Promise.resolve()
  private lines = new Map<SlotId, Lineage>()
  /** Untouched text of a format 2 save that has not been copied to its own place yet. */
  private originals = new Map<SlotId, string>()
  /** The same for a save from before the Unbound update. */
  private priors = new Map<SlotId, string>()
  /** The same for a save from before the Abyss update. */
  private depths = new Map<SlotId, string>()
  private shots = new Map<SlotId, number>()
  /** Seconds between two rotating snapshots. */
  snapEvery = 600
  private waiting = new Map<SlotId, { payload: Payload; done: ((r: Receipt | Error) => void)[] }>()
  constructor(backend: Backend, content: Content | Library, version: string) {
    this.backend = backend
    this.lib = content
    this.version = version
  }
  setContent(lib: Content | Library) {
    this.lib = lib
  }
  /** Format 3 is only written by a build that has the expansion. */
  private get after() {
    return library(this.lib).full !== null
  }
  private rev(payload: Payload) {
    const { plain, full } = library(this.lib)
    return payload.run?.rev ?? (full ?? plain).revision
  }
  stamp(slot: SlotId) {
    return this.stamps.get(slot) ?? null
  }

  /** Picks the newest valid copy and repairs the slot when that copy was not the primary. */
  async load(slot: SlotId): Promise<SlotState> {
    const c = await this.backend.read(slot)
    const found: { at: 'primary' | 'backup' | 'temp'; r: Extract<Opened, { ok: true }>; text: string }[] = []
    const notes: string[] = []
    let broken = ''
    let newer = ''
    for (const at of ['primary', 'backup', 'temp'] as const) {
      const text = c[at]
      if (!text) continue
      const r = await open(text, this.lib, slot)
      if (r.ok) found.push({ at, r, text })
      else if (r.kind === 'newer') newer ||= text
      else if (at === 'primary') {
        broken = text
        notes.push(r.why)
      }
    }
    if (newer) return { status: 'newer', notes: ['This slot was saved by a newer version of the game.'], text: newer }
    const rank = { primary: 2, backup: 1, temp: 0 }
    const st = (e: Envelope): Stamp => ({ generation: e.slotGeneration, commit: e.commitNumber })
    found.sort((a, b) =>
      older(st(a.r.env), st(b.r.env)) ? 1 : older(st(b.r.env), st(a.r.env)) ? -1 : rank[b.at] - rank[a.at],
    )
    let best = found[0]
    if (!best && broken && this.after) {
      // Last resort: the newest of three older snapshots that still verifies.
      for (const s of await this.snapshots(slot)) {
        const r = await open(s.text, this.lib, slot)
        if (!r.ok) continue
        best = { at: 'backup', r, text: s.text }
        break
      }
    }
    if (!best) {
      if (!broken) return { status: 'empty', notes }
      await this.backend.quarantine(slot, broken)
      return { status: 'damaged', notes, text: broken }
    }
    if (broken) await this.backend.quarantine(slot, broken)
    if (best.at !== 'primary') {
      notes.push(
        best.at === 'temp'
          ? 'An interrupted save was completed.'
          : 'The latest save was damaged. The previous one was restored.',
      )
      await this.backend.replace(slot, best.text)
    }
    notes.push(...best.r.notes)
    const env = { ...best.r.env, slot }
    this.stamps.set(slot, st(env))
    if (env.lineage) this.lines.set(slot, env.lineage)
    if (this.after && best.r.from === 2) {
      this.originals.set(slot, best.text)
      notes.push('This save is from before Afterfall. An exact copy of it is kept.')
    }
    // This version also writes the older formats for a story without the update, so the format alone proves nothing.
    if (library(this.lib).unbound && (env.schema === 3 || env.schema === 4) && early(env.gameVersion, 3)) {
      this.priors.set(slot, best.text)
      notes.push('This save is from before the Unbound update. An exact copy of it is kept.')
    } else if (library(this.lib).abyss && env.schema === 5 && early(env.gameVersion, 4)) {
      this.depths.set(slot, best.text)
      notes.push('This save is from before the Abyss update. An exact copy of it is kept.')
    }
    return { status: 'ok', env, notes, stranded: best.r.stranded }
  }

  private async put(slot: SlotId, payload: Payload, check = false): Promise<Receipt> {
    const was = this.stamps.get(slot) ?? { generation: 1, commit: 0 }
    const stamp: Stamp = { generation: was.generation, commit: was.commit + 1 }
    const at = new Date().toISOString()
    await this.keepOriginal(slot)
    const lineage = this.next(slot)
    const text = await this.wrap(slot, payload, stamp, at, lineage)
    if (check) {
      // A file that this build could not read again must never replace one that it can.
      const r = await open(text, this.lib, slot)
      if (!r.ok) throw new Error(`The new save did not pass its own check. The last good one is untouched. ${r.why}`)
    }
    await this.backend.write(slot, text, stamp)
    this.stamps.set(slot, stamp)
    if (lineage) this.lines.set(slot, lineage)
    if (this.after) await this.rotate(slot, text)
    return { commit: stamp.commit, at }
  }
  private wrap(slot: SlotId, payload: Payload, stamp: Stamp, at: string, lineage: Lineage | null, rev = this.rev(payload)) {
    // The expansion part is never missing from format 3, whoever asks for the save.
    if (lineage && !payload.after) payload = { ...payload, after: { keep: newKeep(payload.profile), slots: {} } }
    const e = {
      schema: 2 as const, gameVersion: this.version, contentRevision: rev, slot, slotGeneration: stamp.generation, commitNumber: stamp.commit,
      savedAtUtc: at, payload,
    }
    return seal(lineage ? { ...e, schema: schemaOf(payload.after?.keep), lineage } : e)
  } // prettier-ignore
  private next(slot: SlotId): Lineage | null {
    if (!this.after) return null
    const was = this.lines.get(slot)
    const id = crypto.randomUUID()
    return was
      ? { profile: was.profile, id, ancestors: [was.id, ...was.ancestors].slice(0, 32) }
      : { profile: crypto.randomUUID(), id, ancestors: [] }
  }
  lineage(slot: SlotId) {
    return this.lines.get(slot) ?? null
  }

  // Copies that protect older progress

  private name = (what: string, slot: SlotId, n = 0) => `${what}${'abc'[slot - 1]!}${n ? 'abc'[n - 1]! : ''}`
  /** Must succeed before the first format 3 write. An earlier original is never replaced. */
  private async keepOriginal(slot: SlotId) {
    for (const [what, all] of [['original', this.originals], ['prior', this.priors], ['depth', this.depths]] as const) {
      const text = all.get(slot)
      if (!text) continue
      const key = this.name(what, slot)
      if (!(await this.backend.getMeta(key))) {
        await this.backend.setMeta(key, text)
        if ((await this.backend.getMeta(key)) !== text) throw new Error('The copy of the older save could not be verified.')
      }
      all.delete(slot)
    }
  } // prettier-ignore
  original(slot: SlotId): Promise<string | null> {
    return this.originals.has(slot)
      ? Promise.resolve(this.originals.get(slot)!)
      : this.backend.getMeta(this.name('original', slot)).then((t) => t || null)
  }
  /** Exact text of the last save before the Unbound update. */
  prior(slot: SlotId): Promise<string | null> {
    return this.priors.has(slot)
      ? Promise.resolve(this.priors.get(slot)!)
      : this.backend.getMeta(this.name('prior', slot)).then((t) => t || null)
  }
  /** Exact text of the last save before the Abyss update. */
  shallow(slot: SlotId): Promise<string | null> {
    return this.depths.has(slot)
      ? Promise.resolve(this.depths.get(slot)!)
      : this.backend.getMeta(this.name('depth', slot)).then((t) => t || null)
  }
  /** Three rotating copies. Only a text that was just written and verified gets here. */
  private async rotate(slot: SlotId, text: string) {
    const now = Date.now()
    if (this.backend.kind === 'small' || now - (this.shots.get(slot) ?? 0) < this.snapEvery * 1000) return
    this.shots.set(slot, now)
    try {
      const have = await Promise.all([1, 2, 3].map((n) => this.backend.getMeta(this.name('snap', slot, n))))
      const st = have.map((t) => stampOf(t))
      let to = st.findIndex((s) => !s)
      if (to < 0) to = [0, 1, 2].reduce((a, b) => (older(st[b]!, st[a]!) ? b : a))
      await this.backend.setMeta(this.name('snap', slot, to + 1), text)
    } catch {
      // The save itself is already durable. A missing snapshot only means one copy less.
    }
  }
  /** Existing snapshots, newest first. */
  async snapshots(slot: SlotId): Promise<{ text: string; at: string }[]> {
    const all = await Promise.all([1, 2, 3].map((n) => this.backend.getMeta(this.name('snap', slot, n)).catch(() => null)))
    return all
      .flatMap((text) => (text && stampOf(text) ? [{ text, stamp: stampOf(text)!, at: String((JSON.parse(text) as { savedAtUtc?: string }).savedAtUtc ?? '') }] : []))
      .sort((a, b) => (older(a.stamp, b.stamp) ? 1 : -1))
  } // prettier-ignore
  private queue<T>(job: () => Promise<T>): Promise<T> {
    const p = this.chain.then(job, job)
    this.chain = p.catch(() => {})
    return p
  }

  /** Resolves only after the write is durable. The payload is copied before this returns. */
  commit(slot: SlotId, payload: Payload): Promise<Receipt> {
    const copy = JSON.parse(JSON.stringify(payload)) as Payload
    return this.queue(() => this.put(slot, copy, true))
  }
  /** Low-priority save. A newer autosave replaces one that has not started. */
  autosave(slot: SlotId, payload: Payload): Promise<Receipt> {
    const copy = JSON.parse(JSON.stringify(payload)) as Payload
    return new Promise((ok, no) => {
      const done = (r: Receipt | Error) => (r instanceof Error ? no(r) : ok(r))
      const w = this.waiting.get(slot)
      if (w) {
        w.payload = copy
        w.done.push(done)
        return
      }
      this.waiting.set(slot, { payload: copy, done: [done] })
      void this.queue(async () => {
        const job = this.waiting.get(slot)!
        this.waiting.delete(slot)
        try {
          const r = await this.put(slot, job.payload)
          job.done.forEach((f) => f(r))
        } catch (e) {
          job.done.forEach((f) => f(e instanceof Error ? e : new Error(String(e))))
        }
      })
    })
  }
  idle() {
    return this.chain
  }

  async exportSlot(slot: SlotId): Promise<string | null> {
    await this.chain
    return (await this.backend.read(slot)).primary
  }
  /** Exports state that has not been written, for example after a failed save. */
  async exportPending(slot: SlotId, payload: Payload): Promise<string> {
    const s = this.stamps.get(slot) ?? { generation: 1, commit: 0 }
    return this.wrap(slot, payload, { ...s, commit: s.commit + 1 }, new Date().toISOString(), this.next(slot))
  }
  preview(text: string, slot: SlotId): Promise<Opened> {
    return open(text, this.lib, slot)
  }
  /** Installs a validated file under a new generation so older copies cannot return. */
  importInto(slot: SlotId, env: Envelope): Promise<Receipt> {
    return this.queue(async () => {
      const g = await this.nextGeneration(slot)
      const at = new Date().toISOString()
      await this.keepOriginal(slot)
      this.lines.delete(slot)
      const lineage = this.next(slot)
      const text = await this.wrap(slot, env.payload, { generation: g, commit: 1 }, at, lineage, env.contentRevision)
      await this.backend.replace(slot, text)
      if (lineage) this.lines.set(slot, lineage)
      this.stamps.set(slot, { generation: g, commit: 1 })
      return { commit: 1, at }
    })
  }
  reset(slot: SlotId, settings: Settings): Promise<Receipt> {
    return this.importInto(slot, {
      schema: 2, gameVersion: this.version, contentRevision: library(this.lib).plain.revision, slot, slotGeneration: 1, commitNumber: 0, savedAtUtc: '',
      payload: {
        profile: newProfile(), settings: mendSettings(settings), run: null, ...(this.after ? { after: { keep: newKeep(newProfile()), slots: {} } } : {}),
      }, checksum: '',
    }) // prettier-ignore
  }
  private async nextGeneration(slot: SlotId): Promise<number> {
    const c = await this.backend.read(slot)
    const gs = [c.primary, c.backup, c.temp].map((t) => stampOf(t)?.generation ?? 0)
    return Math.max(0, ...gs, this.stamps.get(slot)?.generation ?? 0) + 1
  }
}
export { StaleError }
export type { Payload, Profile, Run }
