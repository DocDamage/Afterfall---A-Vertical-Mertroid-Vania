import { resolve, type Revision } from '../afterfall/kit/records.ts'
import type { Content } from '../content/load.ts'
import { open, type Library, type SlotId } from './envelope.ts'

/** What a storefront or a home server has to offer. The game never talks to one on its own. */
export interface CloudProvider {
  readonly name: string
  /** False after a sign-out or without the capability. */
  ready(): boolean
  get(key: string): Promise<{ text: string; tag: string } | null>
  /** Writes only when the stored tag still equals `tag`. Null means that nothing is stored yet. */
  swap(key: string, text: string, tag: string | null): Promise<{ ok: true; tag: string } | { ok: false }>
  list(): Promise<{ key: string; at: string }[]>
  restore(key: string, at: string): Promise<string | null>
}
export type CloudState = 'off' | 'idle' | 'busy' | 'waiting' | 'split' | 'damaged'
export const NO_CLOUD = 'This build has no cloud provider. Saves stay on this device and can be exported as a file.'
/** Seconds before each retry of an offline upload. After the last one the next launch tries again. */
export const RETRY = [5, 30, 120]

const look = async (text: string | null, lib: Content | Library, slot: SlotId) => {
  const gone: Revision = { id: '', profile: '', ancestors: [], valid: false }
  if (!text) return gone
  const r = await open(text, lib, slot)
  return r.ok && r.env.lineage ? { ...r.env.lineage, valid: true } : gone
}
export type Verdict = 'same' | 'local' | 'remote' | 'split' | 'recover' | 'empty'
/** Compares two save texts by ancestry. It never merges their contents. */
export async function compare(lib: Content | Library, slot: SlotId, local: string | null, remote: string | null): Promise<Verdict> {
  if (!local && !remote) return 'empty'
  if (!remote) return 'local'
  if (!local) return (await look(remote, lib, slot)).valid ? 'remote' : 'recover'
  return resolve(await look(local, lib, slot), await look(remote, lib, slot))
} // prettier-ignore

export interface Outcome { verdict: Verdict; state: CloudState; remote?: string } // prettier-ignore
export class Cloud {
  state: CloudState
  private tags = new Map<string, string | null>()
  private tries = 0
  private readonly provider: CloudProvider | null
  private readonly later: (seconds: number, job: () => void) => void
  constructor(provider: CloudProvider | null, later: (seconds: number, job: () => void) => void = (s, f) => void setTimeout(f, s * 1000)) {
    this.provider = provider
    this.later = later
    this.state = provider ? 'idle' : 'off'
  } // prettier-ignore
  get reason() {
    if (!this.provider) return NO_CLOUD
    return this.provider.ready() ? '' : `Sign in to ${this.provider.name} to use cloud saves.`
  }
  get on() {
    return !!this.provider?.ready()
  }
  /**
   * One exchange for one slot. A newer remote text is returned for the caller to install. Two unrelated histories are
   * reported as a split and nothing is written, so both stay intact until the player chooses.
   */
  async sync(lib: Content | Library, slot: SlotId, local: string | null): Promise<Outcome> {
    const p = this.provider
    if (!p || !p.ready()) return { verdict: 'local', state: (this.state = p ? 'waiting' : 'off') }
    const key = `slot-${slot}`
    this.state = 'busy'
    try {
      const far = await p.get(key)
      this.tags.set(key, far?.tag ?? null)
      const verdict = await compare(lib, slot, local, far?.text ?? null)
      if (verdict === 'local' && local) {
        const r = await p.swap(key, local, far?.tag ?? null)
        // Somebody else wrote in between. Look again instead of forcing the upload.
        if (!r.ok) return this.tries++ < 3 ? this.sync(lib, slot, local) : { verdict: 'split', state: (this.state = 'split') }
        this.tags.set(key, r.tag)
      }
      this.tries = 0
      this.state = verdict === 'split' ? 'split' : verdict === 'recover' ? 'damaged' : 'idle'
      return { verdict, state: this.state, ...(far && verdict !== 'local' ? { remote: far.text } : {}) }
    } catch {
      this.state = 'waiting'
      const wait = RETRY[this.tries++]
      if (wait) this.later(wait, () => void this.sync(lib, slot, local))
      return { verdict: 'local', state: 'waiting' }
    }
  } // prettier-ignore
}
