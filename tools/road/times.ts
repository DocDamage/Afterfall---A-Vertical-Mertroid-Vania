/**
 * Reads the play diary out of exported saves and compares it with the plan.
 *   node tools/road/times.ts session1.json session2.json …
 *   node tools/road/times.ts sessions --csv        a whole folder, one line for each stretch
 * A diary never leaves a save on its own. Testers export the save under Settings and hand the file over.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { annexes } from '../../src/abyss/road/annex.ts'
import { diarySchema, type Diary } from '../../src/abyss/road/state.ts'
import { stages } from '../../src/abyss/road/stages.ts'

const PARTS = ['Bridge', 'Limbo', 'Lust', 'Gluttony', 'Greed', 'Wrath', 'Heresy', 'Violence', 'Fraud', 'Treachery', 'Nadir'] // prettier-ignore
/** Minutes of the plan for a first visit. They are estimates, never minimum timers. */
const PLAN = [5, 20, 21, 22, 23, 23, 24, 25, 26, 26, 25]
const min = (t: number) => t / 7200
const clock = (t: number) => `${Math.floor(min(t) / 60)}:${String(Math.round(min(t)) % 60).padStart(2, '0')} h`
const median = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length ? (s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2) : 0
}
export interface Session { file: string; d: Diary } // prettier-ignore

/** Finds the diaries anywhere in a save, so that older and newer envelopes both work. */
export function diariesOf(o: unknown): Diary[] {
  if (!o || typeof o !== 'object') return []
  if ('diaries' in o && Array.isArray(o.diaries))
    return o.diaries.flatMap((d) => (diarySchema.safeParse(d).success ? [d as Diary] : []))
  return Object.values(o).flatMap(diariesOf)
}
export const totalOf = (d: Diary) => d.parts.reduce((a, p) => a + p.t, 0) + d.scenes
/** One descent as lines of text. */
export function report({ file, d }: Session): string[] {
  const out = [`${file} · ${d.run} · ${{ '': 'under way', won: 'finished', dead: 'died', left: 'abandoned' }[d.end]} · ${clock(totalOf(d))} active, ${min(d.scenes).toFixed(1)} min of it in stories`] // prettier-ignore
  out.push('  Stretch     minutes   plan  deaths  retries  seals  stops')
  d.parts.forEach((p, i) => {
    if (p.t)
      out.push(`  ${PARTS[i]!.padEnd(10)} ${min(p.t).toFixed(1).padStart(8)} ${String(PLAN[i]).padStart(6)} ${String(p.deaths).padStart(7)} ${String(p.back).padStart(8)} ${String(p.seals).padStart(6)} ${String(p.stops).padStart(6)}`) // prettier-ignore
  })
  const hard = Object.entries(d.stages)
    .map(([id, a]) => ({ st: [...stages, ...annexes].find((s) => s.id === id), id, a }))
    .sort((a, b) => b.a.t - a.a.t)
  if (hard.length) out.push('  Rooms, longest first')
  for (const { st, id, a } of hard.slice(0, 12)) {
    const way = a.signs.map((n) => st?.signs[n]?.text).filter(Boolean)
    out.push(`    ${(st?.name ?? id).padEnd(28)} ${min(a.t).toFixed(1).padStart(5)} min  ${a.back} set back, ${a.blows} hits on machines${a.done ? '' : ', NOT SOLVED'}${way.length ? `, took: ${way.join('; ')}` : ''}`) // prettier-ignore
  }
  return out
}
/** All sessions together. Descents that were not finished stay out of the medians of the whole. */
export function summary(list: Session[]): string[] {
  const won = list.filter((s) => s.d.end === 'won')
  const out = [`${list.length} descents, ${won.length} finished`]
  if (won.length)
    out.push(`Median first clear ${clock(median(won.map((s) => totalOf(s.d))))}. The plan asks for 4–5 hours.`)
  out.push('  Stretch     median   plan   sessions')
  PARTS.forEach((n, i) => {
    // A stretch counts once the player has gone on to the next one.
    const t = list.filter((s) => s.d.end === 'won' || s.d.parts.slice(i + 1).some((p) => p.t)).map((s) => min(s.d.parts[i]!.t)) // prettier-ignore
    const m = median(t)
    const note = !t.length ? '' : m < PLAN[i]! * 0.7 ? '  short' : m > PLAN[i]! * 1.4 ? '  long' : ''
    if (t.length) out.push(`  ${n.padEnd(10)} ${m.toFixed(1).padStart(7)} ${String(PLAN[i]).padStart(6)} ${String(t.length).padStart(10)}${note}`) // prettier-ignore
  })
  for (const s of list.filter((q) => q.d.end !== 'won')) {
    const at = s.d.parts.findLastIndex((p) => p.t > 0)
    out.push(`  Not finished: ${s.file} stopped in ${PARTS[Math.max(0, at)]} after ${clock(totalOf(s.d))}`)
  }
  return out
}

if (process.argv[1]?.endsWith('times.ts')) {
  const args = process.argv.slice(2)
  const files = args
    .filter((a) => !a.startsWith('--'))
    .flatMap((a) => (statSync(a).isDirectory() ? readdirSync(a).filter((f) => f.endsWith('.json')).map((f) => join(a, f)) : [a])) // prettier-ignore
  const list = files.flatMap((f) =>
    diariesOf(JSON.parse(readFileSync(f, 'utf8'))).map((d) => ({ file: basename(f), d })),
  )
  if (!list.length) {
    console.log('No diary found. Name one or more saves that were exported from the four-hour descent.')
    process.exit(1)
  }
  if (args.includes('--csv')) {
    console.log('file,run,end,stretch,minutes,plan,deaths,retries,seals,stops')
    for (const { file, d } of list)
      d.parts.forEach((p, i) => console.log([file, d.run, d.end || 'open', PARTS[i], min(p.t).toFixed(2), PLAN[i], p.deaths, p.back, p.seals, p.stops].join())) // prettier-ignore
  } else {
    for (const s of list) console.log(report(s).join('\n') + '\n')
    console.log(summary(list).join('\n'))
  }
}
