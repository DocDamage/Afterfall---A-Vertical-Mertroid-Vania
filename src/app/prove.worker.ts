import type { Pack } from '../content/schema.ts'
import { provePack } from '../world/packs.ts'

addEventListener('message', (e: MessageEvent<Pack>) => {
  try {
    const bad = provePack(e.data).find((r) => !r.ok)
    postMessage(bad ? `Room ${bad.room} could not be completed. ${bad.why}` : '')
  } catch (err) {
    postMessage(err instanceof Error ? err.message : String(err))
  }
})
