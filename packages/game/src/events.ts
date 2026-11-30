import { REGIONS, type BuildingId } from "./data";
import type { GameState } from "./state";
import type { Dex, PokemonType, Species } from "./types";

/*
 * Événements de la semaine et rumeurs. Ils changent chaque lundi, selon le calendrier
 * réel et non la graine de la partie : toutes les parties vivent la même semaine.
 * Le temps de référence est `state.lastTick`, pour que la simulation reste rejouable.
 */

const WEEK_MS = 7 * 24 * 3600 * 1000;
/** Lundi 5 janvier 1970, minuit UTC : le début de la première semaine pleine. */
const FIRST_MONDAY = 4 * 24 * 3600 * 1000;

export const weekIndex = (time: number) => Math.floor((time - FIRST_MONDAY) / WEEK_MS);

/** Début de la semaine suivante, pour annoncer quand l'événement change. */
export const nextWeekStart = (time: number) => FIRST_MONDAY + (weekIndex(time) + 1) * WEEK_MS;

export interface WeeklyEvent {
  id: string;
  name: string;
  description: string;
  /** Bonus de production par bâtiment. */
  production?: Partial<Record<BuildingId, number>>;
  /** Types plus fréquents en expédition, et dans quelle région (toutes si absent). */
  encounters?: { types: readonly PokemonType[]; region?: number; weight: number };
  /** Multiplicateurs divers. */
  shiny?: number;
  xp?: number;
  newSpecies?: number;
  loot?: number;
}

export const WEEKLY_EVENTS: readonly WeeklyEvent[] = [
  {
    id: "berry-festival",
    name: "Festival des baies",
    description: "Les arbres ploient sous les fruits : +25 % au Verger.",
    production: { orchard: 0.25 },
  },
  {
    id: "hoenn-rains",
    name: "Saison des pluies à Hoenn",
    description: "Les Pokémon Eau sont trois fois plus fréquents à Hoenn, et la Source gagne 20 %.",
    production: { spring: 0.2 },
    encounters: { types: ["water"], region: 3, weight: 3 },
  },
  {
    id: "star-shower",
    name: "Pluie d'étoiles",
    description: "Les chromatiques sont deux fois plus fréquents.",
    shiny: 2,
  },
  {
    id: "training-week",
    name: "Semaine de l'entraînement",
    description: "+50 % d'expérience en expédition.",
    xp: 1.5,
  },
  {
    id: "ore-fair",
    name: "Foire aux minerais",
    description: "+25 % à la Carrière et +15 % à la Forge.",
    production: { quarry: 0.25, forge: 0.15 },
  },
  {
    id: "great-migration",
    name: "Grande migration",
    description: "Les espèces que tu n'as pas encore capturées sortent deux fois plus souvent.",
    newSpecies: 2,
  },
  {
    id: "spirit-night",
    name: "Nuit des esprits",
    description: "Les Pokémon Spectre et Ténèbres sont trois fois plus fréquents partout.",
    encounters: { types: ["ghost", "dark"], weight: 3 },
  },
  {
    id: "gold-rush",
    name: "Ruée vers l'or",
    description: "+30 % de butin à chaque retour d'expédition.",
    loot: 1.3,
  },
  {
    id: "storm-week",
    name: "Semaine des orages",
    description: "+25 % au Générateur, et les Pokémon Électrik sont deux fois plus fréquents.",
    production: { generator: 0.25 },
    encounters: { types: ["electric"], weight: 2 },
  },
];

export function weeklyEvent(time: number): WeeklyEvent {
  const index = weekIndex(time);
  return WEEKLY_EVENTS[
    ((index % WEEKLY_EVENTS.length) + WEEKLY_EVENTS.length) % WEEKLY_EVENTS.length
  ]!;
}

export const eventOf = (state: GameState) => weeklyEvent(state.lastTick);

/** Bonus de production de la semaine pour un bâtiment (0 si aucun). */
export const eventProduction = (state: GameState, building: BuildingId) =>
  eventOf(state).production?.[building] ?? 0;

/** Poids de rencontre d'une espèce dans une région, selon l'événement de la semaine. */
export function eventEncounterWeight(state: GameState, species: Species, region: number): number {
  const encounters = eventOf(state).encounters;
  if (!encounters) return 1;
  if (encounters.region && encounters.region !== region) return 1;
  return species.types.some((type) => encounters.types.includes(type)) ? encounters.weight : 1;
}

/** Générateur à graine, pour tirer les rumeurs de la semaine sans toucher à la partie. */
function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Rumor {
  species: Species;
  region: number;
  text: string;
}

/** Une espèce rare est dix fois plus fréquente là où court sa rumeur. */
export const RUMOR_WEIGHT = 10;

/**
 * Deux rumeurs par semaine, dans les régions ouvertes : des formes de base rares
 * (faible taux de capture) pas encore capturées, légendaires exclus. Une fois l'espèce
 * capturée, la rumeur passe à une autre.
 */
export function rumorsOf(state: GameState, dex: Dex): Rumor[] {
  const draw = seeded(weekIndex(state.lastTick) * 7919 + state.regions.length);
  const rumors: Rumor[] = [];
  const used = new Set<number>();
  // Une rumeur ne parle que d'espèces encore absentes du Pokédex.
  const caught = new Set(state.caught);
  for (let attempt = 0; attempt < 10 && rumors.length < 2; attempt++) {
    const region = state.regions[Math.floor(draw() * state.regions.length)] ?? 1;
    const rare = [...dex.values()]
      .filter(
        (species) =>
          species.generation === region &&
          species.evolvesFrom === null &&
          !species.legendary &&
          species.captureRate <= 75 &&
          !caught.has(species.id) &&
          !used.has(species.id),
      )
      .sort((a, b) => a.id - b.id);
    const species = rare[Math.floor(draw() * rare.length)];
    if (!species) continue;
    used.add(species.id);
    rumors.push({
      species,
      region,
      text: `On raconte qu'un ${species.name} a été aperçu à ${REGIONS[region - 1]}.`,
    });
  }
  return rumors;
}

export function rumorWeight(state: GameState, dex: Dex, species: Species, region: number): number {
  return rumorsOf(state, dex).some(
    (rumor) => rumor.species.id === species.id && rumor.region === region,
  )
    ? RUMOR_WEIGHT
    : 1;
}
