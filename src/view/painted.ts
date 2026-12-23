/**
 * Where the painted cast lives. Some supplied cut-outs had bodies that let the room show through or white paper left
 * between the limbs. tools/unbound/clean.mjs wrote finished copies of those next to the originals, and these win.
 */
export const CLEAN = {
  actors: ['echo', 'fraud', 'gluttony', 'greed', 'heresy', 'reaper', 'refraction', 'tidal', 'treachery', 'violence'],
  afterfall: ['boss_angel', 'boss_archivist', 'boss_cathedral', 'boss_distance', 'boss_ninth', 'boss_unborn', 'event_ghost', 'event_invader', 'form_envy', 'form_wrath', 'npc_balcony', 'npc_bellspring', 'npc_root'], // prettier-ignore
}
const DONE = new Set(Object.entries(CLEAN).flatMap(([k, v]) => v.map((id) => `${k}/${id}`)))
/** Media path of a figure: `actors/<id>/…` or `afterfall/<id>/…` in the painted folder. */
export const painted = (path: string) => `painted/${DONE.has(path.split('/', 2).join('/')) ? 'clean/' : ''}${path}`
