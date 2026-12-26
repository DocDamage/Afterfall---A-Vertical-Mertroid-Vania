import './ui/style.css'
import './ui/living.css'
import './ui/unbound.css'
import { App } from './app/app.ts'
import { findPlatform } from './app/platform.ts'

declare const __VERSION__: string

const canvas = document.querySelector<HTMLCanvasElement>('#view')!
const frame = document.querySelector<HTMLElement>('#frame')!
const veil = document.querySelector<HTMLElement>('#veil')!

try {
  const app = new App(await findPlatform(), __VERSION__, { canvas, frame, veil })
  // Development builds expose the app so tests can drive it. Release builds do so only with an explicit flag.
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('test')) Object.assign(window, { app })
  await app.boot(canvas)
} catch (e) {
  const p = document.createElement('p')
  p.setAttribute('role', 'alert')
  p.style.cssText =
    'position:fixed;inset:0;display:grid;place-content:center;text-align:center;padding:10vw;font:22px/1.5 system-ui'
  p.textContent = `Go to Hell : GOD Won't Follow could not start. A graphics device with WebGL 2 is required. (${e instanceof Error ? e.message : String(e)})`
  document.body.append(p)
}
