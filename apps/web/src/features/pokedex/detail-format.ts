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
};

export function formatMoveMethod(methodId: number) {
  return MOVE_METHOD_LABELS[methodId] ?? "Méthode non renseignée";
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

/** Les noms de formes ne sont pas encore traduits dans le catalogue. */
export function formatForm(identifier: string) {
  return identifier.replaceAll("-", " ");
}

/** Première lettre en capitale : « Forme alola » plutôt que « forme alola ». */
export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const REGION_LABELS: Record<string, string> = {
  alola: "d’Alola",
  galar: "de Galar",
  hisui: "de Hisui",
  paldea: "de Paldea",
};

/** Mention de forme à placer après un nom : « de Galar », « (mega) ». Vide pour la variété par défaut. */
export function formatFormLabel(suffix: string) {
  if (!suffix) return "";

  return REGION_LABELS[suffix] ?? `(${formatForm(suffix)})`;
}

/** Nom d'une variété : « Flagadoss de Galar ». */
export function formatVarietyName(name: string, suffix: string) {
  return [name, formatFormLabel(suffix)].filter(Boolean).join(" ");
}

const TIME_OF_DAY_LABELS: Record<string, string> = {
  day: "de jour",
  night: "de nuit",
  dusk: "au crépuscule",
};

type EvolutionCondition = {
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
};

/**
 * Morceaux d'une condition d'évolution ; `item` permet de rendre les objets autrement
 * qu'en texte (lien vers leur fiche).
 */
export function evolutionConditionParts<T>(
  condition: EvolutionCondition,
  item: (prefix: string, name: string, identifier: string | null) => T,
) {
  return [
    condition.triggerItem
      ? item("Objet :", condition.triggerItem, condition.triggerItemIdentifier)
      : condition.triggerName,
    condition.heldItem ? item("en tenant", condition.heldItem, condition.heldItemIdentifier) : null,
    condition.minimumLevel !== null ? `niveau ${condition.minimumLevel}` : null,
    condition.minimumHappiness !== null ? `bonheur ≥ ${condition.minimumHappiness}` : null,
    condition.minimumBeauty !== null ? `beauté ≥ ${condition.minimumBeauty}` : null,
    condition.minimumAffection !== null ? `affection ≥ ${condition.minimumAffection}` : null,
    condition.timeOfDay ? (TIME_OF_DAY_LABELS[condition.timeOfDay] ?? condition.timeOfDay) : null,
    condition.needsOverworldRain ? "sous la pluie" : null,
    condition.turnUpsideDown ? "console retournée" : null,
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
