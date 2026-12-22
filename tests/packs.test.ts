/* eslint @typescript-eslint/no-explicit-any: off -- these cases break the pack format on purpose */
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { baseContent } from '../src/content/base.ts'
import { checkPack } from '../src/content/load.ts'
import type { Pack } from '../src/content/schema.ts'
import { defaults } from '../src/app/settings.ts'
import { applyCommand } from '../src/meta/commands.ts'
import { open, seal } from '../src/save/envelope.ts'
import { provePack } from '../src/world/packs.ts'
import { resolveCampaign } from '../src/world/route.ts'
import { C, Rig, SEED } from './util.ts'

const good = JSON.parse(readFileSync('tools/fixtures/packs/side-streets.json', 'utf8')) as Pack
const with_ = (f: (p: any) => void) => {
  const p = JSON.parse(JSON.stringify(good)) as Pack
  f(p)
  return checkPack(p, C)
}
type Case = [string, (p: any) => void, RegExp]
const cases: Case[] = [
  ['an unknown key', (p) => (p.rooms[0].shader = 'x'), /shader|key/i],
  ['an asset path', (p) => (p.rooms[0].props[0] = ['../secret.webp', 0, -4]), /props/],
  ['an illegal pack name', (p) => (p.id = '../up'), /id/],
  ['a short tuple', (p) => (p.rooms[0].platforms[0] = [0, -4]), /platforms/],
  ['a platform outside the shaft', (p) => (p.rooms[0].platforms[1] = [12, -10, 12, 'stone']), /platforms\[1\]/],
  ['an inverted dimension', (p) => (p.rooms[0].platforms[1][2] = -3), /platforms/],
  ['a non-finite number', (p) => (p.rooms[0].platforms[1][0] = Infinity), /platforms/],
  ['a wrong role', (p) => (p.rooms[0].role = 'combat'), /rooms\[0\]/],
  ['a wrong height', (p) => (p.rooms[0].height = 60), /rooms\[0\]/],
  ['a protected room', (p) => (p.rooms[0].id = 'lust.boss'), /id/],
  ['a circle one room', (p) => (p.rooms[0].id = 'limbo.lesson'), /id/],
  ['a duplicate room', (p) => (p.rooms[1] = p.rooms[0]), /duplicate/],
  ['a blocked entry', (p) => (p.rooms[0].platforms[0] = [10, -4, 6, 'stone']), /entry|support/],
  ['a missing bell', (p) => (p.rooms[0].props = p.rooms[0].props.filter((x: any) => x[0] !== 'bell')), /bell/],
  ['a protected reward', (p) => p.rooms[0].props.push(['memory', 0, -4]), /protected/],
  ['an unknown enemy', (p) => (p.rooms[1].spawns[0][0] = 'dragon'), /spawns/],
  ['a trial without two required enemies', (p) => p.rooms[1].spawns.pop(), /required/],
  ['too many hazards', (p) => (p.rooms[0].hazards = Array(17).fill(['wind', 0, -16, 18, 6, 1])), /hazards/],
]
for (const [name, f, why] of cases)
  test(`K a pack with ${name} is refused with its location`, () => {
    const r = with_(f)
    expect(r.pack).toBeUndefined()
    const text = r.reports.map((x) => `${x.path}: ${x.message}`).join('\n')
    expect(text).toMatch(why)
    expect(r.reports[0]!.path).toMatch(/^pack/)
  })
test('K an oversized file is refused before it is read', () => {
  expect(checkPack({}, C, 2 * 1024 * 1024 + 1).reports[0]!.message).toMatch(/2 MiB/)
})
test('K a good pack is accepted and every room can be completed', () => {
  expect(checkPack(good, C).pack?.id).toBe('side-streets')
  const r = provePack(good)
  expect(r.map((x) => [x.room, x.ok])).toEqual([
    ['lust.lesson', true],
    ['greed.trial', true],
  ])
})
test('K a room that cannot be left is refused by the test descent', () => {
  const shut = JSON.parse(JSON.stringify(good)) as Pack
  shut.rooms = [shut.rooms[0]!]
  // A full-width slab with no way through.
  shut.rooms[0]!.platforms.splice(2, 0, [0, -20, 28, 'rest'])
  const c = checkPack(shut, C)
  if (c.pack) expect(provePack(c.pack)[0]!.ok).toBe(false)
  else expect(c.reports.length).toBeGreaterThan(0)
}, 120000)

test('K turning packs on and off during a descent changes only rooms ahead', () => {
  const P = baseContent([good])
  const r = new Rig({ start: 1 })
  r.run(300, { right: true })
  const before = JSON.parse(JSON.stringify(r.G))
  expect(applyCommand(r.G, { type: 'rescan' }, P).ok).toBe(true)
  const held = Math.max(...Object.keys(r.R.rooms).map(Number))
  expect(r.R.route.slice(0, held + 1)).toEqual(before.run.route.slice(0, held + 1))
  expect(r.R.route.slice(held + 1)).toEqual(resolveCampaign(P, SEED).slice(held + 1))
  expect(r.R.route).toContain('side-streets/lust.lesson')
  // Everything alive stays exactly as it was.
  expect({ ...r.R, route: 0, rev: 0 }).toEqual({ ...before.run, route: 0, rev: 0 })
  expect(r.G.profile).toEqual(before.profile)
  expect(applyCommand(r.G, { type: 'rescan' }, C).ok).toBe(true)
  expect(r.R.route).toEqual(before.run.route)
})
test('K a stored descent opens with its pack and is set aside, not damaged, without it', async () => {
  const P = baseContent([good])
  const r = new Rig({ start: 6, content: P })
  const text = await seal({
    schema: 2, gameVersion: '1.0.0', contentRevision: P.revision, slot: 1, slotGeneration: 1, commitNumber: 1,
    savedAtUtc: new Date(0).toISOString(), payload: { profile: r.G.profile, settings: defaults(), run: r.R },
  }) // prettier-ignore
  const a = await open(text, P, 1)
  expect(a.ok && !a.stranded && a.env.payload.run?.route).toEqual(r.R.route)
  const b = await open(text, C, 1)
  expect(b.ok && b.stranded).toBe(true)
  expect(b.ok && b.env.payload.run).toEqual(JSON.parse(JSON.stringify(r.R)))
})
test('K the pack of the current room cannot be removed from under the courier', () => {
  const P = baseContent([good])
  const r = new Rig({ start: 6, content: P })
  expect(r.R.rooms[6]!.tid).toBe('side-streets/lust.lesson')
  const before = JSON.stringify(r.G)
  expect(applyCommand(r.G, { type: 'rescan' }, C).ok).toBe(false)
  expect(JSON.stringify(r.G)).toBe(before)
})
