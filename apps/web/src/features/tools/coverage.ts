import type { TypeChartData } from "@/features/team/weaknesses";

/** Meilleur multiplicateur qu'un ensemble de types d'attaque obtient contre un Pokémon. */
export function bestMultiplier(chart: TypeChartData, attacks: string[], target: string[]) {
  const index = new Map(chart.types.map((entry, position) => [entry.identifier, position]));
  const columns = target.flatMap((identifier) => index.get(identifier) ?? []);

  return attacks.reduce((best, attack) => {
    const row = index.get(attack);
    if (row === undefined) return best;
    const multiplier = columns.reduce(
      (product, column) => (product * (chart.factors[row]?.[column] ?? 100)) / 100,
      1,
    );
    return Math.max(best, multiplier);
  }, 0);
}

/** Ce que l'équipe inflige au mieux à chaque type, pris seul. */
export function typeCoverage(chart: TypeChartData, attacks: string[]) {
  return chart.types.map((type) => ({
    ...type,
    multiplier: bestMultiplier(chart, attacks, [type.identifier]),
  }));
}

/** Pokémon contre lesquels aucun des types d'attaque n'est au moins neutre. */
export function resistingAll<T extends { types: string[] }>(
  chart: TypeChartData,
  attacks: string[],
  entries: T[],
) {
  if (!attacks.length) return [];
  // Une génération compte moins de deux cents combinaisons de types pour mille Pokémon.
  const known = new Map<string, boolean>();
  return entries.filter(({ types }) => {
    const key = types.join();
    const resists = known.get(key) ?? bestMultiplier(chart, attacks, types) < 1;
    known.set(key, resists);
    return resists;
  });
}
