/**
 * Jour UTC au format entier `AAAAMMJJ`, partagé par le serveur et le navigateur
 * sans décalage de fuseau horaire.
 */
export function utcDayKey(date: Date): number {
  return date.getUTCFullYear() * 10_000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
}

/**
 * Index déterministe du Pokémon à la une pour une journée donnée. Un décalage
 * (`offset`) permet au visiteur d'en découvrir d'autres sans suivre l'ordre
 * numérique : le mélange de Knuth répartit les choix sur tout le catalogue.
 */
export function pickFeaturedIndex(total: number, date: Date, offset = 0): number {
  if (total <= 0) return -1;
  const seed = (utcDayKey(date) + Math.trunc(offset)) >>> 0;
  const mixed = Math.imul(seed ^ (seed >>> 16), 2_654_435_761) >>> 0;
  return mixed % total;
}
