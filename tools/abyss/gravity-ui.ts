import { launch } from '../lane.ts'
import assert from 'node:assert/strict'

const { browser, url, close } = await launch('built', false)
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(16000)
  await p.goto(url + '?test')
  const click = async (key: string) =>
    p
      .locator('[data-key="' + key + '"]:visible')
      .last()
      .click()
  await click('begin')
  await click('bridge')
  await p.waitForFunction("app.phase==='opening'||app.phase==='playing'")
  assert.equal(await p.evaluate('app.G.run.af?.ab?.sin?.tuning'), 3)
  for (let i = 0; i < 8 && (await p.evaluate("app.phase==='opening'")); i++) {
    await p.waitForTimeout(400)
    await p.keyboard.press('Enter')
  }
  await p.waitForFunction("app.phase==='playing'&&!app.busy&&app.view.ready(app.G)")
  await p.keyboard.press('Escape')
  await click('sin')
  await click('vow5')
  await p.waitForFunction('!app.busy&&app.G.af.ab.memory.vow===5')
  await click('retry')
  await p.waitForFunction('!app.busy&&app.G.af.ab.memory.auto')
  await p.reload()
  await p.waitForFunction("app.phase==='title'")
  assert.equal(await p.evaluate('app.G.af.ab.memory.vow'), 5)
  assert.equal(await p.evaluate('app.G.af.ab.memory.auto'), true)
  await click('resume')
  await p.waitForFunction("app.phase==='playing'&&app.G.run.af.ab.sin")
  assert.equal(await p.evaluate('app.G.run.af.ab.sin.tuning'), 3)
  assert.deepEqual(await p.evaluate('app.G.run.af.ab.sin.giants'), [])
  assert.deepEqual(errors, [])
  console.log('New campaign, pause, Falling Star, automatic retry, reload and resume passed.')
} finally {
  await close()
}
