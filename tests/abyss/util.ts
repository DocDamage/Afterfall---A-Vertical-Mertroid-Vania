import { afterEach, expect } from 'vitest'
import { newLife } from '../../src/living/state.ts'
import { abyssContent } from '../../src/abyss/registry.ts'
import { kit } from '../../src/abyss/kit.ts'
import { standOn } from '../../src/abyss/rows.ts'
import { gateFrom, newChart, ordAt } from '../../src/abyss/state.ts'
import type { Chart, Dive } from '../../src/abyss/types.ts'
import { checkSess, readKeep } from '../../src/afterfall/save.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import type { GameState } from '../../src/sim/types.ts'
import { newVault } from '../../src/unbound/state.ts'
import { Lab } from '../after/util.ts'

export const A = abyssContent()
export const { Descent, Campaign, Omens } = kit
export const NEAR = 268435456
export const FAR = 536870912
export const FLOOD = 1073741824
/** Letters of the scripts that ship with the kit, as buttons of the game. */
export const BUTTON: Record<string, number> = { X: 32, E: 512, V: FLOOD, J: 16, F: FAR, N: NEAR, R: 2, L: 1, D: 8 }

/** A new save of this build. */
export function fresh(edit?: (G: GameState) => void): GameState {
  const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
  G.af!.lw = newLife()
  G.af!.ub = newVault(true)
  G.af!.ab = newChart(true)
  edit?.(G)
  return G
}
const made: Deep[] = []
/** Whatever a test did with the shaft, the save must read back afterwards. */
export function readBack() {
  afterEach(() => {
    for (const r of made.splice(0)) {
      const G = JSON.parse(JSON.stringify(r.G)) as GameState
      const { keep, why } = readKeep(G.af) as { keep: unknown; why?: string }
      expect(keep ? '' : why).toBe('')
      if (G.run?.af) expect(checkSess(G.run.af)).toEqual([])
    }
  })
}
export class Deep extends Lab {
  constructor(G: GameState) {
    super(G)
    this.C = A
    made.push(this)
  }
  get dive(): Dive {
    return this.R.af!.ab!
  }
  get chart(): Chart {
    return this.G.af!.ab!
  }
  get s() {
    return this.dive.s
  }
  heard(id: string) {
    return this.ev.filter((e) => e.kind === 'af' && e.id.replace(/:.*/, '') === `abyss.${id}`)
  }
  /** Rests on one row, as if the courier had come down to it. The seals above count as open. */
  override put(n: number, x?: number) {
    this.s.gate = gateFrom(n)
    this.dive.from = n
    this.s.back = false
    this.s.plane = null
    this.jump(ordAt(n))
    if (x !== undefined) standOn(this.ctx(), n, x)
    this.s.foes = []
    this.R.foes = []
    return this
  }
  /** Holds buttons for a number of ticks without anybody hurting the courier. */
  press(m: number, n = 1) {
    for (let i = 0; i < n; i++) {
      this.R.hp = 6
      this.go(1, {}, m)
    }
    return this
  }
}
export function deep(start = 0, edit?: (G: GameState) => void, seed = 7): Deep {
  const G = fresh(edit)
  startRun(A, G, { id: 'deep', seed, mode: 'campaign', start })
  return new Deep(G)
}
