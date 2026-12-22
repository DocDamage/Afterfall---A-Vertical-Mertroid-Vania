import { pack, type Order } from './atlas-pack.ts'

self.onmessage = async (e: MessageEvent<Order & { id: number }>) => {
  const { id, ...o } = e.data
  try {
    const p = await pack(o)
    self.postMessage({ id, p }, { transfer: [p.bitmap] })
  } catch (err) {
    self.postMessage({ id, why: err instanceof Error ? err.message : String(err) })
  }
}
