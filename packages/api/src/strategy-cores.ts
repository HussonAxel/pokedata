/**
 * Duos les plus joués d'un format, repris de pkmnteambuilder (lib/cores.ts).
 * `teammates[A][B]` est la part des équipes de A qui jouent aussi B : usage(A) × teammates[A][B]
 * est donc la part de toutes les équipes qui jouent les deux. Chaque Pokémon ne garde que ses
 * meilleurs coéquipiers : sur les deux sens, la plus grande valeur est celle qui n'a pas été coupée.
 */
export function topDuos(
  rows: { pokemonId: number; usage: number; teammates: Record<string, number> }[],
  limit = 12,
) {
  const usage = new Map(rows.map((row) => [row.pokemonId, row.usage]));
  const pairs = new Map<string, { members: [number, number]; share: number }>();

  for (const row of rows) {
    for (const [other, given] of Object.entries(row.teammates)) {
      const partner = Number(other);
      if (partner === row.pokemonId || !usage.has(partner)) continue;
      const share = row.usage * given;
      const key = [row.pokemonId, partner].sort((a, b) => a - b).join("-");
      const seen = pairs.get(key);
      if (!seen || seen.share < share) pairs.set(key, { members: [row.pokemonId, partner], share });
    }
  }

  return [...pairs.values()]
    .map(({ members, share }) => ({
      // Le plus joué d'abord, quel que soit le sens qui a donné la paire.
      members: [...members].sort((a, b) => (usage.get(b) ?? 0) - (usage.get(a) ?? 0)) as [
        number,
        number,
      ],
      share,
    }))
    .sort((a, b) => b.share - a.share)
    .slice(0, limit);
}
