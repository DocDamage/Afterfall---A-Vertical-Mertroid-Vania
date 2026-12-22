import type { Content } from '../content/load.ts'
import { mendSettings, type Settings } from '../app/settings.ts'
import { newProfile } from '../meta/profile.ts'
import type { Profile, Run } from '../sim/types.ts'
import { older, stampOf, StaleError, type Backend, type Stamp } from './backend.ts'
import { open, seal, type Envelope, type Opened, type Payload, type SlotId } from './envelope.ts'

export type SlotState =
  | { status: 'empty'; notes: string[] }
  | { status: 'ok'; env: Envelope; notes: string[]; stranded: boolean }
  | { status: 'damaged'; notes: string[]; text: string }
  | { status: 'newer'; notes: string[]; text: string }

export interface Receipt { commit: number; at: string } // prettier-ignore

/** Single writer for the three slots. Writes run in order and only the newest waiting autosave is kept. */
export class Store {
  readonly backend: Backend
  private C: Content
  private version: string
  private stamps = new Map<SlotId, Stamp>()
  private chain: Promise<unknown> = Promise.resolve()
  private waiting = new Map<SlotId, { payload: Payload; done: ((r: Receipt | Error) => void)[] }>()
  constructor(backend: Backend, content: Content, version: string) {
    this.backend = backend
    this.C = content
    this.version = version
  }
  setContent(C: Content) {
    this.C = C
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
      const r = await open(text, this.C, slot)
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
    const best = found[0]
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
    return { status: 'ok', env, notes, stranded: best.r.stranded }
  }

  private async put(slot: SlotId, payload: Payload, generation?: number): Promise<Receipt> {
    const was = this.stamps.get(slot) ?? { generation: 1, commit: 0 }
    const stamp: Stamp = { generation: generation ?? was.generation, commit: was.commit + 1 }
    const at = new Date().toISOString()
    const text = await seal({
      schema: 2, gameVersion: this.version, contentRevision: this.C.revision, slot, slotGeneration: stamp.generation, commitNumber: stamp.commit,
      savedAtUtc: at, payload,
    }) // prettier-ignore
    await this.backend.write(slot, text, stamp)
    this.stamps.set(slot, stamp)
    return { commit: stamp.commit, at }
  }
  private queue<T>(job: () => Promise<T>): Promise<T> {
    const p = this.chain.then(job, job)
    this.chain = p.catch(() => {})
    return p
  }

  /** Resolves only after the write is durable. The payload is copied before this returns. */
  commit(slot: SlotId, payload: Payload): Promise<Receipt> {
    const copy = JSON.parse(JSON.stringify(payload)) as Payload
    return this.queue(() => this.put(slot, copy))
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
    return seal({
      schema: 2, gameVersion: this.version, contentRevision: this.C.revision, slot, slotGeneration: s.generation, commitNumber: s.commit + 1,
      savedAtUtc: new Date().toISOString(), payload,
    }) // prettier-ignore
  }
  preview(text: string, slot: SlotId): Promise<Opened> {
    return open(text, this.C, slot)
  }
  /** Installs a validated file under a new generation so older copies cannot return. */
  importInto(slot: SlotId, env: Envelope): Promise<Receipt> {
    return this.queue(async () => {
      const g = await this.nextGeneration(slot)
      const at = new Date().toISOString()
      const text = await seal({
        schema: 2, gameVersion: this.version, contentRevision: env.contentRevision, slot, slotGeneration: g, commitNumber: 1, savedAtUtc: at,
        payload: env.payload,
      }) // prettier-ignore
      await this.backend.replace(slot, text)
      this.stamps.set(slot, { generation: g, commit: 1 })
      return { commit: 1, at }
    })
  }
  reset(slot: SlotId, settings: Settings): Promise<Receipt> {
    return this.importInto(slot, {
      schema: 2, gameVersion: this.version, contentRevision: this.C.revision, slot, slotGeneration: 1, commitNumber: 0, savedAtUtc: '',
      payload: { profile: newProfile(), settings: mendSettings(settings), run: null }, checksum: '',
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
