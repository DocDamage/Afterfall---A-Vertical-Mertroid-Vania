/** Record the live renderer at fixed simulation intervals for motion review. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { launch } from '../lane.ts'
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
import type { GameState } from '../../src/sim/types.ts'
const C = abyssContent()
const dir = 'reports/gravity/frames'
mkdirSync(dir, { recursive: true })
const { browser, url, close } = await launch('built', false)
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  page.on('pageerror', (e) => {
    console.error(e)
    process.exitCode = 1
  })
  await page.goto(url + '?test')
  await page.waitForFunction("app.phase==='title'")
  let n = 0
  for (const ord of [4, 24, 14]) {
    const G: GameState = {
      profile: newProfile(),
      af: { ...newKeep(), lw: newLife(), ub: newVault(true), ab: newChart(true) },
      run: null,
    }
    startRun(C, G, { id: 'motion', mode: 'campaign', start: 1, seed: 11, af: { gravity: true } })
    enterRoom(context(C, G, idle()), ord, true)
    for (let i = 0; i < 45; i++) step(G, idle(i), C)
    await page.evaluate(async (state) => {
      const app = (globalThis as any).app
      app.G = state
      app.resume()
      app.busy = 1
      app.nav.reset()
      await app.view.prepare(app.G)
    }, G)
    await page.waitForFunction('app.view.ready(app.G)')
    await page.waitForTimeout(900)
    for (let i = 0; i < 72; i++) {
      for (let j = 0; j < 5; j++) step(G, idle(G.run!.tick + 1), C)
      const frame = await page.evaluate((state) => {
        const app = (globalThis as any).app
        app.G = state
        app.view.clock = state.run!.tick / 120
        app.view.render(state, 1, 0, false)
        return document.querySelector('canvas')!.toDataURL('image/jpeg', 0.94)
      }, G)
      writeFileSync(dir + '/' + n++ + '.jpg', Buffer.from(frame.split(',')[1]!, 'base64'))
    }
    console.log(ord, n)
  }
} finally {
  await close()
}
