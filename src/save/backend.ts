import type { SlotId } from './envelope.ts'

/** Raw copies of one slot. Interpretation belongs to the store. */
export interface Copies { primary: string | null; backup: string | null; temp: string | null } // prettier-ignore
export interface Stamp { generation: number; commit: number } // prettier-ignore
export class StaleError extends Error {
  constructor() {
    super('Another window has already saved a newer state in this slot.')
  }
}

export interface Backend {
  readonly kind: 'desktop' | 'browser' | 'small' | 'none'
  /** Text the interface shows when progress is limited. */
  readonly warning: string
  read(slot: SlotId): Promise<Copies>
  /** Verifies, rotates the valid primary to backup, then promotes. Rejects older stamps. */
  write(slot: SlotId, text: string, stamp: Stamp): Promise<void>
  /** Replaces everything in the slot so earlier copies cannot return. */
  replace(slot: SlotId, text: string | null): Promise<void>
  quarantine(slot: SlotId, text: string): Promise<void>
  getMeta(key: string): Promise<string | null>
  setMeta(key: string, value: string): Promise<void>
}

/** Order of two saves without trusting their contents beyond the two counters. */
export function stampOf(text: string | null): Stamp | null {
  if (!text) return null
  try {
    const o = JSON.parse(text) as { slotGeneration?: unknown; commitNumber?: unknown }
    if (typeof o.slotGeneration !== 'number' || typeof o.commitNumber !== 'number') return null
    return { generation: o.slotGeneration, commit: o.commitNumber }
  } catch {
    return null
  }
}
export const older = (a: Stamp, b: Stamp) =>
  a.generation < b.generation || (a.generation === b.generation && a.commit < b.commit)

/** Session-only storage, used when nothing durable is available. */
export class MemoryBackend implements Backend {
  readonly kind = 'none' as const
  readonly warning = 'Progress cannot be saved here.'
  slots = new Map<string, string>()
  /** Test hook for interrupting a write at a named stage. */
  fail: '' | 'temp' | 'replace' | 'receipt' = ''
  async read(slot: SlotId): Promise<Copies> {
    const g = (k: string) => this.slots.get(`${slot}.${k}`) ?? null
    return { primary: g('primary'), backup: g('backup'), temp: g('temp') }
  }
  async write(slot: SlotId, text: string, stamp: Stamp) {
    const c = await this.read(slot)
    const have = stampOf(c.primary)
    if (have && !older(have, stamp)) throw new StaleError()
    if (this.fail === 'temp') throw new Error('Disk full before the temporary file was synced')
    this.slots.set(`${slot}.temp`, text)
    if (this.fail === 'replace') throw new Error('Interrupted during replacement')
    if (c.primary) this.slots.set(`${slot}.backup`, c.primary)
    this.slots.set(`${slot}.primary`, text)
    this.slots.delete(`${slot}.temp`)
    if (this.fail === 'receipt') throw new Error('Closed before the receipt arrived')
  }
  async replace(slot: SlotId, text: string | null) {
    for (const k of ['primary', 'backup', 'temp']) this.slots.delete(`${slot}.${k}`)
    if (text) this.slots.set(`${slot}.primary`, text)
  }
  async quarantine(slot: SlotId, text: string) {
    this.slots.set(`${slot}.broken`, text)
  }
  async getMeta(key: string) {
    return this.slots.get(`meta.${key}`) ?? null
  }
  async setMeta(key: string, value: string) {
    this.slots.set(`meta.${key}`, value)
  }
}

const ask = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error ?? new Error('Storage request failed'))
  })

/** Primary and backup change inside one IndexedDB transaction, so no reader can see half of a write. */
export class BrowserBackend implements Backend {
  readonly kind = 'browser' as const
  readonly warning = ''
  private db: IDBDatabase
  private constructor(db: IDBDatabase) {
    this.db = db
  }
  static async open(name = 'vertical-vania'): Promise<BrowserBackend> {
    const r = indexedDB.open(name, 1)
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv')
    }
    const db = await Promise.race([
      ask(r),
      new Promise<never>((_, no) => setTimeout(() => no(new Error('Storage did not open')), 6000)),
    ])
    db.onversionchange = () => db.close()
    const b = new BrowserBackend(db)
    // A tiny probe reveals private modes that open a database but refuse to write.
    await b.setMeta('probe', '1')
    return b
  }
  private async tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => Promise<T>): Promise<T> {
    const t = this.db.transaction('kv', mode, { durability: 'strict' })
    const done = new Promise<void>((ok, no) => {
      t.oncomplete = () => ok()
      t.onabort = () => no(t.error ?? new Error('The save was interrupted'))
      t.onerror = () => no(t.error ?? new Error('The save failed'))
    })
    done.catch(() => {})
    let v: T
    try {
      v = await run(t.objectStore('kv'))
    } catch (e) {
      try {
        t.abort()
      } catch {
        // Already finished.
      }
      throw e
    }
    await done
    return v
  }
  read(slot: SlotId): Promise<Copies> {
    return this.tx('readonly', async (s) => {
      const g = async (k: string) => ((await ask(s.get(`${slot}.${k}`))) as string | undefined) ?? null
      return { primary: await g('primary'), backup: await g('backup'), temp: null }
    })
  }
  async write(slot: SlotId, text: string, stamp: Stamp) {
    await this.tx('readwrite', async (s) => {
      const was = ((await ask(s.get(`${slot}.primary`))) as string | undefined) ?? null
      const have = stampOf(was)
      if (have && !older(have, stamp)) throw new StaleError()
      if (was) await ask(s.put(was, `${slot}.backup`))
      await ask(s.put(text, `${slot}.primary`))
      if ((await ask(s.get(`${slot}.primary`))) !== text) throw new Error('The save could not be verified')
    })
  }
  async replace(slot: SlotId, text: string | null) {
    await this.tx('readwrite', async (s) => {
      await ask(s.delete(`${slot}.backup`))
      if (text) await ask(s.put(text, `${slot}.primary`))
      else await ask(s.delete(`${slot}.primary`))
    })
  }
  async quarantine(slot: SlotId, text: string) {
    await this.tx('readwrite', (s) => ask(s.put(text, `${slot}.broken.${Date.now()}`)))
  }
  getMeta(key: string) {
    return this.tx('readonly', async (s) => ((await ask(s.get(`meta.${key}`))) as string | undefined) ?? null)
  }
  async setMeta(key: string, value: string) {
    await this.tx('readwrite', (s) => ask(s.put(value, `meta.${key}`)))
  }
  close() {
    this.db.close()
  }
}

/** Fallback with a strict size limit. Primary is only replaced after the backup is in place. */
export class SmallBackend implements Backend {
  readonly kind = 'small' as const
  readonly warning = 'Storage is limited here. Export your save before leaving.'
  static readonly LIMIT = 2_000_000
  private s: Storage
  constructor(s: Storage) {
    this.s = s
    s.setItem('vv.probe', '1')
    s.removeItem('vv.probe')
  }
  async read(slot: SlotId): Promise<Copies> {
    const g = (k: string) => this.s.getItem(`vv.${slot}.${k}`)
    return { primary: g('primary'), backup: g('backup'), temp: null }
  }
  async write(slot: SlotId, text: string, stamp: Stamp) {
    if (text.length > SmallBackend.LIMIT) throw new Error('This save is too large for limited storage.')
    const was = this.s.getItem(`vv.${slot}.primary`)
    const have = stampOf(was)
    if (have && !older(have, stamp)) throw new StaleError()
    if (was) this.s.setItem(`vv.${slot}.backup`, was)
    this.s.setItem(`vv.${slot}.primary`, text)
  }
  async replace(slot: SlotId, text: string | null) {
    this.s.removeItem(`vv.${slot}.backup`)
    if (text) this.s.setItem(`vv.${slot}.primary`, text)
    else this.s.removeItem(`vv.${slot}.primary`)
  }
  async quarantine(slot: SlotId, text: string) {
    try {
      this.s.setItem(`vv.${slot}.broken`, text)
    } catch {
      // The damaged copy is still in memory for export.
    }
  }
  async getMeta(key: string) {
    return this.s.getItem(`vv.meta.${key}`)
  }
  async setMeta(key: string, value: string) {
    this.s.setItem(`vv.meta.${key}`, value)
  }
}

/** Saves live in the app data folder. All file work happens in the Rust commands. */
export class DesktopBackend implements Backend {
  readonly kind = 'desktop' as const
  readonly warning = ''
  private call: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>
  constructor(call: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>) {
    this.call = call
  }
  read(slot: SlotId) {
    return this.call<Copies>('save_read', { slot })
  }
  async write(slot: SlotId, text: string, stamp: Stamp) {
    const have = stampOf((await this.read(slot)).primary)
    if (have && !older(have, stamp)) throw new StaleError()
    await this.call('save_write', { slot, text })
  }
  replace(slot: SlotId, text: string | null) {
    return this.call<void>('save_replace', { slot, text })
  }
  quarantine(slot: SlotId, text: string) {
    return this.call<void>('save_quarantine', { slot, text })
  }
  getMeta(key: string) {
    return this.call<string | null>('meta_get', { key })
  }
  setMeta(key: string, value: string) {
    return this.call<void>('meta_set', { key, value })
  }
}
