export const STAT_LABELS: Record<string, string> = {
  hp: "PV",
  attack: "Attaque",
  defense: "Défense",
  "special-attack": "Attaque spéciale",
  "special-defense": "Défense spéciale",
  speed: "Vitesse",
  special: "Spécial",
};

/** Libellés courts, pour les espaces étroits comme les cartes d'aperçu. */
export const STAT_SHORT_LABELS: Record<string, string> = {
  hp: "PV",
  attack: "Att.",
  defense: "Déf.",
  "special-attack": "Att. Spé.",
  "special-defense": "Déf. Spé.",
  speed: "Vit.",
  special: "Spé.",
};

// Identifiants de pokemon_move_methods dans le catalogue PokéAPI.
const MOVE_METHOD_LABELS: Record<number, string> = {
  1: "Montée de niveau",
  2: "Reproduction",
  3: "Maître des capacités",
  4: "CT / CS",
  5: "Pikachu surfeur (Stadium)",
  6: "Reproduction avec Balle Lumière",
  7: "Purification (Colosseum)",
  8: "Capacité obscure (XD)",
  9: "Purification (XD)",
  10: "Changement de forme",
  11: "Boîte Zygarde",
  12: "Entraînement",
  13: "Réapprentissage",
};

/** Couleur de chaque méthode d'apprentissage ; les méthodes rares restent neutres. */
export const MOVE_METHOD_COLORS: Record<number, string> = {
  1: "#3fa34d",
  2: "#e07fb0",
  3: "#e0a030",
  4: "#3b82f6",
  6: "#e07fb0",
  10: "#8b5cf6",
  12: "#14b8a6",
};

export function formatMoveMethod(methodId: number) {
  return MOVE_METHOD_LABELS[methodId] ?? "Méthode non renseignée";
}

export const LEVEL_UP_METHOD = 1;

/** Niveau 1 : attaque de départ ; niveau 0 en montée de niveau : apprise en évoluant. */
export function formatLearnLevel(level: number) {
  if (level === 0) return "Évolution";
  if (level === 1) return "Départ";
  return level;
}

const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });
export function formatNumber(value: number) {
  return number.format(value);
}

export function formatMeasurement(value: number | null, unit: string) {
  return value === null ? "Non renseigné" : `${formatNumber(value / 10)} ${unit}`;
}

export function formatGender(rate: number) {
  if (rate === -1) return "Asexué";
  return `${formatNumber((8 - rate) * 12.5)} % mâles · ${formatNumber(rate * 12.5)} % femelles`;
}

const TIME_OF_DAY_LABELS: Record<string, string> = {
  day: "de jour",
  night: "de nuit",
  dusk: "au crépuscule",
  "full-moon": "une nuit de pleine lune",
};

/** Déclencheurs dont le nom ne fait que redire la condition qui les accompagne. */
const USE_MOVE_TRIGGERS: Record<number, string> = {
  11: " en style agile (Légendes : Arceus)",
  12: " en style puissant (Légendes : Arceus)",
  14: "",
};
const LEVEL_UP_IN_BATTLE = 10;

type EvolutionCondition = {
  triggerId: number | null;
  triggerName: string | null;
  triggerItem: string | null;
  triggerItemIdentifier: string | null;
  heldItem: string | null;
  heldItemIdentifier: string | null;
  minimumLevel: number | null;
  minimumHappiness: number | null;
  minimumBeauty: number | null;
  minimumAffection: number | null;
  timeOfDay: string | null;
  needsOverworldRain: boolean;
  turnUpsideDown: boolean;
  location: string | null;
  knownMove: string | null;
  knownMoveType: string | null;
  tradeSpecies: string | null;
  relativePhysicalStats: number | null;
  genderId: number | null;
  partySpecies: string | null;
  partyType: string | null;
  needsMultiplayer: boolean;
  nearSpecialRock: boolean;
  usedMove: string | null;
  minimumMoveCount: number | null;
  minimumSteps: number | null;
  minimumDamageTaken: number | null;
  /** Région où l'évolution a lieu, ou celle qui donnerait une autre forme. */
  region: string | null;
  outsideRegion: string | null;
  /** Forme de départ, quand elle décide du résultat. */
  requiredForm: string | null;
  dependsOnNature: boolean;
  percentageChance: number | null;
  /** Méthode propre à Légendes : Arceus, quand les autres jeux en ont une autre. */
  onlyInArceus: boolean;
};

/** « à Alola », « hors d’Alola » : noms de région sans article. */
const outside = (region: string) =>
  /^[AEIOUYÉ]/.test(region) ? `hors d’${region}` : `hors de ${region}`;

/** Comparaison Attaque / Défense de Debugant (`relative_physical_stats`). */
const PHYSICAL_STATS_LABELS: Record<number, string> = {
  1: "Attaque > Défense",
  0: "Attaque = Défense",
  [-1]: "Attaque < Défense",
};

/**
 * Morceaux d'une condition d'évolution ; `item` permet de rendre les objets autrement
 * qu'en texte (lien vers leur fiche).
 */
export function evolutionConditionParts<T>(
  condition: EvolutionCondition,
  item: (prefix: string, name: string, identifier: string | null) => T,
  level: (value: number) => T | string = (value) => `Niveau ${value}`,
) {
  return [
    condition.requiredForm,
    condition.triggerItem
      ? item("Objet :", condition.triggerItem, condition.triggerItemIdentifier)
      : // Un niveau minimum suppose déjà une montée de niveau : inutile de le redire.
        condition.minimumLevel !== null || condition.usedMove !== null
        ? null
        : condition.triggerName,
    condition.heldItem ? item("en tenant", condition.heldItem, condition.heldItemIdentifier) : null,
    condition.minimumLevel !== null ? level(condition.minimumLevel) : null,
    condition.triggerId === LEVEL_UP_IN_BATTLE ? "en combat" : null,
    condition.minimumHappiness !== null ? `bonheur ≥ ${condition.minimumHappiness}` : null,
    condition.minimumBeauty !== null ? `beauté ≥ ${condition.minimumBeauty}` : null,
    condition.minimumAffection !== null ? `affection ≥ ${condition.minimumAffection}` : null,
    condition.timeOfDay ? (TIME_OF_DAY_LABELS[condition.timeOfDay] ?? condition.timeOfDay) : null,
    condition.genderId === 1 ? "femelle" : condition.genderId === 2 ? "mâle" : null,
    condition.location ? `lieu : ${condition.location}` : null,
    condition.nearSpecialRock ? "près du rocher recouvert de mousse ou de glace" : null,
    condition.minimumSteps !== null
      ? `après ${formatNumber(condition.minimumSteps)} pas avec la fonction En avant !`
      : null,
    condition.usedMove
      ? `après avoir utilisé ${condition.usedMove}${condition.minimumMoveCount ? ` ${condition.minimumMoveCount} fois` : ""}${USE_MOVE_TRIGGERS[condition.triggerId ?? 0] ?? ""}`
      : null,
    condition.minimumDamageTaken !== null
      ? `après avoir perdu ${condition.minimumDamageTaken} PV ou plus`
      : null,
    condition.partySpecies ? `avec ${condition.partySpecies} dans l’équipe` : null,
    condition.partyType ? `avec un Pokémon de type ${condition.partyType} dans l’équipe` : null,
    condition.needsMultiplayer ? "avec un autre joueur (Union Circle)" : null,
    condition.knownMove ? `en connaissant ${condition.knownMove}` : null,
    condition.knownMoveType
      ? `en connaissant une attaque de type ${condition.knownMoveType}`
      : null,
    condition.tradeSpecies ? `contre ${condition.tradeSpecies}` : null,
    condition.relativePhysicalStats !== null
      ? (PHYSICAL_STATS_LABELS[condition.relativePhysicalStats] ?? null)
      : null,
    condition.needsOverworldRain ? "sous la pluie" : null,
    condition.turnUpsideDown ? "console retournée" : null,
    condition.dependsOnNature ? "selon la nature" : null,
    condition.region ? `à ${condition.region}` : null,
    condition.outsideRegion ? outside(condition.outsideRegion) : null,
    condition.percentageChance !== null ? `${condition.percentageChance} % de chances` : null,
    // « à Hisui » nomme déjà ce jeu.
    condition.onlyInArceus && !condition.region ? "dans Légendes : Arceus" : null,
  ].filter((part) => part !== null);
}

export function formatEvolutionCondition(condition: EvolutionCondition) {
  return (
    evolutionConditionParts(condition, (prefix, name) => `${prefix} ${name}`).join(" · ") ||
    "Condition non renseignée"
  );
}

/** Emplacement d'un talent chez un Pokémon : « Talent 1 », « Talent caché ». */
export function formatAbilitySlot(ability: { slot: number; isHidden: boolean }) {
  return ability.isHidden ? "Talent caché" : `Talent ${ability.slot}`;
}
