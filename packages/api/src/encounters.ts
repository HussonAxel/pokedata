/**
 * Regroupement des emplacements de rencontre PokeAPI. La source détaille une
 * ligne par emplacement et par combinaison de conditions (météo, moment,
 * avancée du jeu…) : Taupiqueur compte 48 lignes dans Épée/Bouclier pour
 * 5 lieux. On les réunit par lieu, zone, méthode et version.
 */

export type EncounterSlot = {
  id: number;
  versionId: number;
  versionGroupId: number;
  locationId: number;
  location: string | null;
  areaId: number;
  area: string;
  method: string | null;
  minLevel: number;
  maxLevel: number;
  rarity: number | null;
};

export type EncounterConditionLink = {
  encounterId: number;
  valueId: number;
  kind: string;
  name: string;
};

/** Valeurs de conditions observées dans une zone et une version, toutes espèces confondues. */
export type AreaConditionValue = {
  areaId: number;
  versionId: number;
  valueId: number;
  kind: string;
  name: string;
};

/**
 * Libellés courts des conditions de 8G, que PokeAPI ne traduit pas en français
 * (« Start a max raid with a difficulty of 5 stars. »).
 */
const CONDITION_LABELS_FR: Record<string, string> = {
  "weather-normal": "Temps normal",
  "weather-overcast": "Nuageux",
  "weather-raining": "Pluie",
  "weather-thunderstorm": "Orage",
  "weather-snowing": "Neige",
  "weather-snowstorm": "Blizzard",
  "weather-sandstorm": "Tempête de sable",
  "weather-intense-sun": "Soleil intense",
  "weather-fog": "Brouillard",
  "max-den-rarity-common": "Antre commun",
  "max-den-rarity-rare": "Antre rare",
  "max-den-rarity-special": "Antre spécial",
  "max-den-rating-1-star": "Raid 1★",
  "max-den-rating-2-star": "Raid 2★",
  "max-den-rating-3-star": "Raid 3★",
  "max-den-rating-4-star": "Raid 4★",
  "max-den-rating-5-star": "Raid 5★",
};

/** Libellé d'une condition, raccourci en français quand PokeAPI n'a que l'anglais. */
export const conditionLabel = (identifier: string, name: string, language: "fr" | "en") =>
  (language === "fr" && CONDITION_LABELS_FR[identifier]) || name;

export type EncounterGroup = {
  versionId: number;
  versionGroupId: number;
  locationId: number;
  location: string | null;
  areaId: number;
  area: string;
  method: string | null;
  minLevel: number;
  maxLevel: number;
  /** Meilleure chance d'apparition, en %, sur les combinaisons de conditions : « jusqu'à X % ». */
  rate: number | null;
  /** Conditions vraiment restrictives, triées par nom. */
  conditions: string[];
};

const byName = (a: string, b: string) => a.localeCompare(b, "fr");

/** `Map.groupBy` (ES2024) sans dépendre de sa disponibilité côté navigateur. */
export function groupBy<T, K>(items: Iterable<T>, key: (item: T) => K) {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

export function groupEncounters(
  slots: EncounterSlot[],
  links: EncounterConditionLink[],
  universe: AreaConditionValue[],
): EncounterGroup[] {
  const linksByEncounter = groupBy(links, (link) => link.encounterId);
  const universeByArea = groupBy(universe, (value) => `${value.areaId}:${value.versionId}`);
  const groups = groupBy(slots, (slot) => `${slot.versionId}:${slot.areaId}:${slot.method ?? ""}`);

  return [...groups.values()].map((group) => {
    const [first] = group as [EncounterSlot, ...EncounterSlot[]];
    const conditionsOf = (slot: EncounterSlot) => linksByEncounter.get(slot.id) ?? [];

    // Les emplacements d'une même combinaison de conditions s'additionnent.
    const rates = new Map<string, number>();
    for (const slot of group) {
      if (slot.rarity === null) continue;
      const key = conditionsOf(slot)
        .map((link) => link.valueId)
        .sort((a, b) => a - b)
        .join(",");
      rates.set(key, (rates.get(key) ?? 0) + slot.rarity);
    }

    // Une famille de conditions n'est affichée que si chaque emplacement en dépend
    // et qu'elle ne couvre pas toutes les valeurs possibles de la zone ; au-delà de
    // la moitié, on nomme plutôt les exclues : « Sauf Brouillard, Pluie ».
    const possible = universeByArea.get(`${first.areaId}:${first.versionId}`) ?? [];
    const groupLinks = group.flatMap(conditionsOf);
    const conditions = [...groupBy(groupLinks, (link) => link.kind)].flatMap(
      ([kind, kindLinks]) => {
        const everywhere = group.every((slot) =>
          conditionsOf(slot).some((link) => link.kind === kind),
        );
        const used = new Set(kindLinks.map((link) => link.valueId));
        const missing = possible.filter((value) => value.kind === kind && !used.has(value.valueId));
        if (!everywhere || !missing.length) return [];
        if (missing.length < used.size) {
          const names = [...new Set(missing.map((value) => value.name))].sort(byName);
          return [`Sauf ${names.join(", ")}`];
        }
        return [...new Set(kindLinks.map((link) => link.name))];
      },
    );

    return {
      versionId: first.versionId,
      versionGroupId: first.versionGroupId,
      locationId: first.locationId,
      location: first.location,
      areaId: first.areaId,
      area: first.area,
      method: first.method,
      minLevel: Math.min(...group.map((slot) => slot.minLevel)),
      maxLevel: Math.max(...group.map((slot) => slot.maxLevel)),
      rate: rates.size ? Math.min(100, Math.max(...rates.values())) : null,
      conditions: conditions.sort(byName),
    };
  });
}
