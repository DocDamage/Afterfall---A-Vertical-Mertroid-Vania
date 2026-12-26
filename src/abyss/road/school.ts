import { gadget, RISE } from './gadgets.ts'
import { Plan, zone } from './plan.ts'
import type { Cond, Partner, Stage, Zone } from './types.ts'

/**
 * The couriers' school: eight halls in which every move, weapon, power and machine is tried once before it matters. Each
 * hall is built after one of the circles, so nobody meets the road unprepared. Doors open for whoever has done their part.
 */
export const school: Stage[] = []
const DONE = 0.99

class Hall extends Plan {
  constructor(id: string, c: number, half: number, top: number, text: { name: string; goal: string; tip: string }, more: Partial<Stage> = {}) {
    super(`school.${id}`, c, [0, Math.ceil(top / 5)], text, { half, top, kind: 'school', grip: true, lessons: [], partners: [], ...more })
    // A roof closes the hall, so that walls can be climbed without leaving it.
    this.rock(-half, top, half, top + 2.4)
  } // prettier-ignore
  /** An exercise that is asked for inside a zone. Its channel opens doors. */
  lesson(id: string, z: Zone, when?: Cond[]): number {
    const ch = this.fact(`lesson.${id}`)
    this.s.lessons!.push({ id, ch, zone: z, ...(when ? { when } : {}) })
    return ch
  }
  with(k: Partner['k'], x: number, y: number, when?: Cond[]) {
    this.s.partners!.push({ k, x, y, ...(when ? { when } : {}) })
  }
  /** A floor of rock from wall to wall, with openings. */
  slab(y: number, gaps: readonly (readonly [number, number])[], deep = 2) {
    let x = -this.s.half
    for (const [a, b] of [...gaps, [this.s.half, this.s.half] as const]) {
      if (a - x > 0.3) this.rock(x, y - deep, a, y)
      x = b
    }
  }
  /** A lintel with a door below it. It opens once an exercise is done. */
  bar(x: number, y: number, roof: number, ch: number, tall = 4.2) {
    this.rock(x - 1.2, y + tall, x + 1.2, roof)
    this.door(x, y, y + tall, [[ch, 0, DONE]])
  }
  /** A door in the floor. */
  hatch(x0: number, x1: number, y: number, ch: number) {
    this.rock(x0, y - 2, x1, y, { look: 'door', when: [[ch, 0, DONE]] })
  }
  /** A lantern on the lowest floor. It needs a step of its own, or the floor below would count instead. */
  dais(x: number, w: number) {
    this.rock(x - w / 2, 0, x + w / 2, 1)
    return this.cp(x, 1, w)
  }
  /** The floor of the hall opens as soon as every exercise is done. */
  over(at?: Zone, more: Cond[] = []) {
    this.win([...this.s.lessons!.map((q): Cond => [q.ch, DONE]), ...more], at)
    school.push(this.s)
  }
}

{
  const p = new Hall('yard', 0, 30, 49, {
    name: 'The Yard',
    goal: 'Every recruit begins here. Try each step once',
    tip: 'Doors open as soon as you have done what they ask. Pause to skip an exercise, or to leave for the bridge.',
  }, { next: 'school.loft', mark: 'arch' }) // prettier-ignore
  p.slab(36, [[16, 26]])
  p.slab(24, [[-17, -11], [-2, 10]]) // prettier-ignore
  p.slab(12, [[22, 30]])
  // Upper gallery, from left to right: walk, jump, jump higher, dash, drop.
  p.cp(-25, 36, 9)
  const run = p.lesson('run', zone(-30, 35, -16, 49))
  p.bar(-16, 36, 49, run)
  p.lesson('jump', zone(-16, 35, -4, 49))
  p.rock(-12.4, 36, -8, 38)
  p.lesson('high', zone(-16, 35, 0.4, 49))
  p.rock(-4, 36, 0.4, 39.3)
  p.loot('shard', -1.8, 40.5, 1)
  p.lesson('leap', zone(-4, 35, 6.8, 49))
  p.rock(5, 36, 6.8, 43.2)
  const dash = p.lesson('dash', zone(6.8, 35, 14, 49))
  p.bar(14, 36, 49, dash)
  p.lesson('drop', zone(14, 35, 30, 49))
  p.piece(21, 36, 10.4)
  // Middle gallery, from right to left: glide over the thorns, then up the wall.
  const mid = p.cp(21, 24, 9)
  p.rock(10, 24, 14, 26.2)
  p.rock(-4, 16.6, -2, 22)
  p.rock(10, 16.6, 12, 22)
  p.rock(-2, 16.6, 10, 18.4)
  p.pit('thorns', -2, 10, 18.4)
  const glide = p.lesson('glide', zone(-12, 17, 18, 34))
  p.bar(-7, 24, 34, glide)
  const wall = p.lesson('wall', zone(-30, 23, -7, 34))
  const perch = p.piece(-21.4, 30, 5.6)
  p.loot('shard', -21.4, 31.2, 2)
  p.hatch(-17, -11, 24, wall)
  // Lower gallery, from left to right: under the blade, and the first bell.
  const low = p.cp(-14, 12, 9)
  p.steps(-27, -23, 12, 18, 4)
  p.loot('shard', -27, 18.6, 1)
  const slide = p.lesson('slide', zone(-19, 11, 8, 22))
  p.harm('blade', 1.4, 14.75, 1.5, 2.9, 'blade')
  p.bar(8, 12, 22, slide)
  const strike = p.lesson('bell', zone(8, 11, 30, 22))
  const b = p.lever(60)
  p.switch(17, 13.6, b, 'next', 'bell', { r: 1.4 })
  p.hatch(22, 30, 12, strike)
  // The floor. Whoever looks down sees where the road goes on.
  p.sign(14, 0, 'The way down', 'way')
  p.lesson('look', zone(-10, -1, 10, 10))
  p.over()
  p.way('!run', '@-14,36.8', '!jump', '@-6,36.8', '!high', '@-0.6,40.1', '!leap', '@9,36.8', '!dash', '@19,36.8', '!drop', `p${mid}`, '@12,27', '!glide', '@-5,24.8', '@-27,24.8', '!wall', `p${perch}`, `p${low}`, '@-3,12.8', '!slide', '@6,12.8', '@14,12.8', '!bell', '@25,0.8', '@0,0.8', '!look') // prettier-ignore
}

{
  const p = new Hall('loft', 1, 30, 50, {
    name: 'The Rope Loft',
    goal: 'Up on ropes, edges and wind. Then all the way down',
    tip: 'New shelves unfold when you have done what the last one asked.',
  }, { next: 'school.hall', mark: 'hanging' }) // prettier-ignore
  p.rock(-30, 5.6, -17, 8)
  p.piece(-13.4, 4, 4)
  p.cp(-24, 8, 10)
  const hook = p.lesson('hook', zone(-30, -1, -8, 20))
  p.hook(-18, 16)
  const one = p.cp(-10.4, 17, 7, { when: [] })
  const swing = p.lesson('swing', zone(-16, 14, 10, 32))
  p.hook(-3.2, 24)
  const two = p.cp(6, 20, 8)
  const mantle = p.lesson('mantle', zone(0, 18, 22, 32))
  p.rock(12.6, 13, 22, 24.8, { when: [[swing, DONE]] })
  const wind = p.lesson('wind', zone(10, 22, 30, 47))
  p.wind(zone(23, 12, 30, 43), 0, 13, { when: [[mantle, DONE]] })
  const three = p.cp(17.4, 38, 9)
  p.rock(-9, 28, 12, 30)
  p.pit('thorns', -8.6, 11.6, 30)
  const bounce = p.lesson('bounce', zone(-14, 29, 22, 49))
  const chime = p.lever(40)
  for (const x of [9.4, 3, -3.4]) p.switch(x, 37.6, chime, 'next', 'bell', { r: 1.3 })
  const four = p.cp(-14, 37, 8)
  const fall = p.lesson('fall', zone(-30, 9, -9, 49))
  p.deck(37, [[-30, -29.9], [-18, 30]], { when: [[bounce, 0, DONE]] }) // prettier-ignore
  p.loot('shard', -24, 20, 1)
  p.loot('shard', -24, 26, 1)
  const seal = p.lever(60)
  p.switch(0, 1.6, seal, 'next', 'bell', { r: 1.5 })
  p.sign(6, 0, 'The Fencing Hall', 'way')
  void hook
  void wind
  void fall
  p.over(undefined, [[seal, DONE]])
  p.way('!hook', `p${one}`, '@-8.6,17.8', '!swing', `p${two}`, '@5,20.8', '!mantle', '@18,25.6', '!wind', `p${three}`, '@14,38.8', '!bounce', `p${four}`, '!fall', '@-22,8.8', '@-4,0.8', 's3') // prettier-ignore
}

{
  const p = new Hall('hall', 4, 26, 38, {
    name: 'The Fencing Hall',
    goal: 'Light, heavy, high and low. Then the real thing',
    tip: 'The figures of straw feel nothing. The one with the blade strikes in an even rhythm.',
  }, { next: 'school.armoury', mark: 'tower' }) // prettier-ignore
  p.slab(26, [[19, 26]])
  p.slab(13, [[-26, -19]])
  p.cp(-21, 26, 8)
  p.with('post', -8, 26)
  p.lesson('string', zone(-26, 25, 2, 38))
  p.lesson('heavy', zone(-26, 25, 2, 38))
  const rise = p.lesson('rise', zone(-26, 25, 2, 38))
  p.bar(2, 26, 38, rise)
  p.with('post', 11.6, 26)
  p.lesson('air', zone(2, 25, 26, 38))
  const charge = p.lesson('charge', zone(2, 25, 26, 38))
  p.hatch(19, 26, 26, charge)
  const mid = p.cp(21, 13, 8)
  p.with('blade', 7, 13)
  p.lesson('guard', zone(-4, 12, 26, 24))
  p.lesson('answer', zone(-4, 12, 26, 24))
  const dodge = p.lesson('dodge', zone(-4, 12, 26, 24))
  p.bar(-4, 13, 24, dodge)
  p.with('weak', -11, 13)
  const finish = p.lesson('finish', zone(-26, 12, -4, 24))
  p.hatch(-26, -19, 13, finish)
  const low = p.dais(-21, 8)
  const duel = p.lesson('duel', zone(-26, -1, 26, 11))
  p.with('rival', 4, 0, [[finish, DONE]])
  p.with('rival', 14, 0, [[finish, DONE]])
  p.loot('heart', 23, 1.2, 1)
  void duel
  p.over()
  p.way('@-10,26.8', '!string', '!heavy', '!rise', '@9.6,26.8', '!air', '!charge', `p${mid}`, '@8.6,13.8', '!guard', '!answer', '!dodge', '@-9.6,13.8', '!finish', `p${low}`, '!duel') // prettier-ignore
}

{
  const p = new Hall('armoury', 3, 26, 40, {
    name: 'The Armoury',
    goal: 'Two weapons, one Soul, and what they do together',
    tip: 'Everything here is on loan. The road gives you your own.',
  }, { next: 'school.works', mark: 'landmark' }) // prettier-ignore
  p.slab(27, [[19, 26]])
  p.slab(13, [[-26, -19]])
  p.cp(-21, 27, 8)
  p.with('post', -8, 27)
  p.lesson('swap', zone(-26, 26, 1, 40))
  const art = p.lesson('art', zone(-26, 26, 1, 40))
  p.bar(1, 27, 40, art)
  p.with('post', 10, 27)
  p.lesson('super', zone(1, 26, 26, 40))
  const over = p.lesson('over', zone(1, 26, 26, 40))
  p.hatch(19, 26, 27, over)
  const mid = p.cp(21, 13, 8)
  p.with('post', 9, 13)
  p.lesson('skill', zone(-3, 12, 26, 25))
  const load = p.lesson('loadout', zone(-3, 12, 26, 25))
  p.bar(-3, 13, 25, load)
  const shards = p.lesson('shards', zone(-26, 12, -3, 25))
  p.steps(-13, -8, 13, 19, 4)
  p.loot('shard', -8, 14.2, 1)
  p.loot('shard', -13, 16.8, 1)
  p.loot('shard', -17, 14.2, 1)
  p.loot('shard', -10.4, 21, 1)
  p.hatch(-26, -19, 13, shards)
  // The last door weighs those who want to pass.
  const low = p.dais(-21, 8)
  const sack = p.loot('sack', -12.6, 1)
  const pan = p.s.pieces.length
  const load2 = p.load([pan], { rate: 150, fall: 150, linger: 30, sacks: 1, keep: true })
  p.slide(load2, 9, 4.6, 5, 0, -4, { look: 'pan' })
  const weight = p.lesson('sack', zone(-26, -1, 26, 11), [[load2, 0.95]])
  p.piece(3.4, 2.4, 3.2)
  p.sign(16, 0, 'The Works', 'way')
  void weight
  p.over()
  p.way('@-9.6,27.8', '!swap', '!art', '@8.4,27.8', '!super', '!over', `p${mid}`, '@10.6,13.8', '!skill', '!loadout', '@-8,13.8', 'l0', 'l1', 'l2', `p${low}`, `l${sack}`, `p${pan}`, '!sack') // prettier-ignore
}

/** Machines stand one above the other, and a shelf closes below everybody who has mastered one. */
function works(
  id: string,
  c: number,
  list: [number, string][],
  text: { name: string; goal: string; tip: string },
  next: string,
) {
  const p = new Hall(id, c, 14, list.length * RISE + 16, text, { next, mark: 'tower', grip: false })
  const Y = 6
  const way: string[] = []
  const seal = p.lever(60)
  let s: 1 | -1 = 1
  const start = p.cp(-7.5, Y, 11)
  p.piece(7.5, Y, 11, { mat: 'rest', look: 'rest' })
  p.piece(0, 3, 4)
  way.push(`p${start}`)
  let prior = -1
  list.forEach(([m, lesson], i) => {
    const y = Y + i * RISE
    const ch = p.fact(`lesson.${lesson}`)
    way.push(...gadget(p, m, y, s))
    const up = p.cp(s * 7.5, y + RISE, 11, { look: i % 2 ? 'spine' : 'rest' })
    p.s.lessons!.push({ id: lesson, ch, zone: zone(-14, i ? y - 1 : -1, 14, y + RISE + 0.5) })
    // The shelf beside the middle is not there before the machine was mastered, or it would be a way round.
    if (i < list.length - 1) p.piece(-s * 7.5, y + RISE, 11, { mat: 'rest', look: 'rest', when: [[ch, DONE]] })
    if (prior >= 0) p.piece(0, y, 4.2, { mat: 'rest', look: 'spine', when: [[prior, DONE], [seal, 0, 0.5]] }) // prettier-ignore
    way.push(`p${up}`)
    prior = ch
    s = -s as 1 | -1
  })
  const y = Y + list.length * RISE
  p.piece(0, y, 4.2, { mat: 'rest', look: 'spine', when: [[prior, DONE], [seal, 0, 0.5]] }) // prettier-ignore
  const last = p.lesson('release', zone(-14, y - 0.5, 14, y + 12), [[seal, 0.6]])
  p.switch(-s * 11, y + 1.6, seal, 'next', 'bell', { r: 1.4 })
  void last
  way.push(`s${p.s.switches.length - 1}`)
  p.over()
  p.way(...way)
}
works('works', 2, [[0, 'cradle'], [1, 'sail'], [2, 'water'], [3, 'scale']], {
  name: 'The Works',
  goal: 'One machine from every circle, one above the other',
  tip: 'Machines answer to a blow. A shelf closes below you after every one, so nothing is lost by falling.',
}, 'school.shafts') // prettier-ignore
works('shafts', 8, [[4, 'press'], [5, 'mirror'], [6, 'anchor'], [7, 'strings'], [8, 'frost']], {
  name: 'The Upper Works',
  goal: 'The machines of the lower circles',
  tip: 'Look first. Every one of them shows what it is about to do.',
}, 'school.reading') // prettier-ignore

{
  const p = new Hall('reading', 5, 28, 42, {
    name: 'The Reading Room',
    goal: 'What the road tells those who look',
    tip: 'Lanterns, warnings, signs and people. Nobody on the road means you harm, except those who do.',
  }, { next: 'school.gallery', mark: 'arch' }) // prettier-ignore
  p.rock(-28, 27, -8, 30)
  p.rock(17, 27, 23, 30)
  p.rock(-8, 24.6, 17, 26.4)
  p.pit('deep', -8, 17, 26.4)
  p.cp(-24, 30, 6)
  const lit = p.cp(-11.6, 30, 6)
  p.lesson('lantern', zone(-28, 29, -6, 42))
  const breaks = p.lesson('crumble', zone(-14, 27, 17, 42))
  const c1 = p.piece(-4, 30.6, 4, { crumble: 100 })
  const c2 = p.piece(2.4, 31.2, 4, { crumble: 100 })
  const c3 = p.piece(8.8, 31.2, 4, { crumble: 100 })
  const c4 = p.piece(14.4, 30.4, 3.4, { crumble: 100 })
  void breaks
  // Middle floor, from right to left: two hammers, then a fork.
  p.slab(14.6, [[-28, -21]])
  const mid = p.cp(24, 14.6, 7)
  p.lesson('beat', zone(0, 13.6, 28, 24))
  p.harm('press1', 14, 17.2, 3.4, 5.2, 'hammer', { beat: { every: 300, warn: 110, live: 30, at: 0 } })
  p.harm('press2', 6, 17.2, 3.4, 5.2, 'hammer', { beat: { every: 300, warn: 110, live: 30, at: 150 } })
  p.lesson('signs', zone(-28, 13.6, 2, 24))
  p.sign(-2.4, 14.6, 'Below: the safe way', 'safe')
  p.sign(-6, 14.6, 'Above: thorns, shards', 'risk')
  p.piece(-9, 17.6, 3.4)
  p.piece(-14, 20, 3.4)
  p.loot('shard', -14, 21.2, 3)
  p.harm('thorn1', -11.6, 18.5, 1.2, 1, 'thorn')
  // The floor. A master of the school, a pool, and a wheel that turns the weight of things.
  p.folk(-20, 0, 'school.master', 'pilgrim5')
  p.dais(-25, 5)
  const talk = p.lesson('talk', zone(-28, -1, -16.4, 12))
  p.bar(-16.4, 0, 12.6, talk)
  p.lesson('swim', zone(-16.4, -1, 13, 12))
  // The bell at the end drains the pool and opens the way back to the middle.
  const seal = p.lever(60)
  const shut: Cond[] = [[seal, 0, DONE]]
  p.rock(-14.6, 0, -12, 2.2)
  p.rock(-12, 0, -9, 4.8)
  p.water(zone(-9, 0, 8, 4.4), { when: shut })
  p.rock(8, 0, 13, 5.6, { look: 'door', when: shut })
  p.loot('shard', -1, 1.2, 2)
  p.lesson('turn', zone(13, -1, 28, 12.6))
  const wheel = p.lever(30, { back: 460 })
  p.switch(16, 1.6, wheel, 'set', 'winch', { n: 1, r: 1.3 })
  p.flip(zone(13, 0, 28, 12.6), [[wheel, 0.5]])
  p.rock(20, 0, 21.6, 8.6, { look: 'door', when: shut })
  p.switch(25, 1.6, seal, 'next', 'bell', { r: 1.4 })
  p.sign(11.6, 5.6, 'The wheel turns your weight', 'way')
  p.over(undefined, [[seal, DONE]])
  p.way(`p${lit}`, '!lantern', `p${c1}`, `p${c2}`, `p${c3}`, `p${c4}`, '@20,30.8', `p${mid}`, '@10,15.4', '@0,15.4', '@-18,15.4', '@-21.4,0.8', '!talk', '@-10.6,5.6', '@10.4,6.4', '@15,0.8', 's0', '@25,11.8', 's1') // prettier-ignore
}

{
  const p = new Hall('gallery', 7, 26, 40, {
    name: 'The Locked Gallery',
    goal: 'What guardians leave behind, lent for an hour',
    tip: 'On the road you find these one after another. Here you may try them all.',
  }, { next: 'school.tower', mark: 'hanging' }) // prettier-ignore
  p.slab(27, [[19, 26]])
  p.slab(13, [[-26, -19]])
  p.cp(-21, 27, 8)
  p.lesson('step', zone(-26, 26, -4, 40))
  const cycle = p.lesson('cycle', zone(-26, 26, -4, 40))
  p.bar(-4, 27, 40, cycle)
  const scarf = p.lesson('scarf', zone(-4, 26, 26, 40))
  p.rock(6, 27, 9, 30)
  p.hatch(19, 26, 27, scarf)
  const mid = p.cp(21, 13, 8)
  p.with('post', 8, 13)
  p.lesson('power', zone(-4, 12, 26, 25))
  const secret = p.lesson('secret', zone(-4, 12, 26, 25))
  p.bar(-4, 13, 25, secret)
  p.with('post', -14, 13)
  p.lesson('form', zone(-26, 12, -4, 25))
  p.lesson('stride', zone(-26, 12, -4, 25))
  const last = p.lesson('last', zone(-26, 12, -4, 25))
  p.hatch(-26, -19, 13, last)
  const low = p.dais(-21, 8)
  p.piece(-9, 3, 4)
  p.piece(9, 3, 4)
  p.loot('shard', -9, 4.2, 2)
  p.loot('shard', 9, 4.2, 2)
  const seal = p.lever(60)
  p.switch(0, 1.6, seal, 'next', 'bell', { r: 1.5 })
  p.sign(14, 0, 'The Bell Tower', 'way')
  p.over(undefined, [[seal, DONE]])
  p.way('!step', '!cycle', '@2,27.8', '!scarf', `p${mid}`, '@9.8,13.8', '!power', '!secret', '@-11.6,13.8', '!form', '!stride', '!last', `p${low}`, 's0') // prettier-ignore
}

{
  const p = new Hall('tower', 6, 28, 58, {
    name: 'The Bell Tower',
    goal: 'Climb to the last bell with everything you have learned',
    tip: 'There is no order here. If you fall, the lantern below keeps your place.',
  }, { mark: 'tower' }) // prettier-ignore
  p.cp(-22, 4, 9)
  p.rock(-28, 1.6, -17, 4)
  p.piece(-13, 2, 3.4)
  p.lesson('map', zone(-28, -1, -14, 12))
  const sit = p.lesson('sit', zone(-28, -1, -14, 12))
  // Rope up to the first landing.
  p.hook(-12, 11, { when: [[sit, DONE]] })
  const one = p.cp(-6.6, 12, 6)
  const b1 = p.swing(4.2, { push: 1.2, max: 1.2 })
  p.switch(-3.2, 13.6, b1, 'push', 'bell')
  const c1 = p.hang(b1, 3.4, 13, 4, 7)
  const two = p.cp(13, 20, 7)
  // Glide back over the thorns, climb an edge, and ride the wind.
  p.rock(-4, 22, 8, 24)
  p.pit('thorns', -4, 8, 24)
  p.steps(20, 24, 20, 28, 4)
  const three = p.cp(17, 29, 7)
  const five = p.cp(-13, 25.6, 8)
  p.rock(-27.9, 23, -22, 27.6)
  p.wind(zone(-22, 26, -17.6, 44), 0, 13)
  const six = p.cp(-12, 40.6, 7)
  p.hook(-3, 47)
  const seven = p.cp(8, 46, 16)
  const climb = p.lesson('climb', zone(-28, -1, 28, 58))
  p.with('rival', 4, 46, [[climb, DONE]])
  p.with('rival', 13, 46, [[climb, DONE]])
  const guards = p.lesson('guards', zone(-28, 40, 28, 58))
  const seal = p.lever(60)
  p.switch(13.4, 47.8, seal, 'next', 'bell', { r: 1.8, when: [[guards, DONE]] })
  p.lesson('ring', zone(-28, 40, 28, 58), [[seal, 0.6]])
  p.over()
  p.way('!map', '!sit', `p${one}`, 's0', `p${c1}`, `p${two}`, `p${three}`, `p${five}`, '@-19.8,40', `p${six}`, `p${seven}`, '!guards', 's1') // prettier-ignore
}
