import { BrowserBackend, DesktopBackend, MemoryBackend, SmallBackend, type Backend } from '../save/backend.ts'

/** Everything that differs between the browser and the desktop shell. */
export interface Platform {
  desktop: boolean
  media: string
  storage(): Promise<Backend>
  saveText(name: string, text: string): Promise<boolean>
  pickText(): Promise<string | null>
  fullscreen(on: boolean): Promise<void>
  isFull(): boolean
  quit(): Promise<void>
  onClose(f: () => Promise<void>): void
}
type Invoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>

const web: Platform = {
  desktop: false,
  media: './',
  async storage() {
    if (new URLSearchParams(location.search).get('storage') === 'off') throw new Error('Storage is switched off')
    try {
      return await BrowserBackend.open()
    } catch {
      const s = window.localStorage
      s.setItem('vv.probe', '1')
      s.removeItem('vv.probe')
      return new SmallBackend(s)
    }
  },
  async saveText(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    return true
  },
  pickText() {
    return new Promise((ok, no) => {
      const i = document.createElement('input')
      i.type = 'file'
      i.accept = '.json,application/json'
      i.addEventListener('cancel', () => ok(null))
      i.addEventListener('change', () => {
        const f = i.files?.[0]
        if (!f) return ok(null)
        if (f.size > 9 * 1024 * 1024) return no(new Error('This file is larger than 8 MiB.'))
        f.text().then(ok, no)
      })
      i.click()
    })
  },
  async fullscreen(on) {
    try {
      if (on && !document.fullscreenElement) await document.documentElement.requestFullscreen()
      else if (!on && document.fullscreenElement) await document.exitFullscreen()
    } catch {
      // The browser refused. The setting stays available for another try.
    }
  },
  isFull: () => !!document.fullscreenElement,
  async quit() {},
  onClose(f) {
    addEventListener('pagehide', () => void f())
  },
}

async function native(): Promise<Platform> {
  const core = await import('@tauri-apps/api/core')
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  const invoke = core.invoke as Invoke
  const win = getCurrentWindow()
  let full = await win.isFullscreen().catch(() => false)
  return {
    desktop: true,
    // Artwork and audio stay outside the executable and arrive through a read-only protocol.
    media: core.convertFileSrc('', 'media'),
    storage: async () => new DesktopBackend(invoke),
    saveText: (name, text) => invoke<boolean>('export_text', { name, text }),
    pickText: () => invoke<string | null>('import_text'),
    async fullscreen(on) {
      full = on
      await win.setFullscreen(on)
    },
    isFull: () => full,
    quit: () => invoke<void>('quit'),
    onClose(f) {
      void win.onCloseRequested(async (e) => {
        e.preventDefault()
        await f()
        await invoke('quit')
      })
    },
  }
}
export const findPlatform = (): Promise<Platform> => ('__TAURI_INTERNALS__' in window ? native() : Promise.resolve(web))
export const volatile = (): Backend => new MemoryBackend()
