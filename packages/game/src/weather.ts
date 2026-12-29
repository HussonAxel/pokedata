import type { BuildingId } from "./data";
import type { PokemonType } from "./types";

/*
 * Le temps qu'il fait, par tranches de deux heures. Il dépend du calendrier et non de la
 * partie : on peut l'annoncer à l'avance et rejouer une simulation à l'identique. Une
 * sécheresse se prépare, comme dans un jeu de colonie : c'est ce qui rend l'entrepôt utile.
 */

export const WEATHER_IDS = ["sunny", "cloudy", "rain", "storm", "drought", "snow"] as const;
export type WeatherId = (typeof WEATHER_IDS)[number];

export interface Weather {
  id: WeatherId;
  name: string;
  /** Ce que ça change, en une phrase. */
  effect: string;
  /** Bonus ou malus de production par bâtiment, ajoutés aux synergies. */
  production: Partial<Record<BuildingId, number>>;
  /** Multiplicateurs de ce que boivent et mangent les habitants. */
  thirst: number;
  hunger: number;
  /** Points de confort gagnés ou perdus par tous, sauf ceux que ce temps ne gêne pas. */
  comfort: number;
  /** Types que ce temps ne gêne pas, ou qui l'apprécient. */
  enjoyedBy: readonly PokemonType[];
}

export const WEATHERS: Readonly<Record<WeatherId, Weather>> = {
  sunny: {
    id: "sunny",
    name: "Ciel dégagé",
    effect: "Verger +15 %, Générateur +10 %.",
    production: { orchard: 0.15, generator: 0.1 },
    thirst: 1.1,
    hunger: 1,
    comfort: 2,
    enjoyedBy: [],
  },
  cloudy: {
    id: "cloudy",
    name: "Nuageux",
    effect: "Rien de particulier.",
    production: {},
    thirst: 1,
    hunger: 1,
    comfort: 0,
    enjoyedBy: [],
  },
  rain: {
    id: "rain",
    name: "Pluie",
    effect: "Source +35 %, Verger +10 %, Carrière −10 %.",
    production: { spring: 0.35, orchard: 0.1, quarry: -0.1 },
    thirst: 0.8,
    hunger: 1,
    comfort: -3,
    enjoyedBy: ["water", "grass", "bug"],
  },
  storm: {
    id: "storm",
    name: "Orage",
    effect: "Générateur +50 %, Source +20 %, Carrière −25 %.",
    production: { generator: 0.5, spring: 0.2, quarry: -0.25 },
    thirst: 0.8,
    hunger: 1.1,
    comfort: -8,
    enjoyedBy: ["electric", "dragon", "water"],
  },
  drought: {
    id: "drought",
    name: "Sécheresse",
    effect: "Source −70 %, Verger −35 %, et on boit moitié plus.",
    production: { spring: -0.7, orchard: -0.35 },
    thirst: 1.5,
    hunger: 1,
    comfort: -6,
    enjoyedBy: ["fire", "ground", "rock"],
  },
  snow: {
    id: "snow",
    name: "Neige",
    effect: "Verger −25 %, Source −15 %, et on mange un quart de plus.",
    production: { orchard: -0.25, spring: -0.15 },
    thirst: 0.9,
    hunger: 1.25,
    comfort: -4,
    enjoyedBy: ["ice", "water", "steel"],
  },
};

export const WEATHER_SLOT_MS = 2 * 3600 * 1000;

/** Tirage déterministe entre 0 et 1 pour une tranche donnée. */
function draw(slot: number): number {
  let value = Math.imul(slot ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  value = Math.imul(value ^ (value >>> 15), 0x85ebca6b) >>> 0;
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35) >>> 0;
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

const pick = (slot: number): WeatherId => {
  const month = new Date(slot * WEATHER_SLOT_MS).getUTCMonth();
  const winter = month === 11 || month <= 1;
  const weights: [WeatherId, number][] = winter
    ? [
        ["sunny", 26],
        ["cloudy", 26],
        ["snow", 22],
        ["rain", 12],
        ["drought", 8],
        ["storm", 6],
      ]
    : [
        ["sunny", 34],
        ["cloudy", 24],
        ["rain", 20],
        ["drought", 12],
        ["storm", 10],
      ];
  let roll = draw(slot) * weights.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [id, weight] of weights) {
    roll -= weight;
    if (roll < 0) return id;
  }
  return "cloudy";
};

export const weatherSlot = (time: number) => Math.floor(time / WEATHER_SLOT_MS);

export function weatherOfSlot(slot: number): Weather {
  const id = pick(slot);
  // Jamais deux sécheresses de suite : la réserve doit pouvoir se refaire.
  return WEATHERS[id === "drought" && pick(slot - 1) === "drought" ? "cloudy" : id];
}

export const weatherAt = (time: number): Weather => weatherOfSlot(weatherSlot(time));

export interface Forecast {
  weather: Weather;
  /** Début et fin de la tranche, en millisecondes epoch. */
  from: number;
  to: number;
}

/** Le temps des prochaines tranches, celle en cours comprise. */
export function forecast(time: number, slots = 5): Forecast[] {
  const first = weatherSlot(time);
  return Array.from({ length: slots }, (_, index) => ({
    weather: weatherOfSlot(first + index),
    from: (first + index) * WEATHER_SLOT_MS,
    to: (first + index + 1) * WEATHER_SLOT_MS,
  }));
}
