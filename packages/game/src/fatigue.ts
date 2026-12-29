import type { Mon } from "./state";
import { abilityOf, staminaFactors } from "./traits";
import type { Species } from "./types";

/*
 * Fatigue : un Pokémon au travail use son endurance, puis se repose seul jusqu'à être
 * remis sur pied, et reprend. Les PV et la Défense font l'endurance : un Pokémon
 * robuste travaille plus longtemps entre deux pauses.
 */

/** Durée d'une pause complète, de 0 à pleine forme. */
export const REST_SECONDS = 10 * 60;
/** Durée de travail d'un Pokémon d'endurance moyenne (70), en pleine forme. */
export const BASE_WORK_SECONDS = 30 * 60;

export const endurance = (species: Species) => (species.stats.hp + species.stats.defense) / 2;

type Worker = Pick<Mon, "abilitySlot">;

/** Temps de travail entre deux pauses, de 0 à pleine forme ; certains talents l'allongent. */
export const workSeconds = (species: Species, mon?: Worker) =>
  ((BASE_WORK_SECONDS * Math.max(20, endurance(species))) / 70) *
  (mon ? staminaFactors(abilityOf(mon, species)).work : 1);

/** Durée d'une pause complète ; Matinal la raccourcit. */
export const restSeconds = (species: Species, mon?: Worker) =>
  REST_SECONDS * (mon ? staminaFactors(abilityOf(mon, species)).rest : 1);

/** Part du temps passée à travailler sur un cycle complet. */
export function uptime(species: Species, mon?: Worker): number {
  const work = workSeconds(species, mon);
  return work / (work + restSeconds(species, mon));
}

/** Ce qui change la fatigue au foyer : le rythme de travail et la qualité du lit. */
export interface Conditions {
  /** Vitesse d'usure de l'endurance (1 au rythme normal). */
  drain: number;
  /** Durée des pauses, par rapport à la normale. */
  rest: number;
}

/**
 * Avance l'endurance d'un Pokémon de `seconds` secondes, en place, et renvoie le temps
 * réellement passé à travailler. Sans poste, il récupère.
 */
export function advanceStamina(
  mon: Mon,
  species: Species,
  seconds: number,
  working: boolean,
  conditions: Conditions = { drain: 1, rest: 1 },
): number {
  const rest = restSeconds(species, mon) * conditions.rest;
  if (!working) {
    mon.stamina = Math.min(1, mon.stamina + seconds / rest);
    if (mon.stamina >= 1) mon.resting = false;
    return 0;
  }
  const work = workSeconds(species, mon) / conditions.drain;
  let left = seconds;
  let worked = 0;
  // Au plus quelques dizaines de cycles, même sur les 8 h de rattrapage hors ligne.
  while (left > 1e-9) {
    if (mon.resting) {
      const need = (1 - mon.stamina) * rest;
      if (left < need) {
        mon.stamina += left / rest;
        left = 0;
      } else {
        left -= need;
        mon.stamina = 1;
        mon.resting = false;
      }
    } else {
      const available = mon.stamina * work;
      if (left < available) {
        mon.stamina -= left / work;
        worked += left;
        left = 0;
      } else {
        worked += available;
        left -= available;
        mon.stamina = 0;
        mon.resting = true;
      }
    }
  }
  return worked;
}
