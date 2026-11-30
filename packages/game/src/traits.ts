import type { BuildingId } from "./data";
import type { Mon } from "./state";
import type { Species, StatKey, Stats } from "./types";

/*
 * Ce qui distingue deux individus d'une même espèce : la nature, le talent et le
 * chromatisme. Les natures et les talents jouent au foyer comme en combat.
 */

export interface Nature {
  id: string;
  name: string;
  /** Nom anglais, celui qu'attend le simulateur de combat. */
  showdown: string;
  plus: StatKey | null;
  minus: StatKey | null;
}

const nature = (
  id: string,
  name: string,
  showdown: string,
  plus: StatKey | null = null,
  minus: StatKey | null = null,
): Nature => ({ id, name, showdown, plus, minus });

/** Les 25 natures officielles : +10 % sur une stat, −10 % sur une autre, ou neutre. */
export const NATURES: readonly Nature[] = [
  nature("hardy", "Hardi", "Hardy"),
  nature("lonely", "Solo", "Lonely", "attack", "defense"),
  nature("brave", "Brave", "Brave", "attack", "speed"),
  nature("adamant", "Rigide", "Adamant", "attack", "spAttack"),
  nature("naughty", "Mauvais", "Naughty", "attack", "spDefense"),
  nature("bold", "Assuré", "Bold", "defense", "attack"),
  nature("docile", "Docile", "Docile"),
  nature("relaxed", "Relax", "Relaxed", "defense", "speed"),
  nature("impish", "Malin", "Impish", "defense", "spAttack"),
  nature("lax", "Lâche", "Lax", "defense", "spDefense"),
  nature("timid", "Timide", "Timid", "speed", "attack"),
  nature("hasty", "Pressé", "Hasty", "speed", "defense"),
  nature("serious", "Sérieux", "Serious"),
  nature("jolly", "Jovial", "Jolly", "speed", "spAttack"),
  nature("naive", "Naïf", "Naive", "speed", "spDefense"),
  nature("modest", "Modeste", "Modest", "spAttack", "attack"),
  nature("mild", "Doux", "Mild", "spAttack", "defense"),
  nature("quiet", "Discret", "Quiet", "spAttack", "speed"),
  nature("bashful", "Pudique", "Bashful"),
  nature("rash", "Foufou", "Rash", "spAttack", "spDefense"),
  nature("calm", "Calme", "Calm", "spDefense", "attack"),
  nature("gentle", "Gentil", "Gentle", "spDefense", "defense"),
  nature("sassy", "Malpoli", "Sassy", "spDefense", "speed"),
  nature("careful", "Prudent", "Careful", "spDefense", "spAttack"),
  nature("quirky", "Bizarre", "Quirky"),
];

const NATURE_BY_ID = new Map(NATURES.map((entry) => [entry.id, entry]));
export const natureOf = (mon: Pick<Mon, "nature">): Nature =>
  NATURE_BY_ID.get(mon.nature) ?? NATURES[0]!;

/** Stats de base corrigées par la nature. */
export function natureStats(stats: Stats, nature: Nature): Stats {
  if (!nature.plus || !nature.minus) return stats;
  return {
    ...stats,
    [nature.plus]: stats[nature.plus] * 1.1,
    [nature.minus]: stats[nature.minus] * 0.9,
  };
}

/** Talent de l'individu : celui de son emplacement chez son espèce (il suit l'évolution). */
export function abilityOf(mon: Pick<Mon, "abilitySlot">, species: Species): string | null {
  const abilities = species.abilities ?? [];
  return abilities[mon.abilitySlot] ?? abilities[0] ?? null;
}

type AbilityEffect =
  | {
      kind: "production";
      buildings: readonly BuildingId[] | "all";
      bonus: number;
      when?: "day" | "night";
    }
  | { kind: "stamina"; work?: number; rest?: number };

export interface FoyerAbility {
  effect: AbilityEffect;
  /** Ce que fait le talent au foyer, en une phrase. */
  description: string;
}

const production = (
  buildings: readonly BuildingId[] | "all",
  bonus: number,
  description: string,
  when?: "day" | "night",
): FoyerAbility => ({ effect: { kind: "production", buildings, bonus, when }, description });

/**
 * Talents qui jouent au foyer, par identifiant PokéAPI. Les autres n'ont d'effet qu'en
 * combat. Les bonus s'appliquent à l'efficacité du Pokémon, pas au bâtiment entier.
 */
export const FOYER_ABILITIES: Readonly<Record<string, FoyerAbility>> = {
  chlorophyll: production(["orchard"], 0.3, "+30 % au Verger tant qu'il fait jour.", "day"),
  "leaf-guard": production(["orchard"], 0.15, "+15 % au Verger le jour.", "day"),
  harvest: production(["orchard"], 0.25, "+25 % au Verger : rien ne se perd à la cueillette."),
  "honey-gather": production(["orchard"], 0.2, "+20 % au Verger : il rapporte du miel en plus."),
  "swift-swim": production(["spring"], 0.2, "+20 % à la Source."),
  "water-absorb": production(["spring"], 0.2, "+20 % à la Source."),
  torrent: production(["spring"], 0.1, "+10 % à la Source."),
  "rain-dish": production(["spring"], 0.15, "+15 % à la Source."),
  "flash-fire": production(["forge"], 0.25, "+25 % à la Forge : les flammes le rendent plus fort."),
  "flame-body": production(["forge"], 0.15, "+15 % à la Forge."),
  "magma-armor": production(["forge"], 0.15, "+15 % à la Forge."),
  blaze: production(["forge"], 0.1, "+10 % à la Forge."),
  static: production(["generator"], 0.2, "+20 % au Générateur."),
  "lightning-rod": production(["generator"], 0.25, "+25 % au Générateur : il attire la foudre."),
  "volt-absorb": production(["generator"], 0.2, "+20 % au Générateur."),
  "motor-drive": production(["generator"], 0.25, "+25 % au Générateur."),
  "huge-power": production(["quarry"], 0.25, "+25 % à la Carrière."),
  "pure-power": production(["quarry"], 0.25, "+25 % à la Carrière."),
  "rock-head": production(["quarry"], 0.15, "+15 % à la Carrière."),
  "sand-force": production(["quarry"], 0.15, "+15 % à la Carrière."),
  "compound-eyes": production(["spinnery"], 0.15, "+15 % à la Filature : un travail plus précis."),
  "shield-dust": production(["spinnery"], 0.1, "+10 % à la Filature."),
  "keen-eye": production(["spinnery"], 0.1, "+10 % à la Filature."),
  synchronize: production(["lab"], 0.15, "+15 % au Laboratoire."),
  "inner-focus": production(["lab"], 0.15, "+15 % au Laboratoire."),
  insomnia: production(["lab"], 0.2, "+20 % au Laboratoire, la nuit.", "night"),
  pickup: production("all", 0.1, "+10 % partout : il ramasse ce qui traîne."),
  sturdy: {
    effect: { kind: "stamina", work: 1.3 },
    description: "Travaille 30 % plus longtemps avant de s'arrêter.",
  },
  "vital-spirit": {
    effect: { kind: "stamina", work: 1.5 },
    description: "Travaille 50 % plus longtemps avant de s'arrêter.",
  },
  "early-bird": {
    effect: { kind: "stamina", rest: 0.5 },
    description: "Se repose deux fois plus vite.",
  },
  truant: production("all", -0.5, "Ne travaille qu'un tour sur deux : −50 % partout."),
  "slow-start": production("all", -0.3, "Met du temps à démarrer : −30 % partout."),
};

/** Multiplicateur d'efficacité dû au talent, selon la part de jour sur la période. */
export function abilityFactor(
  ability: string | null,
  building: BuildingId,
  dayShare: number,
): number {
  const effect = ability ? FOYER_ABILITIES[ability]?.effect : undefined;
  if (!effect || effect.kind !== "production") return 1;
  if (effect.buildings !== "all" && !effect.buildings.includes(building)) return 1;
  const share = effect.when === "day" ? dayShare : effect.when === "night" ? 1 - dayShare : 1;
  return 1 + effect.bonus * share;
}

/** Multiplicateurs d'endurance (durée de travail, durée de pause) dus au talent. */
export function staminaFactors(ability: string | null): { work: number; rest: number } {
  const effect = ability ? FOYER_ABILITIES[ability]?.effect : undefined;
  if (!effect || effect.kind !== "stamina") return { work: 1, rest: 1 };
  return { work: effect.work ?? 1, rest: effect.rest ?? 1 };
}

/** Le jour dure de 7 h à 19 h, heure locale. */
export const DAY_START = 7;
export const DAY_END = 19;
export const isDay = (time: number) => {
  const hour = new Date(time).getHours();
  return hour >= DAY_START && hour < DAY_END;
};

/** Part du temps passée de jour entre deux instants, mesurée par pas de 10 minutes. */
export function dayShare(from: number, to: number): number {
  if (to - from <= 60_000) return isDay(from) ? 1 : 0;
  const step = 10 * 60_000;
  let day = 0;
  let total = 0;
  for (let time = from; time < to; time += step) {
    const span = Math.min(step, to - time);
    if (isDay(time + span / 2)) day += span;
    total += span;
  }
  return total ? day / total : 0;
}

/** Chance qu'un Pokémon capturé soit chromatique : bien plus généreuse que les jeux. */
export const SHINY_CHANCE = 1 / 256;
