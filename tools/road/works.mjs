/** Pack the painted plates. No drawing routines or procedural prop fallbacks. */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
const sharp = createRequire(resolve('../ArtTools/package.json'))('sharp')
const source = 'tools/road/paint/'
const layout = JSON.parse(readFileSync(source + 'layout.json'))
const plates = {}
function register(file, names, frames) {
  const ids = names.split(' ')
  if (ids.length !== frames.length) throw Error(file)
  ids.forEach((id, i) => (plates[id] = [source + file + '.png', ...frames[i]]))
}
// Bounds are in source pixels. Trim the transparent margins without clipping edge light.
register(
  'cathedral',
  'door valve wheel bracket chain beam grate ball pendant spikes sign-way sign-risk sign-safe sack banner mirror jaw net tassel hand picture scope piano chair shelf',
  [
    [7, 0, 277, 279],
    [283, 5, 513, 276],
    [516, 9, 768, 267],
    [771, 3, 998, 262],
    [1080, 0, 1184, 276],
    [4, 328, 274, 459],
    [281, 276, 496, 506],
    [514, 269, 744, 512],
    [792, 265, 947, 521],
    [989, 277, 1250, 508],
    [11, 509, 267, 750],
    [279, 508, 499, 756],
    [505, 509, 735, 754],
    [752, 523, 974, 744],
    [991, 511, 1243, 755],
    [44, 753, 218, 987],
    [254, 791, 505, 972],
    [506, 756, 749, 985],
    [781, 745, 938, 982],
    [966, 753, 1244, 986],
    [5, 989, 268, 1246],
    [269, 983, 489, 1249],
    [490, 987, 756, 1254],
    [773, 985, 965, 1249],
    [975, 985, 1254, 1246],
  ],
)
register(
  'station',
  'table market desk target quadrant arm board bed plinth organ post lift plaque pot weight page fulcrum wreath arrow diamond bubble mist wave fall fire',
  [
    [0, 55, 251, 219],
    [253, 12, 499, 234],
    [512, 7, 751, 239],
    [783, 0, 974, 241],
    [1044, 0, 1236, 240],
    [40, 251, 204, 500],
    [267, 250, 489, 500],
    [500, 270, 756, 493],
    [790, 265, 968, 499],
    [1026, 246, 1231, 500],
    [76, 502, 175, 752],
    [266, 501, 486, 751],
    [495, 550, 754, 700],
    [766, 510, 990, 749],
    [1065, 506, 1195, 754],
    [18, 755, 228, 996],
    [254, 791, 494, 975],
    [498, 749, 754, 999],
    [810, 753, 944, 992],
    [1032, 763, 1214, 993],
    [15, 1004, 236, 1231],
    [251, 1000, 494, 1254],
    [496, 1018, 757, 1222],
    [762, 997, 1004, 1246],
    [1007, 998, 1254, 1254],
  ],
)
register('silver', 'glow spark runes shade ray wisp slash trim surface caustic rain drop shock blade spray flames', [
  [0, 0, 327, 330],
  [338, 9, 618, 317],
  [630, 0, 950, 331],
  [957, 0, 1272, 342],
  [0, 337, 313, 620],
  [321, 398, 634, 558],
  [639, 391, 951, 548],
  [958, 421, 1272, 514],
  [0, 678, 320, 851],
  [323, 630, 639, 895],
  [646, 611, 943, 902],
  [1031, 635, 1198, 856],
  [0, 965, 320, 1168],
  [326, 1005, 640, 1120],
  [649, 904, 943, 1222],
  [949, 942, 1272, 1151],
])
register('abyss', 'eye chandelier butterfly raven blood slime mud ice hook links briar portal spirit heart book bell', [
  [0, 56, 314, 314],
  [323, 0, 621, 345],
  [623, 70, 969, 305],
  [975, 40, 1246, 315],
  [3, 371, 312, 577],
  [320, 369, 628, 580],
  [633, 369, 948, 578],
  [953, 361, 1266, 582],
  [13, 601, 283, 899],
  [318, 686, 631, 805],
  [634, 665, 948, 819],
  [961, 603, 1266, 900],
  [0, 903, 316, 1243],
  [344, 901, 600, 1208],
  [629, 942, 963, 1170],
  [990, 902, 1250, 1215],
])
register('haven', 'scales stone hourglass dummy dock house rod lever books stall arch crate candles linen flag plant', [
  [12, 0, 304, 308],
  [340, 0, 609, 308],
  [695, 0, 883, 311],
  [986, 0, 1230, 312],
  [4, 390, 318, 599],
  [338, 311, 614, 622],
  [670, 312, 956, 622],
  [966, 320, 1239, 625],
  [1, 670, 318, 896],
  [319, 624, 632, 906],
  [637, 624, 947, 912],
  [971, 640, 1240, 912],
  [32, 906, 299, 1244],
  [320, 941, 620, 1220],
  [704, 913, 903, 1233],
  [966, 930, 1226, 1222],
])
register(
  'brass',
  'window clock letter key blueGate rose lily oak deadTree lamp train village leviathan koi firefly meal note whiteFlag armor quill ruby amethyst sapphire emerald sun',
  [
    [35, 0, 243, 253],
    [264, 0, 501, 254],
    [506, 19, 742, 233],
    [749, 18, 973, 248],
    [994, 0, 1254, 254],
    [6, 258, 259, 504],
    [263, 256, 489, 506],
    [491, 255, 755, 505],
    [756, 256, 994, 505],
    [1042, 256, 1209, 506],
    [0, 535, 264, 720],
    [265, 510, 495, 718],
    [497, 518, 756, 733],
    [757, 521, 1007, 712],
    [1025, 534, 1248, 718],
    [0, 761, 267, 960],
    [297, 749, 468, 971],
    [515, 741, 739, 979],
    [766, 737, 985, 977],
    [1032, 740, 1250, 979],
    [10, 980, 244, 1246],
    [267, 980, 490, 1246],
    [505, 980, 747, 1246],
    [763, 980, 977, 1246],
    [997, 980, 1251, 1246],
  ],
)
const alias = { foot: 'fulcrum', rail: 'trim', side: 'wisp', fade: 'shade' }
const size = {
  trim: [320, 76],
  slash: [320, 138],
  glow: [128, 128],
  spark: [128, 128],
  runes: [192, 192],
  arrow: [80, 144],
  links: [272, 90],
  briar: [302, 110],
}
const worlds = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery', 'nadir']
for (const [i, world] of worlds.entries()) {
  const trim = 'public/art/' + world + '/trim.webp'
  plates['local' + i] = ['public/art/' + world + '/props.webp', 0, 0, 512, 512]
  plates['doorH' + i] = [trim, 0, 65, 504, 212]
  plates['doorV' + i] = [trim, 74, 67, 190, 426]
  alias['cloth' + i] = 'banner'
  alias['spike' + i] = i % 2 ? 'briar' : 'spikes'
  alias['boss' + i] = ['bell', 'heart', 'jaw', 'wheel', 'ball', 'eye', 'briar', 'mirror', 'diamond', 'portal'][i]
}
const sources = {},
  frames = []
for (const id of new Set([...Object.keys(layout), ...Object.keys(plates)])) {
  const key = alias[id] ?? id
  if (!plates[key]) throw Error(id)
  const [file, left, top, x, y] = plates[key]
  const [width, height] = layout[id] ?? size[id] ?? [x - left, y - top]
  sources[id] = [key, ...plates[key]]
  frames.push({ id, width, height, file, rect: { left, top, width: x - left, height: y - top } })
}
mkdirSync('src/ui/paint', { recursive: true })
for (const id of ['blade', 'trim', 'wreath', 'heart', 'slash', 'diamond', 'bell', 'hook']) {
  const f = frames.find((o) => o.id === id)
  await sharp(f.file)
    .extract(f.rect)
    .resize({ width: 152, height: 152, fit: 'inside' })
    .webp({ quality: 95 })
    .toFile('src/ui/paint/' + id + '.webp')
}
const parts = {},
  layers = []
let x = 4,
  y = 4,
  row = 0
const width = 3072
for (const f of frames.sort((a, b) => b.height - a.height)) {
  if (x + f.width + 4 > width) {
    x = 4
    y += row + 8
    row = 0
  }
  const input = await sharp(f.file).extract(f.rect).resize(f.width, f.height, { fit: 'fill' }).png().toBuffer()
  layers.push({ input, left: x, top: y })
  parts[f.id] = [x, y, f.width, f.height]
  x += f.width + 8
  row = Math.max(row, f.height)
}
const height = y + row + 4
await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
  .composite(layers)
  .webp({ quality: 94, alphaQuality: 100 })
  .toFile('public/road/works.webp')
writeFileSync('tools/road/paint/sources.json', JSON.stringify(sources, null, 1))
writeFileSync(
  'src/view/road-parts.ts',
  '// Packed by tools/road/works.mjs. All bounds refer to painted sprites.\n// prettier-ignore\nexport const PARTS = {\n' +
    Object.keys(parts)
      .sort()
      .map((id) => "  '" + id + "': [" + parts[id].join(', ') + '],')
      .join('\n') +
    '\n} as const\nexport type PartName = keyof typeof PARTS\n',
)
console.log(frames.length + ' sprites', width, height)
