import { perform, delivery } from './performance.ts'
import { cathedralGun } from './cathedral.ts'
import type { App } from '../app/app.ts'
import { Siege, type Fight, fallTicks, spearCycle } from '../abyss/road/siege.ts'
import { h, picture } from './dom.ts'
import type { Screen } from './nav.ts'
import { clips } from '../content/watch.ts'
import sheet from '../content/ember.json' with { type: 'json' }
type Brush = CanvasRenderingContext2D
const images = new Map<string, HTMLImageElement>()
function asset(path: string) {
  let img = images.get(path)
  if (!img) {
    img = new Image()
    img.src = picture(path)
    images.set(path, img)
  }
  return img
}
function cel(
  c: Brush,
  src: string,
  u: number,
  v: number,
  w: number,
  h: number,
  x: number,
  y: number,
  size: number,
  face: number,
  t: number,
  base = 1,
) {
  const img = asset(src)
  if (!img.naturalWidth) return
  const width = (size * w) / h
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.scale(face, 1)
  c.imageSmoothingEnabled = false
  if (t > 0) {
    const a = c.globalAlpha
    c.globalAlpha = a * 0.54
    c.shadowBlur = 0
    for (const dir of [-1, 1]) {
      c.shadowOffsetX = dir * 2.4
      c.shadowColor = dir > 0 ? '#80d9f6' : '#ff86a5'
      c.drawImage(img, u, v, w, h, -width / 2, -base * size, width, size)
    }
    c.shadowOffsetX = 0
    c.globalAlpha = a
  }
  c.drawImage(img, u, v, w, h, -width / 2, -base * size, width, size)
  if (t > 0)
    for (let i = 0; i < 3; i++) {
      const row = Math.floor((0.5 + Math.sin(i * 43 + Math.floor(t * 8)) * 0.42) * (h - 3))
      c.drawImage(
        img,
        u,
        v + row,
        w,
        2,
        -width / 2 + (i % 2 ? 1 : -1) * 3.5,
        (-base + row / h) * size,
        width,
        (size * 2) / h,
      )
    }
  c.restore()
}
function kit(c: Brush, key: keyof typeof clips, x: number, y: number, size: number, face: number, t: number, row = 0) {
  const [w, h, , count, rate] = clips[key]
  const frame = Math.floor((t * 120) / rate) % (row === 2 ? 6 : count)
  cel(c, 'road/watch/' + key + '.png', frame * w, row * h, w, h, x, y, size, face, t)
}
function hero(c: Brush, isEmber: boolean, x: number, y: number, height: number, face: number, t: number, m?: Siege) {
  const hit = m && m.swing > 8,
    run = m && m.y > 0,
    move = m && (m.moving || m.dash > 16)
  if (isEmber) {
    const frames = hit ? sheet.wpn_whip_sweep : run ? sheet.jump : move ? sheet.run : sheet.idle
    const f = frames[hit ? Math.floor(((42 - m.swing) * frames.length) / 34) : Math.floor(t * 8) % frames.length]!
    cel(c, 'road/ember.webp', f[0]!, f[1]!, f[2]!, f[3]!, x, y, (height * f[3]!) / 90, face, t)
  } else {
    const [u, v] = hit
      ? [m.swing > 24 ? 256 : 512, 512]
      : m && m.guard > 18
        ? [768, 0]
        : run
          ? [1024, 1024]
          : move
            ? [512 + (Math.floor(t * 12) % 6) * 256, 256]
            : [(Math.floor(t * 2) % 2) * 256, 0]
    cel(c, 'painted/actors/courier/page-0.webp', u!, v!, 256, 256, x, y, height * 1.38, face, t, 0.9)
  }
}
function orra(c: Brush, x: number, y: number, size: number, t: number, casting = false) {
  cel(
    c,
    'painted/clean/afterfall/boss_angel/page-0.webp',
    casting ? 1536 : (Math.floor(t * 3) % 2) * 512,
    0,
    512,
    512,
    x,
    y,
    size,
    -1,
    t,
    0.71,
  )
}
function glow(c: Brush, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
export function actor(
  c: Brush,
  role: 'R' | 'E' | 'K',
  x: number,
  y: number,
  size: number,
  face: number,
  t: number,
  line: string,
  age: number,
  calm = false,
) {
  const src =
    role === 'R' ? 'painted/actors/courier/page-0.webp' : role === 'K' ? 'road/watch/heavy.png' : 'road/ember.webp'
  perform(c, role, asset(src), x, y, size, face, t, line, age, calm)
}
export function paintCast(
  canvas: HTMLCanvasElement,
  who: string,
  page: number,
  time: number,
  calm: boolean,
  muster: boolean,
  line = '',
  age = 0,
) {
  const c = canvas.getContext('2d')!,
    t = calm ? 0 : time
  if (!c) return
  c.clearRect(0, 0, 1320, 386)
  const speaker = who === 'E' ? 968 : who === 'R' ? 350 : muster ? 928 : 660
  glow(c, speaker, 232, 246, who === 'E' ? '#e3607275' : '#8bdffe62')
  c.fillStyle = '#0009'
  c.beginPath()
  c.ellipse(660, 349, 508, 23, 0, 0, Math.PI * 2)
  c.fill()
  c.globalAlpha = who === 'R' || who === '*' ? 1 : 0.66
  actor(c, 'R', 350, 350, 244, 1, t, who === 'R' ? line : '', age, calm)
  c.globalAlpha = who === 'E' || who === '*' ? 1 : 0.66
  if (!muster) actor(c, 'E', 968, 350, 233, -1, t, who === 'E' ? line : '', age, calm)
  c.globalAlpha = 1
  if (muster) actor(c, 'K', 928, 350, 321, -1, t, who === 'K' ? line : '', age, calm)
  else if (who === 'O' || who === 'G') orra(c, 660, 264 + 9 * Math.sin(t * 1.7), 342, t)
  else {
    const cast: Record<string, keyof typeof clips> = {
      K: 'kit',
      B: 'krampus',
      Y: 'music',
      D: 'imp',
      A: 'cook',
      N: 'bard',
      M: 'keeper',
      V: 'sentry',
    }
    const prop =
      cast[who] ??
      (['kit', 'blue', 'music', 'cook', 'thief', 'heavy', 'bishop', 'imp', 'eye', 'ferry', 'blue', 'camp'] as const)[
        page
      ]!
    const phrase = delivery(calm ? '' : line, age)
    const active = cast[who] && !calm
    c.save()
    c.translate(660, 345)
    if (active) c.rotate(0.022 * Math.sin(t * 3) + phrase.lift * 0.034)
    kit(c, prop, 0, 0, active ? 316 + phrase.stress * 6 : cast[who] ? 316 : prop === 'blue' ? 122 : 246, -1, t)
    c.restore()
  }
}
export class Battle {
  private m: Siege
  private canvas = h('canvas', { width: 1600, height: 900 })
  private accum = 0
  private wait = 0
  private app: App
  private kind: Fight
  private friends: string[]
  private finish: (ember: boolean) => void
  constructor(app: App, kind: Fight, friends: string[], finish: (ember: boolean) => void) {
    this.app = app
    this.kind = kind
    this.friends = friends
    this.finish = finish
    this.m = new Siege(kind, friends.length)
    app.sampler.flush()
  }
  screen(): Screen {
    const { app } = this
    const pause = () => {
      app.sampler.flush()
      const resume = () => {
        app.nav.pop('siegepause')
        app.sampler.flush()
      }
      const retry = () => {
        this.m = new Siege(this.kind, this.friends.length)
        resume()
      }
      app.nav.push({
        id: 'siegepause',
        first: 'continue',
        back: resume,
        build: () =>
          app.screens.panel(
            'Hold the line',
            'slim',
            null,
            [h('p', null, 'You can restart this encounter without losing your descent.')],
            [
              app.screens.btn({ key: 'continue', label: 'Continue' }, resume),
              app.screens.btn({ key: 'retry', label: 'Restart' }, retry),
              app.screens.btn({ key: 'suspend', label: 'Save & quit' }, () => void app.suspend()),
            ],
          ),
      })
    }
    return {
      id: 'siege',
      clear: true,
      back: pause,
      raw: (key, pad) => {
        if (app.settings.game.pause.includes(key)) {
          pause()
          return true
        }
        if (key === 'Digit4' || (pad && key === 'LS' && app.sampler.isDown('LB'))) this.m.swap()
        if (!this.m.hp && app.settings.menu.confirm.includes(key)) {
          this.m = new Siege(this.kind, this.friends.length)
          app.sampler.flush()
        }
        return true
      },
      build: () => h('section', { class: 'siege-frame', 'aria-label': 'The War Inside Your Skin' }, this.canvas),
    }
  }
  frame(dt: number) {
    if (document.hidden) return
    const { app, m } = this
    this.accum += dt * 1.2 * app.settings.rate
    while (this.accum >= 1) {
      this.accum--
      const input = app.sampler.sample(m.tick + 1, m.y > 0)
      m.step(input)
      if (m.signal && m.signal !== 'strike') app.audio.ui(m.signal === 'hurt' ? 'Back' : 'Confirm')
    }
    this.paint()
    if (m.done && (this.wait += dt) > 0.7) {
      app.nav.pop('siege')
      app.sampler.flush()
      this.finish(m.ember)
    }
  }
  private paint() {
    const { m, app, canvas } = this,
      c = canvas.getContext('2d')!,
      t = app.settings.calm ? 0 : m.tick / 120
    if (!c) return
    const pad = app.sampler.device === 'pad',
      swap = pad ? 'L1 + L3' : '4'
    const bg = asset('ui/scene/' + { bridge: 'tower', gun: 'foundry', bell: 'nadir' }[m.kind] + '.webp')
    c.fillStyle = '#110c17'
    c.fillRect(0, 0, 1600, 900)
    if (bg.naturalWidth) c.drawImage(bg, 0, 0, 1600, 900)
    c.fillStyle = '#0b08147d'
    c.fillRect(0, 0, 1600, 900)
    const text = (msg: string, x: number, y: number, size = 29, color = '#fff1d4') => {
      c.font = 'bold ' + size + 'px Georgia'
      c.fillStyle = color
      c.textAlign = 'center'
      c.shadowColor = '#000'
      c.shadowBlur = 7
      c.fillText(msg, x, y, 1496)
      c.shadowBlur = 0
    }
    const ground = 716,
      py = ground - m.y,
      stage = m.stage
    const deck = (x: number, y: number, w: number) => {
      c.fillStyle = '#120d18'
      c.fillRect(x, y, w, 70)
      c.fillStyle = '#b79568'
      c.fillRect(x, y, w, 4)
      c.fillStyle = '#47323b'
      for (let i = 0; i < w - 10; i += 50) c.fillRect(x + i + 1, y + 7, 48, 14)
    }
    const shift = m.pull ? 330 * (1 - m.pull / 85) : 0
    deck(0, ground + shift, 1600)
    let task = '',
      sub = ''
    if (m.kind === 'bridge') {
      kit(c, 'statue', 245, ground, 470, 1, t)
      kit(c, 'bones', 521, ground, 168, 1, t)
      glow(c, 1480, 550, 245, '#ffc86b90')
      kit(c, 'blue', 1480, ground, 170, 1, t)
      task = !stage
        ? 'Switch   ·   ' + swap
        : m.enemies.length
          ? 'Break the angel’s hold on the dead'
          : 'Cross the crypt to the blue flame  ›'
      sub = !stage
        ? 'Three knocks come back from inside the tomb.'
        : 'In the crypt   /   ' + m.enemies.length + ' bound'
    } else if (m.kind === 'gun') {
      const escape = stage === 2 ? Math.min(1, m.charge / 47) : 0
      cathedralGun(c, asset('road/cathedral-gun.png'), m, t, app.settings.calm)
      const deckY = 405 + escape * 295
      kit(c, 'kit', 1220 + 170 * escape, deckY, 228, -1, t)
      kit(c, 'imp', 1322 + 142 * escape, deckY, 152, -1, t)
      for (const x of [480, 1260]) kit(c, 'mine', x, ground, 160, 1, t)
      if (stage === 2) glow(c, 751, 267, 520, '#ffe8a1d0')
      else {
        glow(c, m.cannon, 542, 142, '#ffae658c')
        text('▼', m.cannon, 520, 36)
        c.fillStyle = '#ffd385'
        c.fillRect(m.cannon - 85, 540, (170 * m.charge) / 72, 7)
      }
      task =
        stage === 2
          ? 'Get clear, Kit!'
          : stage === 1 && m.enemies.length
            ? 'Clear the gun crew'
            : (stage === 0 ? 'Ember   ·   Light the powder train' : 'Rook   ·   Turn the barrel') +
              '    /    Hold strike at the marker'
      sub = stage < 2 && m.ember !== (stage === 0) ? 'Switch   ·   ' + swap : 'Cathedral gun   /   Wrath'
    } else {
      const u = m.upper
      for (const x of [u - 167, u + 167]) {
        c.strokeStyle = '#ba9b6d'
        c.lineWidth = 5
        for (let i = 0; i < 386 + shift; i += 28) {
          c.beginPath()
          c.ellipse(x, i + ((m.floor + shift) % 28) - 24, 8, 18, 0, 0, Math.PI * 2)
          c.stroke()
        }
      }
      deck(u - 206, ground - 330 + shift, 412)
      orra(c, 800, 450, 405, t, m.phase > spearCycle - 65)
      if (stage < 3) {
        if (m.latch === 0) {
          glow(c, m.ring, 592, 148, '#ff714e90')
          kit(c, 'burning', m.ring, ground - 12, 210, 1, t)
          text('▼', m.ring, 500)
        }
        if (m.phase > spearCycle - 65) {
          c.fillStyle = '#ff905a55'
          c.fillRect(m.target - 100, 200, 200, 513)
          c.fillStyle = '#ffe0a5'
          c.fillRect(m.target - 5, 215, 10, (m.phase - spearCycle + 65) * 7.6)
        }
        if (m.latch === 2) glow(c, u, 365, 130, '#a3fff0b5')
      }
      sub = 'Orra, Angel of Muster    /    ' + stage + ' of 3 chains broken'
      task = m.ready
        ? 'Switch   ·   ' + swap + '    /    Catch the chain together'
        : m.latch === 2
          ? 'Grapple the returning platform'
          : m.latch === 0
            ? 'Ember   ·   Strike the burning seal'
            : 'Rook   ·   Hold parry in the spear’s light'
      if (m.aided && m.effect) text(this.friends[m.aided - 1] + '   ·   +1 heart', 800, 198, 24, '#98ebed')
      if (m.pull) {
        c.strokeStyle = '#f3c878'
        c.lineWidth = 4
        c.beginPath()
        c.moveTo(m.x, py + shift - 95)
        c.lineTo(u, ground - 330 + shift)
        c.stroke()
      }
      if (!m.ready) hero(c, !m.ember, m.x - m.face * 104, py + shift, 111, m.face, t)
    }
    for (const e of m.fallen) {
      const p = (m.tick - e.tick) / fallTicks
      const flying = e.kind === 'burning' || e.kind === 'head'
      const row = flying ? 1 : 3
      const count = e.kind === 'burning' ? 7 : flying ? 6 : 8
      const x = e.x - e.face * (app.settings.calm ? 0 : 19 * Math.sin(p * 2.9))
      const foot = ground - e.y
      c.save()
      c.globalAlpha = 1 - p ** 3
      cel(
        c,
        'road/watch/' + e.kind + '.png',
        64 * Math.min(count - 1, Math.floor(p * count)),
        row * 64,
        64,
        64,
        x,
        foot,
        262,
        e.face,
        t,
      )
      glow(c, x, foot - 91, 45 + 100 * p, flying ? '#6dceff82' : '#ff824f73')
      if (!app.settings.calm)
        for (let j = 0; j < 16; j++) {
          const a = j * 2.4,
            r = (40 + 8 * (j % 9)) * p
          c.fillStyle = j % 2 ? '#ffebac' : '#81ebfe'
          c.fillRect(x + Math.cos(a) * r, foot - 88 + Math.sin(a) * r + 98 * p * p - 55 * p, 4, 7)
        }
      c.restore()
    }
    for (const e of m.enemies) {
      if (e.wind < 52) {
        glow(c, e.x, ground - e.y - 76, 119, '#fa5f4da0')
        text('!', e.x, ground - e.y - 206)
      }
      c.globalAlpha = e.hurt ? 0.65 : 1
      kit(c, e.kind, e.x, ground - e.y, 262, m.x < e.x ? -1 : 1, t, e.y ? 0 : e.wind < 50 ? 2 : 1)
      c.globalAlpha = 1
      c.fillStyle = '#e77970'
      c.fillRect(e.x - 34, ground - e.y - 181, e.hp * 22, 5)
    }
    for (const b of m.bolts) {
      glow(c, b.x, ground - b.y, 46, '#ff7211ff')
      c.fillStyle = '#fff'
      c.fillRect(b.x - 10, ground - b.y - 4, 20, 8)
    }
    const y = py + shift
    if (m.hurt || m.effect) glow(c, m.x, y - 72, 175, m.hurt ? '#ff304b8e' : '#5bfff0b0')
    hero(c, m.ember, m.x, y, 140, m.face, t, m)
    if (m.guard > 18 || m.swing > 20) {
      c.beginPath()
      c.arc(
        m.x,
        y - 80,
        m.guard > 18 ? 94 : 176,
        m.face === 1 ? -0.95 : Math.PI - 0.95,
        m.face === 1 ? 0.95 : Math.PI + 0.95,
      )
      c.lineWidth = 7
      c.strokeStyle = m.guard > 18 ? '#91e5ff' : '#ffd68d'
      c.stroke()
    }
    c.fillStyle = '#090710ef'
    c.fillRect(0, 0, 1600, 146)
    c.fillRect(0, 766, 1600, 134)
    text(sub, 800, 52, 25, '#ceab73')
    text(task, 800, 107, 38)
    text((m.ember ? 'Ember' : 'Rook') + '    ' + '♥ '.repeat(m.hp) + '      Switch   ' + swap, 800, 814, 28, '#ffa4a5')
    text(
      pad
        ? 'Stick  Move     ×  Jump     □  Strike     R1  Grapple     L2  Parry     Options  Pause'
        : 'A D  Move     Space  Jump     J  Strike     L  Grapple     H  Parry     Esc  Pause',
      800,
      864,
      25,
    )
    if (!m.hp || m.done) {
      c.fillStyle = '#060613bf'
      c.fillRect(0, 0, 1600, 900)
      text(!m.hp ? 'Knock again    /    ' + (pad ? '×' : 'Enter') : 'Three knocks.', 800, 458, 60)
    }
  }
}
