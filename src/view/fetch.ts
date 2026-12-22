/**
 * Reads a supplied file completely. A read that fails is tried once more without the browser's file cache, because that
 * cache can fail by itself while the file is fine. Without this one lost read would leave a hole in the picture.
 */
export async function fetchTwice(url: string): Promise<Response> {
  const whole = async (o?: RequestInit) => {
    const r = await fetch(url, o)
    return new Response(await r.blob(), { status: r.status })
  }
  const first = await whole().catch(() => null)
  return first?.ok ? first : whole({ cache: 'no-store' })
}
