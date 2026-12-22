/** Ce qu'un joueur investit en Vitesse, du pire au meilleur cas. */
export type SpeedProfile = { id: string; label: string; hint: string; value: number };

/** Niveaux où l'on compare : les combats officiels au 50, les autres au 100. */
export const LEVELS = [50, 100] as const;
export type Level = (typeof LEVELS)[number];

/**
 * Vitesse au niveau donné. `effort` : points d'effort (ou expérience de statistique) déjà
 * divisés par quatre ; `nature` en pourcentage, pour rester en calcul entier.
 */
const speedAt = (
  base: number,
  level: Level,
  { genes, effort, nature = 100 }: { genes: number; effort: number; nature?: number },
) => Math.floor(((Math.floor(((2 * base + genes + effort) * level) / 100) + 5) * nature) / 100);

/**
 * Vitesses utiles d'un Pokémon. Avant la troisième génération, ni nature ni points d'effort :
 * les DV vont de 0 à 15 (comptés double) et l'expérience de statistique monte partout.
 */
export function speedProfiles(base: number, generation: number, level: Level): SpeedProfile[] {
  const old = generation <= 2;
  const max = old
    ? speedAt(base, level, { genes: 30, effort: 63 })
    : speedAt(base, level, { genes: 31, effort: 63, nature: 110 });

  return [
    {
      id: "min",
      label: "Minimum",
      hint: old ? "DV 0, sans expérience" : "IV 0, nature défavorable : pour Distorsion",
      value: speedAt(base, level, { genes: 0, effort: 0, nature: old ? 100 : 90 }),
    },
    ...(old
      ? []
      : [
          {
            id: "neutral",
            label: "Sans EV",
            hint: "IV 31, nature neutre",
            value: speedAt(base, level, { genes: 31, effort: 0 }),
          },
          {
            id: "invested",
            label: "252 EV",
            hint: "IV 31, nature neutre",
            value: speedAt(base, level, { genes: 31, effort: 63 }),
          },
        ]),
    {
      id: "max",
      label: "Maximum",
      hint: old ? "DV 15, expérience maximale" : "252 EV, nature favorable",
      value: max,
    },
    {
      id: "boosted",
      label: "Max. ×1,5",
      hint: generation >= 4 ? "Un cran, ou Mouchoir Choix" : "Un cran de Vitesse",
      value: Math.floor(max * 1.5),
    },
    { id: "doubled", label: "Max. ×2", hint: "Deux crans, comme après Hâte", value: max * 2 },
  ];
}

type Runner = { stats: Record<string, number> };

/** Pokémon regroupés par Vitesse de base, du plus rapide au plus lent. */
export function speedTiers<T extends Runner>(entries: T[]) {
  const tiers = new Map<number, T[]>();
  for (const entry of entries) {
    const base = entry.stats.speed;
    if (base === undefined) continue;
    tiers.set(base, [...(tiers.get(base) ?? []), entry]);
  }
  return [...tiers].map(([base, pokemon]) => ({ base, pokemon })).sort((a, b) => b.base - a.base);
}
