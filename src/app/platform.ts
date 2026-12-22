import { BrowserBackend, DesktopBackend, MemoryBackend, SmallBackend, type Backend } from '../save/backend.ts'

/** Everything that differs between the browser and the desktop shell. */
export interface Platform {
  desktop: boolean
  media: string
  storage(): Promise<Backend>
  saveText(name: string, text: string): Promise<boolean>
  pickText(): Promise<string | null>
  /** Writes a PNG picture where the player asks for it. */
  saveImage(name: string, image: Blob): Promise<boolean>
  fullscreen(on: boolean): Promise<void>
  isFull(): boolean
  quit(): Promise<void>
  onClose(f: () => Promise<void>): void
}
type Invoke = <T>(cmd: string, args?: Record<string, unknown> | Uint8Array, options?: { headers: Record<string, string> }) => Promise<T> // prettier-ignore
/** Hands a file to the browser's own download. */
function download(name: string, file: Blob) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return true
}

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
    return download(name, new Blob([text], { type: 'application/json' }))
  },
  saveImage: async (name, image) => download(name, image),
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
    // Raw bytes avoid a copy of the whole picture as text. The name travels as a header.
    saveImage: async (name, image) =>
      invoke<boolean>('export_image', new Uint8Array(await image.arrayBuffer()), { headers: { 'x-name': name } }),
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
