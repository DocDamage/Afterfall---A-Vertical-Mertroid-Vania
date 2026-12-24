import { photograph, copy } from '../photo.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { newVault } from '../../src/unbound/state.ts'
import { newLife } from '../../src/living/state.ts'
import { newChart } from '../../src/abyss/state.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import { abyssContent } from '../../src/abyss/registry.ts'
import { idle } from '../../src/input/frame.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { step } from '../../src/sim/step.ts'
import { beginArena } from '../../src/abyss/arena.ts'
import type { GameState } from '../../src/sim/types.ts'
const G: GameState = {
  profile: newProfile(),
  af: { ...newKeep(), lw: newLife(), ub: newVault(true), ab: newChart(true) },
  run: null,
}
const C = abyssContent()
startRun(C, G, { id: 'photo', mode: 'campaign', start: 1, seed: 11, af: { gravity: true } })
for (let i = 0; i < 25; i++) step(G, idle(i), C)
const shaft = copy(G)
enterRoom(context(C, G, idle()), 4, true)
beginArena(context(C, G, idle()), G.run!.af!.ab!.sin!)
for (let i = 0; i < 160; i++) step(G, idle(i), C)
const guardians = [9, 14, 19, 24, 29, 34, 39, 44, 46].map((ord) => {
  const state = copy(shaft)
  enterRoom(context(C, state, idle()), ord, true)
  const g = state.run!.af!.ab!.sin!
  beginArena(context(C, state, idle()), g)
  for (let i = 0; i < 160; i++) step(state, idle(i), C)
  return { name: 'guardian-' + ord, G: state }
})
const arrivals = [4, 14, 24].map((ord) => {
  const state = copy(shaft)
  enterRoom(context(C, state, idle()), ord, true)
  for (let i = 0; i < 48; i++) step(state, idle(i), C)
  return { name: 'arrival-' + ord, G: state, wait: 900 }
})
const village = copy(shaft)
enterRoom(context(C, village, idle()), 5, true)
for (let i = 0; i < 230; i++) step(village, idle(i), C)
village.run!.af!.ab!.sin!.met = 0
Object.assign(village.af!.ab!.memory!, { camps: [0], projects: [0, 1, 2] })
const errors = await photograph(
  [
    ...arrivals,
    { name: 'village', G: village, wait: 700 },
    { name: 'shaft', G: shaft },
    { name: 'blessings', G: shaft, code: 'app.nav.reset(app.deep.ui.gravity(()=>{}))' },
    { name: 'passage', G },
    ...guardians,
  ],
  { out: 'reports/gravity', lanes: 2, size: [1280, 720], sheet: 'gravity' },
)
console.log(errors)
if (errors.length) process.exitCode = 1
