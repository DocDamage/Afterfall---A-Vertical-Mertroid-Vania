import { afterEach, expect, test, vi } from 'vitest'
import { fetchTwice } from '../../src/view/fetch.ts'

afterEach(() => vi.unstubAllGlobals())
const answers = (...list: (() => Promise<Response>)[]) => {
  const asked: (RequestInit | undefined)[] = []
  vi.stubGlobal('fetch', (_: string, o?: RequestInit) => (asked.push(o), list[asked.length - 1]!()))
  return asked
}
const good = () => Promise.resolve(new Response('{"a":1}'))
const lost = () => Promise.reject(new TypeError('Failed to fetch'))
const cut = () =>
  Promise.resolve(new Response(new ReadableStream({ start: (c) => c.error(new Error('ERR_CACHE_WRITE_FAILURE')) })))

test('V a picture that could not be read is asked for once more without the cache', async () => {
  for (const bad of [lost, cut, () => Promise.resolve(new Response('', { status: 500 }))]) {
    const asked = answers(bad, good)
    expect(await (await fetchTwice('x')).json()).toEqual({ a: 1 })
    expect(asked).toEqual([undefined, { cache: 'no-store' }])
  }
  const once = answers(good)
  await fetchTwice('x')
  expect(once).toHaveLength(1)
})
test('V a file that is really gone still reports it', async () => {
  answers(lost, () => Promise.resolve(new Response('', { status: 404 })))
  expect((await fetchTwice('x')).status).toBe(404)
  answers(lost, lost)
  await expect(fetchTwice('x')).rejects.toThrow('Failed to fetch')
})
