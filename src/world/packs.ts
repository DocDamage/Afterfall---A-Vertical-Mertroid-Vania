import { baseContent } from '../content/base.ts'
import type { Pack } from '../content/schema.ts'
import { tetherOrd } from '../meta/profile.ts'
import { prove, type Proof } from './prover.ts'
import { resolveCampaign } from './route.ts'

export interface RoomProof { room: string; ok: boolean; why: string; proof?: Proof } // prettier-ignore
/** Completes every room of a pack with starter equipment, entering from its circle's tether. */
export function provePack(pack: Pack, each?: (r: RoomProof) => void): RoomProof[] {
  const C = baseContent([pack])
  const out: RoomProof[] = []
  for (const r of pack.rooms) {
    let found: RoomProof = { room: r.id, ok: false, why: 'No route selects this room.' }
    for (let seed = 1; seed < 4000; seed++) {
      const ord = resolveCampaign(C, seed).indexOf(`${pack.id}/${r.id}`)
      if (ord < 0) continue
      const p = prove(C, { seed, mode: 'campaign', start: tetherOrd(r.world), stop: ord + 1 })
      found = { room: r.id, ok: !p.fail, why: p.fail ? `The test descent stopped at: ${p.fail}.` : '', proof: p }
      break
    }
    out.push(found)
    each?.(found)
  }
  return out
}
