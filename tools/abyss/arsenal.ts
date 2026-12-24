/**
 * Run from game with node tools/abyss/arsenal.ts --gravity.
 * Baseline uses the legacy Gravity rules. --after selects the three weapons in revision 1. --current uses all weapons in revision 2.
 * --giants enables the 27 giants. Add --hearts for the Bells and Thread heart bonuses.
 * --compare runs isolated guardian drills, --spacing varies aim distance, --archive exports completed traces.
 * --archive --verify additionally replays every tick. --one NAME restricts the campaign or archive to one weapon.
 * Each worker resumes its last completed room. The saved state always comes from the game's step or menu commands.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { spawn } from 'node:child_process'
import { first, shaft } from './witness.ts'
import { abyssContent } from '../../src/abyss/registry.ts'
import { isShaft } from '../../src/abyss/state.ts'
import { FAMILY } from '../../src/unbound/state.ts'
import { BIT, frameFrom } from '../../src/input/frame.ts'
import { play as replay, stateDigest, type Item, type Trace } from '../../src/input/trace.ts'
import { step } from '../../src/sim/step.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { clone } from '../../src/world/prover.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { idle } from '../../src/input/frame.ts'
import { context, geoFor } from '../../src/sim/kit.ts'
import type { GameState } from '../../src/sim/types.ts'
import { flying, beat } from '../../src/abyss/arena.ts'
const C = abyssContent(),
  args = process.argv.slice(2)
if (args.includes('--one') && !FAMILY.includes(args[args.indexOf('--one') + 1] ?? '')) throw Error('Unknown weapon')
if (!args.includes('--gravity')) throw Error('Use --gravity')
if (args.includes('--hearts') && !args.includes('--giants')) throw Error('Use --hearts together with --giants')
const tuning = args.includes('--hearts') ? 3 : args.includes('--current') ? 2 : args.includes('--after') ? 1 : undefined
const dir =
  'reports/arsenal/' +
  (tuning === 3
    ? 'hearts'
    : args.includes('--giants')
      ? 'giants-final'
      : tuning === 2
        ? 'current'
        : tuning === 1
          ? 'tuned'
          : 'before')
mkdirSync(dir, { recursive: true })
type Run = { G: GameState; items: Item[]; prior: number }
function play(r: Run, m: number) {
  const last = r.items.at(-1)
  if (Array.isArray(last) && last[0] === m) last[1]++
  else r.items.push([m, 1])
  step(r.G, frameFrom(r.G.run!.tick + 1, m, r.prior), C)
  r.prior = m
}
function fresh(w: string) {
  const G = first(w, tuning)
  if (G.run!.weapon !== w) throw Error('Loadout ' + G.run!.weapon + ' instead of ' + w)
  const vow = { type: 'af', do: 'abyss', act: 'vow', n: 2 } as const
  if (!applyCommand(G, vow, C).ok) throw Error('vow')
  const r: Run = { G, prior: 0, items: [vow] }
  for (let i = 0; i < 500 && !isShaft(G.run!.ord); i++) play(r, BIT.down | (i % 12 === 1 ? BIT.jump : 0))
  if (!isShaft(G.run!.ord)) throw Error('bridge')
  return r
}
function follow(r: Run, variant: number) {
  const R = r.G.run!,
    p = R.p,
    b = R.boss!,
    a = R.af!.ab!.sin!.arena
  const dx = b.x - p.x,
    dy = b.y - p.y,
    t = R.act
  const distance = args.includes('--spacing') ? Math.max(0.5, C.weapons[R.weapon].reach - 0.7) : 0.85
  let m = Math.abs(dx) > distance || p.face * dx < 0 ? (dx > 0 ? BIT.right : BIT.left) : 0
  if (args.includes('--spacing') && Math.abs(dx) < distance - 0.6 && Math.abs(p.x) < 11 && t % 9 > 1)
    m = dx > 0 ? BIT.left : BIT.right
  if (a && flying(a)) {
    if (Math.abs(dy) > 0.65) m |= dy > 0 ? BIT.up : BIT.down
  } else if (dy * p.g > 1.6 && p.sup && t % 6 === 0) m |= BIT.jump
  if (dy > 1.6) m |= BIT.up
  if (dy < -1.6 && !p.sup) m |= BIT.down
  if (variant >= 6 && a && beat(a) >= 42 && beat(a) < 91 && Math.hypot(p.x - a.aim, p.y - a.ay) < 2.7) {
    const flee = a.aim < 0 ? BIT.right : BIT.left
    return flee | (beat(a) === 62 ? BIT.dash : 0)
  }
  if (variant >= 12 && t % 94 === variant && Math.abs(dx) < 3) return m | BIT.dash
  if (a && beat(a) === 74 && Math.abs(a.aim - p.x) < 2.5) return m | BIT.parry
  if (variant >= 2 && t % 20 === 1 && R.soul >= 100 && Math.abs(dx) < 5) return m | BIT.super
  if (t % (variant >= 6 ? variant + 1 : variant % 2 ? 13 : 9) === 0)
    m |= variant % 3 === 1 && t % 2 === 0 ? BIT.heavy : BIT.strike
  return m
}
function battle(r: Run) {
  const ord = r.G.run!.ord
  for (let attempt = 0; attempt < 22; attempt++) {
    const trial: Run = { G: clone(r.G), items: [], prior: r.prior }
    const R = trial.G.run!
    for (let t = 0; t < 5500 && !R.over && R.ord === ord && !R.ask; t++) {
      if (R.boss?.mode === 'dead' || !R.boss)
        play(trial, Math.abs(R.p.x) > 1 ? (R.p.x < 0 ? BIT.right : BIT.left) : BIT.down)
      else play(trial, follow(trial, attempt))
    }
    if (attempt >= 5) console.log(R.weapon, ord, attempt, R.over, R.hp, R.boss?.hp, R.p.x, R.p.y)
    if (R.over === 'won' || (!R.over && R.ord !== ord)) {
      r.G = trial.G
      r.items.push(...trial.items)
      r.prior = trial.prior
      return attempt
    }
  }
  throw Error('guardian ' + ord)
}
function rest(r: Run) {
  const R = r.G.run!,
    ord = R.ord,
    x = geoFor(C, R, ord)!.props.find((p) => p.kind === 'exit')!.x
  for (let i = 0; i < 700 && !R.ask; i++) {
    const dx = x - R.p.x
    play(r, Math.abs(dx) > 0.45 ? (dx > 0 ? BIT.right : BIT.left) : i % 5 === 0 ? BIT.interact : 0)
  }
  if (R.ask !== 'exit' || !applyCommand(r.G, { type: 'exit' }, C).ok)
    throw Error('rest ' + ord + ' ' + R.ask + ' ' + R.p.x + ' ' + x)
  r.items.push({ type: 'exit' })
}
function run(w: string) {
  const path = dir + '/' + w + '.gz'
  const r: Run = existsSync(path) ? JSON.parse(gunzipSync(readFileSync(path)).toString()) : fresh(w)
  for (let i = 0; i < 35 && !r.G.run!.over; i++) {
    const R = r.G.run!
    console.log(w, R.ord, R.tick, R.hp)
    if (isShaft(R.ord)) {
      const next = shaft(r, true)
      r.items.push(...next.items)
      r.G = next.G
      r.prior = next.prior
    } else if (R.ord % 5 === 0) rest(r)
    else console.log(w, 'attempt', battle(r))
    if (r.G.run!.weapon !== w) throw Error('changed weapon')
    writeFileSync(path, gzipSync(JSON.stringify(r)))
  }
  if (r.G.run!.over !== 'won') throw Error('incomplete')
  console.log('WON', w, r.G.run!.tick, stateDigest(r.G))
}
function compare() {
  const results = []
  for (const weapon of FAMILY) {
    if (!selected.includes(weapon)) continue
    if (
      args.includes('--spacing') &&
      !['whip', 'gauntlets', 'scythe', 'razor', 'spear', 'grimoire', 'bells', 'thread'].includes(weapon)
    )
      continue
    const G = first(weapon, tuning)
    if (G.run!.weapon !== weapon) throw Error('wrong slot ' + weapon + ' ' + G.run!.weapon)
    for (const ord of [4, 14, 34, 44]) {
      const origin = clone(G)
      enterRoom(context(C, origin, idle()), ord, true)
      for (const style of [0, 1, 3, 4]) {
        const r: Run = { G: clone(origin), items: [], prior: 0 },
          R = r.G.run!,
          boss = R.boss!
        let min = R.hp,
          damage = 0,
          elapsed = 0
        for (; elapsed < 2400 && !R.over && boss.mode !== 'dead'; elapsed++) {
          const hp = R.hp
          play(r, follow(r, style))
          min = Math.min(min, R.hp)
          damage += Math.max(0, hp - R.hp)
        }
        results.push({ weapon, ord, style, min, damage, elapsed, left: boss.hp })
      }
    }
    writeFileSync(dir + (args.includes('--spacing') ? '/spacing.json' : '/controlled.json'), JSON.stringify(results))
    console.log('sampled', weapon)
  }
}
const selected = FAMILY.filter(
  (w) => (tuning !== 1 || ['whip', 'gauntlets', 'razor'].includes(w)) && !args.includes('--skip-' + w),
)
function archive(w: string) {
  const r: Run = JSON.parse(gunzipSync(readFileSync(dir + '/' + w + '.gz')).toString())
  const R = r.G.run!,
    m = r.G.af!.ab!.memory!,
    seals = R.af!.ab!.s.cleared
  const ticks = r.items.reduce((n, i) => n + (Array.isArray(i) ? i[1] : 0), 0)
  if (
    ticks !== R.tick ||
    R.over !== 'won' ||
    R.weapon !== w ||
    seals.length !== 76 ||
    new Set(seals).size !== 76 ||
    m.won.length !== 10 ||
    (args.includes('--giants') && R.af!.ab!.sin!.giants?.length !== 27) ||
    !m.won.includes(46)
  )
    throw Error('Incomplete campaign ' + w)
  if (
    r.items.some(
      (i) =>
        !Array.isArray(i) &&
        i.type !== 'exit' &&
        !(i.type === 'af' && i.do === 'abyss' && i.act === 'vow' && i.n === 2),
    )
  )
    throw Error('Unexpected command')
  const trace: Trace = {
    v: 2,
    rules: 1,
    rev: C.revision,
    mode: 'campaign',
    start: 0,
    seed: R.seed,
    state: first(w, tuning),
    ticks,
    items: r.items,
    digest: stateDigest(r.G),
  }
  if (R.af!.ab!.sin!.tuning !== tuning) throw Error('Wrong rules for ' + w)
  if (args.includes('--verify')) {
    let low = 6,
      hurt = 0,
      bossTicks = 0,
      last = 6
    const fights = new Map<number, { ticks: number; hurt: number; hearts: Set<number> }>()
    let bossHurt = 0
    const result = replay(C, trace, (G) => {
      const run = G.run!
      if (run.weapon !== w) throw Error('Weapon changed')
      low = Math.min(low, run.hp)
      const lost = Math.max(0, last - run.hp)
      const titan = run.af?.ab?.sin?.titan
      if (titan) {
        const fight = fights.get(titan.row) ?? { ticks: 0, hurt: 0, hearts: new Set<number>() }
        fight.ticks++
        fight.hurt += lost
        fight.hearts.add(titan.phase)
        fights.set(titan.row, fight)
      }
      if (run.boss && run.boss.mode !== 'dead') bossHurt += lost
      hurt += lost
      last = run.hp
      if (run.boss && run.boss.mode !== 'dead') bossTicks++
    })
    if (low <= 0 || stateDigest(result) !== trace.digest) throw Error('Replay mismatch ' + w)
    if (args.includes('--giants')) {
      const giants = Array.from(fights, ([row, q]) => ({ row, ticks: q.ticks, hurt: q.hurt, phases: q.hearts.size }))
      if (giants.length !== 27 || giants.some((q) => q.phases !== 3)) throw Error('Missing giant phase ' + w)
      const summary = {
        weapon: w,
        tuning,
        seed: R.seed,
        ticks,
        hurt,
        low,
        bossTicks,
        bossHurt,
        guardians: m.won.length,
        seals: seals.length,
        giants,
        digest: trace.digest,
      }
      writeFileSync(dir + '/' + w + '.json', JSON.stringify(summary, null, 2))
    }
    console.log(w, 'minimum health', low, 'health lost', hurt, 'boss ticks', bossTicks)
  }
  mkdirSync(dir + '/traces', { recursive: true })
  writeFileSync(dir + '/traces/' + w + '.json.gz', gzipSync(JSON.stringify(trace), { level: 9 }))
  return [
    w,
    R.over,
    ticks,
    (ticks / 120).toFixed(1),
    seals.length,
    m.won.length,
    R.stats.hits,
    R.stats.parries,
    R.hp,
    trace.digest,
  ].join(',')
}
if (args.includes('--archive')) {
  const rows = (args.includes('--one') ? [args[args.indexOf('--one') + 1]!] : selected).map(archive)
  if (!args.includes('--one'))
    writeFileSync(
      dir + '/results.csv',
      ['weapon,outcome,ticks,seconds,seals,guardians,hits,parries,final_health,digest', ...rows].join('\n') + '\n',
    )
  console.log('Archived', rows.length)
} else if (args.includes('--compare')) compare()
else if (args.includes('--one')) run(args[args.indexOf('--one') + 1]!)
else {
  const queue = [...selected]
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const w = queue.shift()!
        const status = await new Promise((resolve) =>
          spawn(process.execPath, [process.argv[1]!, ...args, '--one', w], { stdio: 'inherit' }).on('close', resolve),
        )
        if (status !== 0) {
          console.error('FAILED', w)
          process.exitCode = 1
        }
      }
    }),
  )
}
