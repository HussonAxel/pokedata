import { canPay, fail, pay, type ActionResult } from "./actions";
import type { Cost } from "./data";
import { baseStatTotal } from "./levels";
import { legendLevel } from "./run";
import type { GameState } from "./state";
import { TYPE_NAMES, type Dex, type Species } from "./types";

/*
 * Rituels des légendaires (V3). Aucun légendaire n'apparaît au hasard : chacun
 * demande un seuil de Pokédex dans sa région, des Pokémon de son type et un Pokémon
 * assez entraîné, puis une offrande. Le rituel accompli, il remplace le gardien de sa
 * région à la prochaine expédition. Les formes évoluées (Solgaleo…) s'obtiennent en
 * faisant évoluer la forme de base, comme les autres Pokémon.
 */

/** Pokémon du type du légendaire à rassembler au foyer. */
export const TYPE_FOLLOWERS = 3;

export interface RitualRequirement {
  label: string;
  current: number;
  target: number;
  met: boolean;
}

export type RitualStatus = "locked" | "ready" | "summoned" | "caught";

export interface Ritual {
  species: Species;
  /** Fabuleux : il faut toute la région, légendaires exceptés. */
  mythical: boolean;
  /** Niveau du légendaire quand il apparaît en gardien. */
  level: number;
  cost: Cost;
  requirements: RitualRequirement[];
  status: RitualStatus;
}

const ritualCache = new WeakMap<Dex, Map<number, Species[]>>();

/** Formes de base légendaires d'une région, de la plus faible à la plus forte. */
export function regionLegends(dex: Dex, region: number): Species[] {
  let byRegion = ritualCache.get(dex);
  if (!byRegion) {
    byRegion = new Map();
    for (const species of dex.values()) {
      if (!species.legendary || species.evolvesFrom !== null) continue;
      const list = byRegion.get(species.generation) ?? [];
      list.push(species);
      byRegion.set(species.generation, list);
    }
    for (const list of byRegion.values()) {
      list.sort((a, b) => baseStatTotal(a) - baseStatTotal(b) || a.id - b.id);
    }
    ritualCache.set(dex, byRegion);
  }
  return byRegion.get(region) ?? [];
}

export function ritualFor(state: GameState, dex: Dex, species: Species): Ritual {
  const region = species.generation;
  const legends = regionLegends(dex, region);
  const rank = Math.max(
    0,
    legends.findIndex((entry) => entry.id === species.id),
  );
  const mythical = !!species.mythical;
  const level = legendLevel(region);

  const regional = [...dex.values()].filter(
    (entry) => entry.generation === region && !entry.legendary,
  );
  const caught = new Set(state.caught);
  const regionalCaught = regional.filter((entry) => caught.has(entry.id)).length;
  const share = mythical ? 1 : 0.3 + (0.6 * rank) / Math.max(1, legends.length - 1);
  const dexTarget = Math.ceil(regional.length * share);

  const [primary] = species.types;
  const followers = state.mons.filter((mon) =>
    primary ? dex.get(mon.speciesId)?.types.includes(primary) : false,
  ).length;
  const strongest = state.mons.reduce((best, mon) => Math.max(best, mon.level), 0);
  const levelTarget = Math.max(10, level - 5);

  const requirements: RitualRequirement[] = [
    {
      label: `Pokémon de la région capturés`,
      current: regionalCaught,
      target: dexTarget,
      met: regionalCaught >= dexTarget,
    },
    {
      label: `Pokémon de type ${primary ? TYPE_NAMES[primary] : "?"} au foyer`,
      current: followers,
      target: TYPE_FOLLOWERS,
      met: followers >= TYPE_FOLLOWERS,
    },
    {
      label: `Un Pokémon au niveau ${levelTarget}`,
      current: strongest,
      target: levelTarget,
      met: strongest >= levelTarget,
    },
  ];
  const cost: Cost = {
    knowledge: 20 + region * 10 + rank * 10,
    energy: 10 + region * 5,
    candy: mythical ? 3 : 2,
  };
  const status: RitualStatus = caught.has(species.id)
    ? "caught"
    : state.rituals.includes(species.id)
      ? "summoned"
      : requirements.every((requirement) => requirement.met)
        ? "ready"
        : "locked";
  return { species, mythical, level, cost, requirements, status };
}

/** Accomplit le rituel : l'offrande est consommée, le légendaire attend dans sa région. */
export function performRitual(state: GameState, dex: Dex, speciesId: number): ActionResult {
  const species = dex.get(speciesId);
  if (!species?.legendary || species.evolvesFrom !== null) {
    return fail("Ce Pokémon ne s'invoque pas par un rituel.");
  }
  const ritual = ritualFor(state, dex, species);
  if (ritual.status === "caught") return fail(`${species.name} est déjà au foyer.`);
  if (ritual.status === "summoned") return fail(`${species.name} attend déjà dans sa région.`);
  if (ritual.status !== "ready")
    return fail("Toutes les conditions du rituel ne sont pas remplies.");
  if (!canPay(state, ritual.cost)) return fail("Il manque des ressources pour l'offrande.");
  const next = structuredClone(state);
  pay(next, ritual.cost);
  next.rituals.push(speciesId);
  if (!next.seen.includes(speciesId)) next.seen.push(speciesId);
  return { ok: true, state: next };
}

/** Légendaire invoqué qui attend dans cette région, le plus ancien d'abord. */
export function summonedIn(state: GameState, dex: Dex, region: number): Species | undefined {
  const id = state.rituals.find((entry) => dex.get(entry)?.generation === region);
  return id ? dex.get(id) : undefined;
}
