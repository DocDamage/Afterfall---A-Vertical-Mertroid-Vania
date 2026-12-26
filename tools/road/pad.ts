/** Browser smoke test of the native gamepad polling path, including menus. */
import { Lane, launch } from '../lane.ts'
import { readFileSync } from 'node:fs'
const { browser, url, close } = await launch('', false)
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  await ctx.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }))
    const pad = {
      id: 'DualSense Wireless Controller (STANDARD GAMEPAD)',
      index: 0,
      mapping: 'standard',
      buttons,
      axes: [0, 0, 0, 0],
      connected: true,
      timestamp: 0,
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
  })
  const page = await ctx.newPage()
  const t = new Lane('pad', page, ctx, url)
  await t.open()
  async function push(index: number, frames = 3) {
    await page.evaluate(
      async ({ index, frames }) => {
        const key = navigator.getGamepads()[0]!.buttons[index]!
        const wait = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))
        for (const pressed of [true, false]) {
          Object.assign(key, { pressed, value: Number(pressed), touched: pressed })
          for (let i = 0; i < (pressed ? frames : 3); i++) await wait()
        }
      },
      { index, frames },
    )
    console.log(
      index,
      await t.ev('[app.phase,app.nav.top?.id,document.activeElement?.dataset?.key,app.sampler.device,app.G.run?.tick]'),
    )
  }
  if (process.argv.includes('--journal')) {
    // A separate interface regression using a completed save-room visit.
    // Loading it does not contribute to the controller replay.
    const G = JSON.parse(readFileSync('reports/descent/pass/journal.json', 'utf8'))
    await t.load(G, false)
    await push(0)
    await t.until("app.phase==='playing'&&!app.nav.open", 'resume')
    await push(8)
    await t.until("app.nav.top?.id==='map'", 'open late map')
    await push(5)
    await t.until("app.nav.top?.id==='road'", 'travel journal')
    const count = () => page.locator('#menu .screen:last-child [data-key^=t]').count()
    const all = await count()
    console.log('Travel destinations', all)
    await t.until("document.activeElement.dataset.key==='district'", 'default travel selection')
    await push(0)
    const shown = await count()
    if (!shown || shown >= all) throw Error('Filter failed')
    console.log('Filtered list', shown)
    await push(13)
    await t.until("document.activeElement.dataset.key==='t80'", 'Limbo save room', 3000)
    await push(0)
    await t.until("app.G.run.af.side==='rd.rest.0'", 'travel by controller')
    console.log('Journal smoke passed')
  } else {
    await push(0)
    await t.until("app.nav.top?.id === 'welcome'", 'first-time menu')
    await push(13)
    if ((await t.focus()) !== 'bridge') await push(15)
    await t.until("document.activeElement.dataset.key==='bridge'", 'bridge')
    await push(0)
    await t.until("app.phase==='opening' && app.canSkip()", 'opening')
    await push(0)
    await t.until("app.phase==='playing' && !app.waited && app.G.run.tick>30", 'play', 30000)
    const x = await t.ev<number>('app.G.run.p.x')
    await push(15, 10)
    await t.until('app.G.run.p.x>' + x + '+0.35', 'movement')
    await push(0)
    await t.until('app.G.run.p.sup===null', 'jump')
    await push(2)
    await t.until('app.G.run.p.sup!==null', 'land')
    await push(1)
    await push(8)
    await t.until("app.nav.top?.id==='map'", 'View map')
    await push(1)
    await t.until('!app.nav.open', 'close map')
    await push(9)
    await t.until("app.nav.top?.id==='pause'", 'pause')
    await push(13)
    await push(1)
    await t.until("!app.nav.open&&app.phase==='playing'", 'resume')
    console.log('Pad smoke passed')
  }
} finally {
  await close()
}
