type Variety = {
  identifier: string;
  isDefault: boolean;
  speciesIdentifier: string;
  types: string[];
  stats: Record<string, number>;
};

/**
 * Une ligne par façon de jouer une espèce : les variétés qui partagent types et
 * statistiques de base se confondent (treize couleurs de Météno, casquettes de Pikachu,
 * Gigamax). La première rencontrée est gardée : trier la variété par défaut en tête.
 */
export function distinctVarieties<T extends Variety>(rows: T[]) {
  const seen = new Set<string>();
  return rows.flatMap(({ isDefault: _isDefault, speciesIdentifier, ...row }) => {
    const key = [speciesIdentifier, row.types.join(), Object.values(row.stats).join()].join(":");
    if (seen.has(key)) return [];
    seen.add(key);
    return [row];
  });
}
