/** Packs Aseprite's frame data and sheet exports, leaving source poses and durations intact. */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, readdirSync, copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const sharp = createRequire(resolve('../ArtTools/package.json'))('sharp')
const from = process.argv[2] ?? 'tools/road/ember'
const files = 'tools/road/ember'
const names =
  'death fall hurt idle jump run walk air_dash air_hurt air_slash air_up cast crouch_in dash_attack def_air_parry def_backhop_guard def_crouch_parry def_knee_slide_duck def_sidestep_sway double_jump down_strike fast_fall heavy_slash land ledge_climb ledge_hang low_slash mv_air_dash_down_right mv_air_dash_up_right parry pk_wall_kick_back slash_2 slash_3 sup_moonfall_slash swim travel_free_roll turn wall_climb chaos_wall_slide chaos_hook_pull chaos_swing wpn_greataxe_cleave wpn_spear_thrust wpn_whip_crack wpn_whip_sweep rpg_spin_chair_lean'.split(
    ' ',
  )
for (const f of readdirSync(from))
  if (/^(weapon_|travel_\w+_(combat_ready_idle|run|jump|walk)\.png)/.test(f) && f.endsWith('.png'))
    names.push(f.slice(0, -4))
const width = 3072
let x = 4,
  y = 4,
  row = 0
const table = {},
  images = []
for (const name of new Set(names)) {
  const file = files + '/' + name
  for (const type of ['.png', '.json'])
    if (!existsSync(file + type)) copyFileSync(from + '/' + name + type, file + type)
  const meta = JSON.parse(readFileSync(file + '.json'))
  const { data, info } = await sharp(file + '.png')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  table[name] = []
  for (const { frame: f, duration } of meta.frames) {
    let a = f.w,
      b = f.h,
      c = 0,
      d = 0
    for (let j = 0; j < f.h; j++)
      for (let i = 0; i < f.w; i++)
        if (data[4 * ((f.y + j) * info.width + f.x + i) + 3] > 0) {
          a = Math.min(a, i)
          b = Math.min(b, j)
          c = Math.max(c, i)
          d = Math.max(d, j)
        }
    if (a > c) throw Error('empty ' + name)
    const w = c - a + 1,
      h = d - b + 1
    if (x + w + 4 > width) {
      x = 4
      y += row + 8
      row = 0
    }
    const input = await sharp(data, { raw: info })
      .extract({ left: f.x + a, top: f.y + b, width: w, height: h })
      .png()
      .toBuffer()
    images.push({ input, left: x, top: y })
    table[name].push([x, y, w, h, a + w / 2 - f.w / 2, f.h / 2 + 47 - b - h / 2, duration])
    x += w + 8
    row = Math.max(row, h)
  }
}
const height = y + row + 4
await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
  .composite(images)
  .webp({ lossless: true })
  .toFile('public/road/ember.webp')
writeFileSync('src/content/ember.json', JSON.stringify(table))
console.log(Object.keys(table).length, images.length, width, height)
