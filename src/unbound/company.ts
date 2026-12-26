// Keep the licensed tables and stable weapon / enemy IDs intact.
import { weapons as arsenal, enemies as roster } from './kit/content.mjs'
export const weapons = arsenal.map((w) =>
  w.id === 22
    ? {
        ...w,
        name: 'The Broken Oath',
        ultimate: 'Revoke the Oath',
        art: 'Sever',
        moves: w.moves.map((m) => ({ ...m, name: m.name === 'Fold' ? 'Sever' : m.name.replace(/^Post /, 'Oath ') })),
      }
    : w,
)
export const enemies = roster.map((e) => (e.id === 66 ? { ...e, name: 'Oath Thief' } : e))
