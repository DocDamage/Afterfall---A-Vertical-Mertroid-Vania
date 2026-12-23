/**
 * Files in public/ that no build carries. The early studies are reference artwork and the modules are compiled into the
 * game (Afterfall/docs/07). Figures that the Character Overhaul repainted stay in public/ as supplied originals, but the
 * game must never ask for them, so a request fails loudly instead of bringing the old drawings back.
 */
export const OLD_FIGURES =
  /^(actors\/|afterfall\/(actors\/|portraits\/|motion\/(?!objects\/|signals\/))|living\/motion\/(?!wonder\/)|painted\/(living\/|afterfall\/iri_))/
export const IDLE = new RegExp(
  `${OLD_FIGURES.source}|^(afterfall\\/(manifest\\.json$|[^/]+\\.mjs$)|living\\/[^/]+\\.mjs$)`,
)
