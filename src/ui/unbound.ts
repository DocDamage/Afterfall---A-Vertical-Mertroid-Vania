import type { App } from '../app/app.ts'
import { assisted, defaults, type Settings } from '../app/settings.ts'
import { D } from '../afterfall/kit/rules.ts'
import type { Best } from '../afterfall/types.ts'
import { nextRank, landedOf, own, pairOf } from '../unbound/arsenal.ts'
import { climbLock, passages } from '../unbound/commands.ts'
import { enemies } from '../unbound/company.ts'
import { bosses, costs, decor, forms, travel } from '../unbound/kit/content.mjs'
import { MODES } from '../unbound/list.ts'
import { arenaOf, beaten, lockOf, WAVE_GOAL } from '../unbound/modes.ts'
import { keeperOf, TRACKS } from '../unbound/rooms.ts'
import { SPECIES, TRAITS, WAYS } from '../unbound/species.ts'
import {
  CHAPTER_NAMES,
  coats,
  FAMILY,
  finishCost,
  formReady,
  isRelic,
  maxStrength,
  powerCost,
  rankOf,
  scarfReady,
  scarves,
  SIGNS,
  TEACHES,
} from '../unbound/state.ts'
import { CLASSIC, SLOTS, techName } from '../unbound/tech.ts'
import { MOVE_HELP } from '../unbound/travel.ts'
import type { Vault } from '../unbound/types.ts'
import {
  coatName, DECOR_LINES, FORM_LINES, JOURNAL, LESSONS, POWER_LINES, RANK_NAME, RELIC_CLUE, SCARF, speciesName, UNDER, WEAPON, weaponName,
} from '../unbound/words.ts' // prettier-ignore
import { h } from './dom.ts'
import { MODE_SCENE } from './folio.ts'
import type { Screen } from './nav.ts'
import { NUM, T } from './text.ts'

type Kid = Node | string | null | false | undefined | Kid[]
const TIME = (ticks: number) => {
  const s = ticks / 120
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
}
const FORM_KEYS = ['pride', 'greed', 'wrath', 'envy', 'lust', 'gluttony', 'sloth', 'unbound'] as const

/** Pages of the Unbound layer. They read the vault and send commands, and never change anything themselves. */
/** Ticks of the rules as seconds for people. */
const sec = (t: number) => `${(t / 120).toFixed(2)} s`
const plain = (x: string) =>
  x
    .replace(/(\d+) recovery ticks/g, (_, n) => `${sec(+n)} of recovery`)
    .replace(/(\d+) ticks/g, (_, n) => `${+(+n / 120).toFixed(2)} s`)

export class UnboundScreens {
  private readonly app: App
  constructor(app: App) {
    this.app = app
  }
  private get s() {
    return this.app.screens
  }
  private get nav() {
    return this.app.nav
  }
  private get k(): Vault {
    return this.app.G.af!.ub!
  }
  private get K() {
    return this.app.G.af!
  }
  private get free() {
    return !!this.app.G.run?.af?.ch?.practice
  }
  private btn: App['screens']['btn'] = (o, act) => this.s.btn(o, act)
  private line(b: HTMLElement, text: Kid) {
    b.querySelector('.lab')!.append(h('small', { class: 'why' }, text as Node))
    return b
  }
  /** A still picture from a packed sheet. It is drawn as soon as the sheet is there. */
  /** Picture of a weapon. The older twelve and the relics have a page each. */
  arm(i: number, cls: string, w: number, height: number) {
    return this.still(i < 12 ? 'arsenal' : 'relic', String(i % 12), cls, w, height)
  }
  still(set: string, frame: string, cls = 'viewer', w = 640, height = 480) {
    return h('canvas', {
      class: cls,
      width: String(w),
      height: String(height),
      'data-set': set,
      'data-frame': frame,
      'aria-hidden': 'true',
    })
  }
  private rows(first: string, id: string, close: () => void, title: string, names: string[], pages: (() => Kid[])[], foot: () => Kid[] = () => [], start=0): Screen {
    let at = start
    const go = (i: number) => {
      at = (i + names.length) % names.length
      this.nav.refresh()
    }
    return {
      id, first, back: close, tab: (d) => go(at + d), scrub: (d) => {
        const e = document.activeElement as HTMLElement | null
        if (e?.dataset.pane !== undefined) {
          const was = e.scrollTop
          e.scrollTop += d * 110
          return e.scrollTop !== was
        }
        return document.querySelector('#menu .screen:not([inert]) .scroll [data-key]') ? false : this.s.scroll(d)
      },
      build: () => this.s.panel(title, 'wide', this.s.tabs(names, at, go), pages[at]!(), [...foot(), this.s.back(T.back, close)]),
    }
  } // prettier-ignore

  // Weapons, strings, pairs, traversal, forms, powers and seals

  private weaponLine(w: string) {
    const d = this.app.unbound!.weapons[w as 'scythe']
    const [a, b, c] = d.windActiveRecovery
    return `Damage ${d.damage} · Reach ${d.reach} m · Strikes after ${sec(a)}, rests ${sec(b + c)} · ${d.super}`
  }
  arsenal(close: () => void, start = 0): Screen {
    const { app } = this
    const names = ['Weapons', 'Strings', 'Pairs', 'Traversal', 'Forms', 'Powers', 'Seals']
    const s = () => app.G.run?.af?.s
    const first = (): string => s()?.primary ?? (this.k.first || this.K.primary || app.G.profile.weapon)
    const second = (): string => s()?.reserve ?? (this.k.second || this.K.reserve)
    let look = first()
    const mine = () => (this.free ? [...FAMILY] : own(app.G))
    const put = (p: string, r: string) =>
      void app.free.send({ act: 'arms', id: `${p}+${r}` }).then((x) => x.ok && this.nav.refresh())
    const column = (key: 'p' | 'r') =>
      FAMILY.flatMap((w, i) => {
        const has = mine().includes(w)
        if(!has && app.G.run?.af?.ab?.sin?.road?.spine)return []
        const [f, z] = [first(), second()]
        const on = (key === 'p' ? f : z) === w
        const b = this.btn({ key: `${key}-${w}`, label: has ? weaponName(w) : '???', on, note: on ? 'Equipped' : has ? `Rank ${rankOf(this.k, w)}` : '', why: has ? undefined : isRelic(w) ? RELIC_CLUE(i) : i > 3 ? 'Its keeper brings it to the Station.' : 'Forge it at a Sanctuary.' }, () => {
          const [p, r] = key === 'p' ? [w, w === z ? f : z] : [w === f ? z || f : f, w === z ? '' : w]
          if (key === 'r' && w === f && !z) return app.hud.toast('Choose a second weapon first.')
          look = w
          put(p, r)
        })
        return has ? this.line(b, this.weaponLine(w)) : b
      }) // prettier-ignore
    const pages = [
      () => [h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'First weapon'), ...column('p')), h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Second weapon ', app.hud.glyph('swap')), ...column('r')))],
      () => this.strings(mine(), () => look, (w) => (look = w)),
      () => this.pairs(mine(), () => look, (w) => (look = w)),
      () => this.moves(),
      () => this.forms(),
      () => this.powers(),
      () => [h('p', { class: 'quiet' }, ...app.hud.rich('Hold {ability} and press {strike}. A technique costs 35 Soul and rests for three seconds.')), this.s.list(this.btn({ key: 't-', label: 'No technique', on: !this.K.tech }, () => void this.old({ do: 'tech', id: '' })), ...D.bosses.map((b) => {
        const has = this.K.p.seals.includes(b.id)
        return this.btn({ key: `t-${b.id}`, label: has ? b.technique : '???', note: has ? b.name : '', on: this.K.tech === b.id, why: has ? undefined : 'A hidden guardian keeps it.' }, () => void this.old({ do: 'tech', id: b.id }, `${b.technique} is ready`))
      }))],
    ] // prettier-ignore
    return this.rows(`p-${first()}`, 'arsenal', close, 'Arsenal', names, pages, undefined, start)
  }
  private async old(cmd: { do: 'tech' | 'form'; id: string }, say = '') {
    const r = await this.app.act({ type: 'af', ...cmd }, say)
    if (r.ok && this.nav.open) this.nav.refresh()
  }
  /** Row of weapons that a page can look at. */
  private choose(mine: string[], now: () => string, set: (w: string) => void): HTMLElement {
    return h('div', { class: 'scroll col', 'data-column': '' }, ...mine.map((w) => {
      const n = landedOf(this.k, w)
      return this.btn({ key: `l-${w}`, label: weaponName(w), on: now() === w, note: `${n} of 25` }, () => { set(w); this.nav.refresh() })
    }))
  } // prettier-ignore
  private strings(mine: string[], now: () => string, set: (w: string) => void): Kid[] {
    const w = now()
    const r = this.free ? 5 : rankOf(this.k, w)
    const next = nextRank(this.k, w)
    const used = this.k.used[w] ?? 0
    return [
      h('div', { class: 'two' }, this.choose(mine, now, set),
        h('div', { class: 'card arms', tabindex: '0', 'data-key': 'pane', 'data-pane': '', 'data-column': '' }, h('div', { class: 'row' }, this.arm(FAMILY.indexOf(w), 'icon', 192, 192), h('div', null, h('h3', null, weaponName(w)), h('p', { class: 'quiet' }, WEAPON[w] ?? ''), h('p', { class: 'brass' }, `Rank ${r}${next && !this.free ? ` · ${NUM(next.left)} hits to rank ${next.rank}` : ''}`))),
          w === 'whip' && this.app.C.feel?.impact ? h('p', { class:'quiet' }, ...this.app.hud.rich('Hold {strike} and steer to swat shots. On a ring, use {up} or {down} to climb or descend. Release to swing free. Hold {heavy} to charge.')) : null,
          ...SLOTS.map((t, i) => {
            const open = r >= t.rank
            const done = Math.floor(used / 2 ** i) % 2 === 1
            return h('div', { class: `tech ${open ? '' : 'quiet'}` }, h('b', null, done ? '✓ ' : '', techName(w, i)), h('span', null, ...(open ? this.app.hud.rich(t.how) : [`Opens at rank ${t.rank}`])), h('small', { class: 'num quiet' }, `×${t.dmg.toFixed(2)}`))
          }), ...(FAMILY.indexOf(w) > 3 ? [] : CLASSIC.map((t) => {
            const m = this.app.C.moves[`${w}.${t.verb}`]!
            return h('div', { class: 'tech' }, h('b', null, m.label), h('span', null, ...this.app.hud.rich(t.how)), h('small', { class: 'num quiet' }, `×${m.damageFactor.toFixed(2)}`))
          })))),
      h('p', { class: 'quiet' }, 'A string goes on while blows keep landing. Every technique can lead into every other one.'),
    ]
  } // prettier-ignore
  private pairs(mine: string[], now: () => string, set: (w: string) => void): Kid[] {
    const w = now()
    const others = FAMILY.filter((x) => x !== w)
    const found = this.k.pairs.length
    return [
      h('p', { class: 'quiet' }, ...this.app.hud.rich('Press {swap} while a string runs. Both weapons finish it together. Every pair of weapons has a finisher of its own.'), ` ${found} of 276 found.`),
      h('div', { class: 'two' }, this.choose(mine, now, set), h('div', { class: 'card arms', tabindex: '0', 'data-key': 'pane', 'data-pane': '', 'data-column': '' }, h('h3', null, `${weaponName(w)} and…`), ...others.map((x) => {
        const p = pairOf(w, x)!
        const has = this.k.pairs.includes(p.id)
        const can = mine.includes(x)
        return h('div', { class: `tech ${has || can ? '' : 'quiet'}` }, h('b', null, has ? '✓ ' : '', can || has ? weaponName(x) : '???'), h('span', null, has || this.free ? p.name : can ? 'Not tried yet' : ''), h('small', { class: 'quiet' }, has ? `${p.damage}` : ''))
      }))),
    ]
  } // prettier-ignore
  private moves(): Kid[] {
    const k = this.k
    return [
      h('p', { class: 'quiet' }, ...this.app.hud.rich('{travel} uses the chosen technique, {cycle} takes the next one.'), ` Strength ${maxStrength(k)}.`),
      this.s.list(...travel.map((name, i) => {
        const has = this.free || k.moves.includes(i)
        const c = TEACHES.findIndex((t) => t.includes(i))
        const b = this.btn({ key: `m-${i}`, label: has ? name : '???', on: k.move === i && has, note: has ? (costs[i] ? `${costs[i]} strength` : 'Free') : '', why: has ? undefined : `An inscription in ${CHAPTER_NAMES[c]} teaches it.` }, () => void this.app.free.send({ act: 'move', n: i }, `${name} is ready`).then(() => this.nav.refresh()))
        return has ? this.line(b, MOVE_HELP[i]) : b
      })),
    ]
  } // prettier-ignore
  private forms(): Kid[] {
    const k = this.k
    return [
      h('p', { class: 'quiet' }, ...this.app.hud.rich('{transform} takes on the chosen form. {stride} is its step, {finish} its finisher.'), ` A finisher costs ${finishCost(k)} Soul.`),
      this.s.list(this.btn({ key: 'f-', label: 'No form', on: !this.K.form }, () => void this.old({ do: 'form', id: '' })), ...forms.map((f, i) => {
        const id = FORM_KEYS[i]!
        const base = D.forms.find((x) => x.id === id)
        const has = i === 7 ? formReady(k) || this.free : this.K.p.forms.includes(id as never)
        const j = D.forms.findIndex((x) => x.id === id)
        const b = this.btn({ key: `f-${id}`, label: has ? f.name : '???', on: this.K.form === id, note: has && i < 7 ? `Mastery ${Math.min(3, k.master[i] ?? 0)} of 3` : '', why: has ? undefined : i === 7 ? 'Asks for three marks in each of the seven forms.' : this.app.G.run?.af?.ab?.sin?.road?.spine?'Defeat the eastern cloister warden in circle '+(i+1):`Wakes with the letter of ${D.branches[j]?.name}.` }, () => void this.old({ do: 'form', id }, `${f.name} is ready`))
        return has ? this.line(b, `${base ? `${plain(`${base.advantage}. ${base.price}`)}. ` : ''}${FORM_LINES[i]} Step: ${travel[f.travel]}. Finisher: ${f.finish}.`) : b
      })),
    ]
  } // prettier-ignore
  private powers(): Kid[] {
    const k = this.k
    return [
      h('p', { class: 'quiet' }, ...this.app.hud.rich('{power} uses the chosen power.'), ` It costs ${powerCost(k)} Soul. ${k.power.length} of ${bosses.length} won.`),
      this.s.list(...bosses.map((b, i) => {
        const has = this.free || k.power.includes(i)
        const e = this.btn({ key: `w-${i}`, label: has ? b.spell : '???', on: k.cast === i, note: has ? b.name : '', why: has ? undefined : `${this.known(i) ? b.name : 'A guardian'} keeps it.` }, () => void this.app.free.send({ act: 'cast', n: i }, `${b.spell} is ready`).then(() => this.nav.refresh()))
        return has ? this.line(e, POWER_LINES[i]) : e
      })),
    ]
  } // prettier-ignore
  private known(i: number) {
    const id = bosses[i]!.id
    const p = this.app.G.profile
    return (
      p.bestiary.includes(id) ||
      p.bossClears.includes(id) ||
      this.K.hidden.includes(id.replace('boss_', '')) ||
      (this.k.falls[i] ?? 0) > 0
    )
  }

  // Places

  private leave = () => this.app.closeAsk()
  mural(c: number): Screen {
    const close = this.leave
    const k = this.k
    return {
      id: 'mural', first: 'back', back: close,
      build: () => this.s.panel(`Inscription of ${CHAPTER_NAMES[c]}`, 'slim', h('span', { class: 'sign brass' }, SIGNS[c]!), [
        h('p', { class: 'verse' }, JOURNAL[c]!),
        ...(TEACHES[c]!.length ? TEACHES[c]!.map((m) => h('div', null, h('h3', null, travel[m]!), h('p', null, MOVE_HELP[m]!), costs[m] ? h('p', { class: 'quiet' }, `Costs ${costs[m]} strength.`) : null)) : [h('p', { class: 'quiet' }, 'It teaches nothing new. It only wants to be read.')]),
        h('p', { class: 'quiet' }, k.walls.includes(c) ? 'Its brass seal is already broken.' : c === 10 ? 'A brass seal hangs at the other end of this loft. It gives way to heavy blows.' : c === 9 ? 'A brass seal waits on the next floor. It gives way to heavy blows.' : 'A brass seal hangs in the vault of this circle. It gives way to heavy blows.'),
      ], [
        ...TEACHES[c]!.map((m) => this.btn({ key: `use-${m}`, label: `Use ${travel[m]}`, on: k.move === m }, () => void this.app.free.send({ act: 'move', n: m }, `${travel[m]} is ready`).then(() => this.nav.refresh()))), this.s.back('Leave', close),
      ]),
    }
  } // prettier-ignore
  parcel(c: number): Screen {
    const close = this.leave
    const i = 12 + c
    const w = FAMILY[i]!
    return {
      id: 'parcel', first: 'take', back: close,
      build: () => {
        const a = this.app.G.run!.af!.s
        const on = a.primary === w || a.reserve === w
        return this.s.panel(weaponName(w), 'slim', h('span', { class: 'quiet' }, 'Relic weapon'), [
          h('div', { class: 'gift' }, this.arm(i, 'viewer', 480, 360)),
          h('p', null, WEAPON[w]!), h('p', { class: 'quiet' }, this.weaponLine(w)), h('p', { class: 'quiet' }, `${decor[c % 12]} was in the parcel as well. It waits in your room.`),
        ], [
          this.btn({ key: 'take', label: 'Take it as second weapon', on, why: on ? 'Already in your hands.' : undefined }, () => void this.swapIn(w)), this.s.back(on ? 'Leave' : 'Keep it for later', close),
        ])
      },
    }
  } // prettier-ignore
  /** The parcel itself is the one place outside a Sanctuary where a weapon may be taken. */
  private async swapIn(w: string) {
    const s = this.app.G.run!.af!.s
    if (
      (await this.app.free.send({ act: 'arms', id: `${s.primary}+${w}` }, `${weaponName(w)} is the second weapon`)).ok
    )
      this.leave()
  }
  scarfHook(): Screen {
    const close = this.leave
    return {
      id: 'scarfHook', first: 'back', back: close,
      build: () => {
        const k = this.k
        const has = k.keys.includes(23)
        const n = k.master.filter((m) => m >= 3).length
        return this.s.panel('The hook beside the door', 'slim', null, [
          has || scarfReady(k) ? h('div', { class: 'gift' }, this.arm(23, 'viewer', 480, 360)) : null,
          h('p', null, has ? 'The Red Scarf is yours. The hook stays free for the next courier.' : 'A red scarf hangs here. It is warm, as if somebody had just taken it off. It does not let go yet.'),
          has ? null : this.s.facts([['Guardian powers', `${k.power.length} of 22`], ['Mastered forms', `${n} of 7`]]),
        ], [this.s.back('Leave', close)])
      },
    }
  } // prettier-ignore
  den(part: string): Screen {
    const close = this.leave
    return {
      id: 'den', first: 'enter', back: close,
      build: () => {
        const c = this.chapter()
        const i = keeperOf(c, part)
        const s = SPECIES[i]!
        const met = this.k.met.includes(i)
        const best = this.k.records[`den.${i}`]
        return this.s.panel(met ? speciesName(i) : 'A den', 'slim', h('span', { class: 'quiet' }, met ? RANK_NAME[s.rank] : CHAPTER_NAMES[c]), [
          met ? this.still(`c${i}`, '0') : null,
          h('p', null, met ? this.habit(i) : 'Scratches on the door. Somebody behind it is larger than the door.'),
          h('p', { class: 'quiet' }, best ? `Best time ${TIME(best.ticks)} · ${best.n} visits` : 'The door stays open behind you.'),
        ], [this.btn({ key: 'enter', label: 'Enter' }, async () => {
          if ((await this.app.free.send({ act: 'den', id: String(c) })).ok) this.app.unpause()
        }), this.s.back('Leave', close)])
      },
    }
  } // prettier-ignore
  private chapter(): number {
    const { app } = this
    return app.free.chapter()
  }
  pass(): Screen {
    const close = this.leave
    const { app } = this
    return {
      id: 'pass', first: 'back', back: close,
      build: () => {
        const c = this.chapter()
        const open = passages(app.G, c)
        const go = async (o: { n?: number; id?: string }) => {
          if ((await app.free.send({ act: 'pass', ...o })).ok) app.unpause()
        }
        const why = climbLock(app.G, app.C, c)
        return this.s.panel('The passages', '', h('span', { class: 'quiet' }, UNDER[c]), [
          h('p', { class: 'quiet' }, 'The cellars of the well are joined. A passage opens once both of its ends were found.'),
          this.s.list(...[c - 1, c + 1].filter((n) => n >= 0 && n < 9).map((n) => this.btn({ key: `n-${n}`, label: UNDER[n]!, note: CHAPTER_NAMES[n]!, why: open.includes(n) ? undefined : 'Still walled up on the other side.' }, () => void go({ n }))),
            this.line(this.btn({ key: 'climb', label: `Climb to the vault of ${CHAPTER_NAMES[c]}`, why: why || undefined }, () => void go({ id: 'climb' })), why ? '' : 'The descent goes on from there.')),
        ], [this.s.back('Leave', close)])
      },
    }
  } // prettier-ignore

  // The own room

  wardrobe(close: () => void): Screen {
    const { app } = this
    return {
      id: 'wardrobe', first: `coat-${this.k.coat}`, back: close,
      build: () => {
        const k = this.k
        const put = (act: 'coat' | 'scarf', n: number) => void app.free.set({ act, n }).then((r) => r.ok && this.nav.refresh())
        const look = this.still('hero_quiet', '0', 'viewer', 420, 420)
        look.dataset.dye = String(k.coat + 8 * k.scarf)
        return this.s.panel('The mirror', 'wide', null, [look, h('div', { class: 'two' },
          h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Coat'), ...[0, 1, 2, 3, 4, 5].map((i) => this.btn({ key: `coat-${i}`, label: coatName(i), on: k.coat === i, why: i < coats(k) ? undefined : `After ${NUM(i * 60)} fallen creatures. ${NUM(k.kills)} so far.` }, () => put('coat', i)))),
          h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Scarf'), ...SCARF.map((n, i) => this.btn({ key: `scarf-${i}`, label: n, on: k.scarf === i, why: i < scarves(k) ? undefined : `After ${i * 3} guardian powers. ${k.power.length} so far.` }, () => put('scarf', i)))),
        ), h('p', { class: 'quiet' }, 'A touch of colour. It never changes a number.')], [this.s.back('Leave', close)])
      },
    }
  } // prettier-ignore
  rooms(): Screen {
    const close = this.leave
    const { app } = this
    return {
      id: 'rooms', first: 'back', back: close,
      build: () => {
        const k = this.k
        return this.s.panel('Arrange the room', 'wide', h('span', { class: 'quiet' }, `${k.loot.length} of 12 gifts`), [
          h('p', { class: 'quiet' }, 'Left and right move a piece along the wall. Confirm puts it away or brings it back.'),
          this.s.list(...decor.map((name, i) => {
            const has = k.loot.includes(i)
            const at = k.home[i]
            const move = (x: number) => void app.free.send({ act: 'place', n: i, x }).then((r) => r.ok && this.nav.refresh())
            const b = this.btn({ key: `d-${i}`, label: has ? name : '???', on: !!at, note: at ? `◂ ${at[0] > 0 ? '+' : ''}${at[0]} m ▸` : has ? 'In the chest' : '', why: has ? undefined : 'Parcels and visits bring new pieces.' }, () => (at ? move(at[0]) : move(this.spare())))
            if (at) {
              b.dataset.adjust = ''
              b.addEventListener('adjust', (e) => move(Math.max(-9, Math.min(11, at[0] + (e as CustomEvent<number>).detail))))
            }
            return has ? this.line(b, DECOR_LINES[i]) : b
          })),
        ], [this.s.back('Leave', close)])
      },
    }
  } // prettier-ignore
  /** First free place along the wall. */
  private spare(): number {
    const taken = Object.values(this.k.home).map((v) => v[0])
    for (let x = -9; x <= 11; x += 0.5) if (taken.every((t) => Math.abs(t - x) >= 2)) return x
    for (let x = -9; x <= 11; x += 0.5) if (taken.every((t) => Math.abs(t - x) >= 1)) return x
    return 0
  }

  // Practice

  training(close: () => void): Screen {
    const { app } = this
    const drill = (kind: 'training' | 'boss' | 'room' | 'story', id: string, phase?: number) => void app.after.startDrill({ kind, id, ...(phase === undefined ? {} : { phase }) })
    const k = () => this.k
    const pages = [
      () => [h('p', { class: 'quiet' }, 'Practice happens in a copy. It lends every weapon, technique and power, and nothing of it is written.'), this.s.list(
        this.line(this.btn({ key: 'ring', label: 'Dummies' }, () => drill('training', 'training')), 'One stands still, one strikes every one and a half seconds and one floats.'),
        this.btn({ key: 'boxes', label: 'Show collision shapes', on: app.debug }, () => { app.debug = !app.debug; if (!app.debug) app.hud.diag(''); this.nav.refresh() }),
        this.btn({ key: 'inputs', label: 'Show input history', on: app.inputs }, () => { app.inputs = !app.inputs; this.nav.refresh() }),
        h('h3', null, 'Lessons'), ...LESSONS.map((l) => h('p', { class: 'quiet' }, h('b', null, `${l.title}. `), ...app.hud.rich(l.text))),
      )],
      () => [h('p', { class: 'quiet' }, 'Everybody you have beaten, for as long as you like. Choose where the fight begins.'), this.s.list(...bosses.map((b, i) => {
        const has = beaten(app.main).includes(i)
        return this.btn({ key: `b-${i}`, label: has || this.known(i) ? b.name : '???', note: has && k().parts[i] ? `Parts ${[1, 2, 4].filter((n) => (k().parts[i]! & n) > 0).length} of 3` : '', why: has ? undefined : 'Win once first.' }, () => this.nav.push(this.phases(i)))
      }))],
      () => [h('p', { class: 'quiet' }, 'Every creature you have met can be called into the ring. It fights back, and it returns when it falls.'), this.s.list(...SPECIES.map((s, i) => {
        const has = k().met.includes(i) || (k().slain[i] ?? 0) > 0
        return this.btn({ key: `f-${i}`, label: has ? speciesName(i) : '???', note: s.rank ? RANK_NAME[s.rank]! : '', why: has ? undefined : 'Meet it first.' }, () => void app.after.startDrill({ kind: 'training', id: 'training', foe: i }))
      }))],
      () => [h('p', { class: 'quiet' }, 'Den keepers, hunters and legends that have fallen once.'), this.s.list(...SPECIES.slice(78).map((_, j) => {
        const i = 78 + j
        const has = (k().slain[i] ?? 0) > 0
        const den = this.home(i)
        return this.btn({ key: `s-${i}`, label: has || k().met.includes(i) ? speciesName(i) : '???', note: RANK_NAME[SPECIES[i]!.rank]!, why: !has ? 'Win once first.' : den ? undefined : 'Only met on the way.' }, () => drill('room', den))
      }))],
      () => [h('p', { class: 'quiet' }, 'A finished chapter can be read again. Its rooms are quiet and nobody bars the way.'), this.s.list(...CHAPTER_NAMES.map((n, c) => {
        const has = app.G.af!.ub!.clears > 0 || app.G.af!.ub!.stage >= c * 8 + 8
        return this.line(this.btn({ key: `c-${c}`, label: n, note: has ? 'Eight letters' : '', why: has ? undefined : 'Deliver its letters first.' }, () => drill('story', String(c))), has ? JOURNAL[c] : '')
      }))],
    ]
    return this.rows('ring', 'training', close, 'Practice', ['Ring', 'Guardians', 'Creatures', 'Dens', 'Chapters'], pages)
  } // prettier-ignore
  /** Den in which a great creature can be met again. */
  private home(i: number): string {
    for (let c = 0; c < 11; c++) for (const p of ['a', 'b'] as const) if (keeperOf(c, p) === i) return `ub.${c}.${p}`
    return ''
  }
  private phases(i: number): Screen {
    const pop = () => this.nav.pop('phases')
    return {
      id: 'phases', over: true, first: 'p0', back: pop,
      build: () => this.s.panel(bosses[i]!.name, 'slim', null, [h('p', { class: 'quiet' }, 'Practice only.'), ...['The beginning', 'The middle', 'The end'].map((n, j) => this.btn({ key: `p${j}`, label: n }, () => void this.app.after.startDrill({ kind: 'boss', id: arenaOf(i), phase: j })))], [this.s.back(T.back, pop)]),
    }
  } // prettier-ignore

  // The codex

  private habit(i: number) {
    const s = SPECIES[i]!
    return `${s.ways.map((w) => WAYS[w]).join('. ')}. ${TRAITS[s.trait]}`
  }
  codex(close: () => void): Screen {
    const { app } = this
    app.free.dot = false
    let beast = this.k.met.at(-1) ?? -1
    let frame = 0
    let boss = -1
    const beasts = () => {
      const k = this.k
      const cur = beast
      const s = SPECIES[cur]
      const won = (k.slain[cur] ?? 0) > 0
      return [
        h('p', { class: 'quiet' }, `${k.met.length} of 114 met, ${Object.keys(k.slain).length} beaten.`),
        h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, ...SPECIES.map((x, i) => {
          const met = k.met.includes(i)
          return this.btn({ key: `e-${i}`, label: met ? speciesName(i) : '???', on: cur === i, note: (k.slain[i] ?? 0) > 0 ? NUM(k.slain[i]!) : '', why: met ? undefined : x.rank ? `${RANK_NAME[x.rank]}, not met yet.` : `Lives in ${CHAPTER_NAMES[x.world]}.` }, () => { beast = i; frame = 0; this.nav.refresh() })
        })), h('div', { class: 'card' }, ...(s ? [
          this.still(`c${cur}`, String(frame)), h('h3', null, speciesName(cur)), h('p', { class: 'quiet' }, `${s.rank ? `${RANK_NAME[s.rank]} · ` : ''}${CHAPTER_NAMES[s.world]}`),
          h('p', null, won ? this.habit(cur) : 'Defeat it to learn how to answer it.'),
          won ? h('p', { class: 'quiet' }, `${app.unbound!.enemies[`ub${cur}`]?.hp ?? 0} health. Weak against ${weaponName(FAMILY[weakOf(cur)]!)}.`) : null,
          this.btn({ key: 'pose', label: 'Next picture' }, () => { frame = (frame + 1) % 4; this.nav.refresh() }),
        ] : [h('p', { class: 'quiet' }, 'Nothing has been met yet.')]))),
      ]
    }
    const guardians = () => {
      const k = this.k
      if (boss < 0) boss = bosses.findIndex((_, i) => this.known(i))
      const b = bosses[boss]
      return [h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, ...bosses.map((x, i) => this.btn({ key: `g-${i}`, label: this.known(i) ? x.name : '???', on: boss === i, note: k.falls[i] ? `${NUM(k.falls[i]!)}×` : '', why: this.known(i) ? undefined : 'Not met yet.' }, () => { boss = i; frame = 0; this.nav.refresh() }))),
        h('div', { class: 'card' }, ...(b ? [
          this.still(frame > 8 ? `v${boss}` : `b${boss}`, String(frame > 8 ? frame - 9 : frame)), h('h3', null, b.name),
          h('p', null, `Its ${b.part} can be broken, high, in the middle and low. A broken part opens a pause.`),
          this.s.facts([['Falls', NUM(k.falls[boss] ?? 0)], ['Parts broken', `${[1, 2, 4].filter((n) => ((k.parts[boss] ?? 0) & n) > 0).length} of 3`], ['Power', k.power.includes(boss) ? b.spell : '???']]),
          this.btn({ key: 'pose', label: 'Next picture' }, () => { frame = (frame + 1) % (k.falls[boss] ? 13 : 9); this.nav.refresh() }),
        ] : [h('p', { class: 'quiet' }, 'Nobody yet.')])))]
    }
    const places = () => {
      const k = this.k
      return [this.s.list(...CHAPTER_NAMES.map((n, c) => {
        const run = k.records[`run.${c}`]
        const read = k.decoded.includes(c)
        const bits: [string, boolean][] = [['Inscription', read], ['Brass seal', k.walls.includes(c)], ['Undercroft', k.found.includes(c)], ['Parcel', k.solved.includes(c)], ['First den', (k.slain[keeperOf(c, 'a')] ?? 0) > 0], ['Second den', (k.slain[keeperOf(c, 'b')] ?? 0) > 0], ['Hidden route', k.routes.includes(c)]]
        return h('div', null, h('h3', null, `${SIGNS[c]}  ${n}`), h('p', { class: 'ticks' }, ...bits.map(([t, on]) => h('span', { class: on ? 'got' : 'quiet' }, `${on ? '✓' : '·'} ${t}`))), read ? h('p', { class: 'quiet' }, JOURNAL[c]!) : null, run ? h('p', { class: 'quiet' }, `${TRACKS[c]!.name}: ${TIME(run.ticks)}, goal ${TIME(TRACKS[c]!.par * 120)}`) : null)
      }))]
    }
    const gains = () => {
      const k = this.k
      const n = (a: number, b: number) => Object.keys(k.slain).filter((i) => Number(i) >= a && Number(i) <= b).length
      return [this.s.list(
        this.s.facts([['Relic weapons', `${k.keys.length} of 12`], ['Traversal techniques', `${k.moves.length} of 16`], ['Guardian powers', `${k.power.length} of 22`], ['Pair finishers', `${k.pairs.length} of 276`], ['Hidden routes', `${k.routes.length} of 11`], ['Crests', `${n(78, 95)} of 18`], ['Hunters', `${n(96, 104)} of 9`], ['Legends', `${n(105, 113)} of 9`], ['Gifts', `${k.loot.length} of 12`], ['Letters', k.clears ? `Delivered ${k.clears}×` : `${k.stage} of 88`]]),
        h('h3', null, 'What they do'), h('p', { class: 'quiet' }, `Strength ${maxStrength(k)}.${n(78, 95) ? ` It returns ${2 * n(78, 95)}% faster.` : ''} Powers cost ${powerCost(k)} Soul, form finishers ${finishCost(k)}.`),
        h('h3', null, 'Newest finds'), ...(k.finds.length ? k.finds.slice(0, 12).map((f) => h('p', { class: 'quiet' }, this.findName(f))) : [h('p', { class: 'quiet' }, 'Nothing yet. The first inscription waits beside the lessons of Limbo.')]),
      )]
    }
    return this.rows(beast >= 0 ? `e-${beast}` : 'back', 'codex', close, 'Codex', ['Creatures', 'Guardians', 'Places', 'Finds'], [beasts, guardians, places, gains], () => [
      this.btn({ key: 'arms', label: 'Arsenal' }, () => this.nav.push(this.arsenal(() => this.nav.pop('arsenal')))),
    ])
  } // prettier-ignore
  private findName(f: string) {
    const [what, n] = f.split(':') as [string, string]
    const i = Number(n)
    return ({ sign: `Inscription of ${CHAPTER_NAMES[i]}`, move: travel[i], under: UNDER[i], relic: weaponName(FAMILY[i] ?? ''), decor: decor[i], route: TRACKS[i]?.name, crest: `Crest of ${speciesName(i)}`, hunter: `Badge of ${speciesName(i)}`, legend: `Light of ${speciesName(i)}`, power: `${bosses[i]?.spell}, from ${bosses[i]?.name}` })[what] ?? f
  } // prettier-ignore

  // Challenges

  /** Rows for the challenge board. */
  cards(): HTMLElement[] {
    const { app } = this
    const k = app.main.af!
    if (!app.unbound || !k.ub) return []
    return [h('h3', null, 'Unbound'), ...MODES.map((m) => {
      const why = m.id === 'post' ? '' : lockOf(app.main, m.id)
      const live = !!app.sides[m.id]?.run
      const b = this.btn({ key: `m-${m.id}`, label: m.name, note: live ? 'In progress' : this.best(m.id, k.best[m.id]) || (k.p.modeClears.includes(m.id) ? 'Cleared' : ''), why: why || undefined }, () => this.nav.push(this.mode(m.id)))
      return why ? b : this.line(b, m.finish)
    })]
  } // prettier-ignore
  private best(mode: string, b: Best | undefined): string {
    if (!b || (!b.clears && !b.score)) return ''
    if (mode === 'survival') return `Wave ${b.score}`
    if (mode === 'forge') return `${b.score} techniques`
    if (mode === 'letters' || mode === 'eclipse') return b.clears ? TIME(b.ticks) : `Letter ${b.score + 1}`
    return b.ticks ? TIME(b.ticks) : ''
  }
  mode(id: string): Screen {
    const { app } = this
    const m = MODES.find((x) => x.id === id)!
    const pop = () => this.nav.pop('mode')
    const k = app.main.af!
    const live = !!app.sides[id]?.run
    const day = new Date().toISOString().slice(0, 10)
    const foes = beaten(app.main)
    let weapon = app.main.profile.weapon as string
    let boss = foes[0] ?? 0
    let again = false
    const go = () => void app.after.startMode(id, { weapon, boss, again })
    const start = () => (live ? this.nav.push(this.s.confirm('Replace the open attempt?', ['Its progress ends without a record.'], 'Start again', go)) : go())
    return {
      id: 'mode', first: live ? 'resume' : 'start', back: pop, scene: MODE_SCENE[id] ?? 'tower',
      build: () => {
        const key = id === 'forge' ? `forge.${weapon}` : id === 'flawless' ? `flawless.${boss}` : id
        const u = k.ub!
        const today = u.records[`post.${day}`]
        return this.s.panel(m.name, '', h('span', { class: 'brass' }, `“${m.title}”`), [this.s.list(
          h('p', null, m.rules), h('p', { class: 'quiet' }, `Goal: ${m.finish}.`),
          this.s.facts(id === 'post' ? [['Today', today ? `${TIME(today.ticks)}, ${today.hits} hits taken` : 'Not delivered yet'], ['Days kept', NUM(Object.keys(u.records).filter((x) => x.startsWith('post.')).length)]] : [
            ['Best', this.best(id, k.best[key]) || '—'], ['With assists', this.best(id, k.best[`${key}.assisted`]) || '—'], ['Attempts', NUM((k.best[key]?.runs ?? 0) + (k.best[`${key}.assisted`]?.runs ?? 0))],
            ...(id === 'letters' ? [['Next letter', `${u.stage + 1} of 88`] as [string, string]] : []), ...(id === 'survival' ? [['Goal', `Wave ${WAVE_GOAL}`] as [string, string]] : []),
          ]),
          id === 'post' ? h('p', { class: 'quiet' }, `${day} (UTC). The result stays on this device. There is no public list.`) : null,
          assisted(app.settings) && id !== 'post' ? h('p', { class: 'soul' }, 'Assists are on. The result goes to the assisted records, and every reward still counts.') : null,
          id === 'letters' && u.stage > 0 ? this.btn({ key: 'again', label: 'From the first letter', on: again, note: again ? 'On' : 'Off' }, () => { again = !again; this.nav.refresh() }) : null,
          ...(id === 'forge' ? [h('h3', null, 'Weapon'), ...own(app.main).map((w) => this.btn({ key: `w-${w}`, label: weaponName(w), on: weapon === w, note: this.best('forge', k.best[`forge.${w}`]) }, () => { weapon = w; this.nav.refresh() }))] : []),
          ...(id === 'flawless' ? [h('h3', null, 'Guardian'), ...foes.map((i) => this.btn({ key: `b-${i}`, label: bosses[i]!.name, on: boss === i, note: k.best[`flawless.${i}`]?.clears ? '✓' : '' }, () => { boss = i; this.nav.refresh() }))] : []),
        )], [
          live ? this.btn({ key: 'resume', label: 'Continue the attempt' }, () => void app.after.resumeMode(id)) : null, this.btn({ key: 'start', label: live ? 'Start again' : 'Start' }, start), this.s.back(T.back, pop),
        ])
      },
    }
  } // prettier-ignore

  // Settings

  prefs(s: Settings, change: () => void): (HTMLElement | null)[] {
    const { app } = this
    const k = app.main.af?.ub
    const flag = (key: 'crisp' | 'coach', label: string, note: string) => this.line(this.btn({ key: `u-${key}`, label, on: s[key], note: s[key] ? 'On' : 'Off' }, () => { s[key] = !s[key]; change() }), note)
    const own = ['heavy', 'art', 'travel', 'cycle', 'overdrive', 'finish', 'power', 'stride', 'parry'] as const
    return [
      k ? this.line(this.btn({ key: 'u-on', label: 'Unbound', on: k.on, note: k.on ? 'On' : 'Off' }, () => void app.free.set({ act: 'on', n: k.on ? 0 : 1 }).then(() => this.nav.refresh())), 'Holds for the next descent. A running one keeps its rules. Changes at once.') : null,
      flag('coach', 'Lessons and technique names', 'Every lesson appears once. Names appear until a technique has landed.'),
      flag('crisp', 'Lock character quality', 'Characters, enemies and warnings always stay at full painted detail. Resolution then only changes the painted distance.'),
      this.btn({ key: 'u-again', label: 'Bring its usual controls back' }, () => { const d = defaults().game; for (const a of own) s.game[a] = d[a]; change() }),
      h('h3', null, 'Lessons'), ...LESSONS.map((l) => h('p', { class: 'quiet' }, h('b', null, `${l.title}. `), ...app.hud.rich(l.text))),
    ]
  } // prettier-ignore
}
const weakOf = (i: number) => enemies[i]?.weak ?? 0
