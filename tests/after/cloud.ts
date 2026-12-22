import type { CloudProvider } from '../../src/save/cloud.ts'

/** A complete provider in memory. It behaves like a storefront: whole files, tags and compare-and-swap. */
export class MemoryCloud implements CloudProvider {
  readonly name = 'memory'
  offline = false
  /** Written by another device just before the next upload. */
  sneak = ''
  private files = new Map<string, { text: string; tag: number }[]>()
  ready() {
    return true
  }
  text(key: string) {
    return this.files.get(key)?.at(-1)?.text ?? null
  }
  private online() {
    if (this.offline) throw new Error('offline')
  }
  private add(key: string, text: string) {
    const all = this.files.get(key) ?? []
    all.push({ text, tag: all.length + 1 })
    this.files.set(key, all)
    return String(all.length)
  }
  async get(key: string) {
    this.online()
    const f = this.files.get(key)?.at(-1)
    return f ? { text: f.text, tag: String(f.tag) } : null
  }
  async swap(key: string, text: string, tag: string | null) {
    this.online()
    if (this.sneak) this.add(key, this.sneak)
    this.sneak = ''
    const now = this.files.get(key)?.at(-1)
    if ((now ? String(now.tag) : null) !== tag) return { ok: false as const }
    return { ok: true as const, tag: this.add(key, text) }
  }
  async list() {
    return [...this.files].flatMap(([key, all]) => all.map((f) => ({ key, at: String(f.tag) })))
  }
  async restore(key: string, at: string) {
    return this.files.get(key)?.find((f) => String(f.tag) === at)?.text ?? null
  }
}
