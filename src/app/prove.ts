import type { Pack } from '../content/schema.ts'

/** Runs the starter-equipment test away from the interface thread. Resolves to a reason, or to nothing when it passed. */
export function proveInWorker(pack: Pack, limit = 120000): Promise<string> {
  return new Promise((ok) => {
    const w = new Worker(new URL('./prove.worker.ts', import.meta.url), { type: 'module' })
    const end = (why: string) => {
      clearTimeout(t)
      w.terminate()
      ok(why)
    }
    const t = setTimeout(() => end('Its rooms could not be completed within two minutes.'), limit)
    w.onmessage = (e: MessageEvent<string>) => end(e.data)
    w.onerror = (e) => end(e.message)
    w.postMessage(pack)
  })
}
