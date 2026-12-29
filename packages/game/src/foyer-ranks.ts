import { fail, type ActionResult } from "./actions";
import { averageMood, residentsOf, HAPPY } from "./comfort";
import type { Cost, ResourceId } from "./data";
import { copiesOf, levelOf, type BuildingKind } from "./domain";
import { servedBuildings } from "./paths";
import type { GameState } from "./state";
import { STRUCTURES, isStructure, type StructureCategory } from "./structures";

/*
 * Les paliers du foyer, du campement à la cité. Chaque palier donne des objectifs de
 * colonie ; les atteindre tous ouvre le suivant, avec de nouvelles constructions, plus de
 * réserve et une récompense.
 */

export interface RankGoal {
  id: string;
  label: string;
  target: number;
  value: (state: GameState) => number;
}

export interface FoyerRank {
  rank: number;
  name: string;
  /** Ce que le palier apporte, une phrase par nouveauté. */
  unlocks: readonly string[];
  /** Objectifs pour passer au palier suivant ; vide au dernier. */
  goals: readonly RankGoal[];
  /** Récompense versée quand on passe au palier suivant. */
  reward: Cost;
}

const goal = (
  id: string,
  label: string,
  target: number,
  value: (state: GameState) => number,
): RankGoal => ({ id, label, target, value });

const built = (state: GameState, category: StructureCategory) =>
  state.domain.placed.filter(
    (entry) => isStructure(entry.kind) && STRUCTURES[entry.kind].category === category,
  );

const residents = (target: number) =>
  goal("residents", `${target} habitants`, target, (state) => residentsOf(state).length);
const mood = (target: number) => goal("mood", `Humeur moyenne de ${target}`, target, averageMood);
const species = (target: number) =>
  goal("species", `${target} espèces capturées`, target, (state) => state.caught.length);
const homes = (target: number) =>
  goal(
    "homes",
    target > 1 ? `${target} abris` : "1 abri",
    target,
    (state) => built(state, "home").length,
  );
const kind = (id: BuildingKind, label: string, target = 1) =>
  goal(id, label, target, (state) => copiesOf(state, id));
const served = (target: number) =>
  goal(
    "served",
    `${target} bâtiments desservis par un chemin`,
    target,
    (state) => [...servedBuildings(state)].filter((id) => state.buildings[id]).length,
  );
const leisure = (target: number) =>
  goal(
    "leisure",
    target > 1 ? `${target} sortes de loisirs` : "1 loisir",
    target,
    (state) => new Set(built(state, "leisure").map((entry) => entry.kind)).size,
  );
const decor = (target: number) =>
  goal(
    "decor",
    target > 1 ? `${target} sortes de décor` : "1 décor",
    target,
    (state) => new Set(built(state, "decor").map((entry) => entry.kind)).size,
  );
const guardians = (target: number) =>
  goal(
    "guardians",
    target > 1 ? `Gardiens de ${target} régions battus` : "1 gardien de région battu",
    target,
    (state) => Object.values(state.clears).filter((count) => count > 0).length,
  );
const happy = (target: number) =>
  goal(
    "happy",
    `${target} habitants heureux`,
    target,
    (state) => residentsOf(state).filter((mon) => mon.mood >= HAPPY).length,
  );
const homeLevels = (count: number, level: number) =>
  goal(
    "home-levels",
    `${count} abris de niveau ${level}`,
    count,
    (state) => built(state, "home").filter((entry) => levelOf(state, entry.id) >= level).length,
  );

export const FOYER_RANKS: readonly FoyerRank[] = [
  {
    rank: 1,
    name: "Campement",
    unlocks: [
      "Abris, feu de camp et chemins",
      "Potager et fraisiers",
      "Parterres et haies fleuries",
    ],
    goals: [homes(2), kind("campfire", "1 feu de camp"), decor(1), mood(45)],
    reward: { ore: 60, fibers: 40, candy: 2 },
  },
  {
    rank: 2,
    name: "Hameau",
    unlocks: [
      "Cuisine et Entrepôt",
      "Citerne et courges",
      "Lampadaire, banc, nichoir et moulinets",
      "Abris de niveau 2",
    ],
    goals: [residents(14), served(3), kind("storehouse", "1 entrepôt"), mood(52)],
    reward: { ingots: 10, knowledge: 15, superball: 2 },
  },
  {
    rank: 3,
    name: "Village",
    unlocks: ["Aire de jeux et Bains", "Arbres et lin bleu", "Abris de niveau 3"],
    goals: [residents(18), kind("kitchen", "1 Cuisine"), species(20), mood(58)],
    reward: { ingots: 15, energy: 40, candy: 3 },
  },
  {
    rank: 4,
    name: "Bourg",
    unlocks: ["Statue et Fontaine", "Fleurs étoiles", "Abris de niveau 4"],
    goals: [residents(24), leisure(3), guardians(1), mood(62)],
    reward: { ingots: 25, knowledge: 40, superball: 4 },
  },
  {
    rank: 5,
    name: "Bourgade prospère",
    unlocks: ["Un abri de plus de chaque sorte", "Entrepôts de niveau 5"],
    goals: [residents(30), decor(6), homeLevels(4, 2), happy(15)],
    reward: { ingots: 35, energy: 80, candy: 5 },
  },
  {
    rank: 6,
    name: "Ville",
    unlocks: ["Un abri de plus de chaque sorte", "Un loisir de plus de chaque sorte"],
    goals: [residents(40), species(80), guardians(3), mood(70)],
    reward: { ingots: 50, knowledge: 100, superball: 8 },
  },
  {
    rank: 7,
    name: "Grande ville",
    unlocks: ["Un abri de plus de chaque sorte", "Un loisir de plus de chaque sorte"],
    goals: [residents(50), homeLevels(8, 3), happy(40), mood(78)],
    reward: { ingots: 80, energy: 150, candy: 10 },
  },
  {
    rank: 8,
    name: "Cité radieuse",
    unlocks: ["Le plus beau foyer de la région"],
    goals: [],
    reward: {},
  },
];

export const rankOf = (state: GameState): FoyerRank =>
  FOYER_RANKS[Math.min(FOYER_RANKS.length, state.rank) - 1]!;

export const goalReached = (state: GameState, entry: RankGoal) =>
  entry.value(state) >= entry.target;

/** Tous les objectifs du palier en cours sont-ils atteints ? */
export const canRankUp = (state: GameState) => {
  const { goals } = rankOf(state);
  return goals.length > 0 && goals.every((entry) => goalReached(state, entry));
};

/** Passe au palier suivant et verse la récompense. */
export function claimRank(state: GameState): ActionResult {
  if (!canRankUp(state)) return fail("Il reste des objectifs à atteindre pour ce palier.");
  const next = structuredClone(state);
  for (const [resource, quantity] of Object.entries(rankOf(state).reward)) {
    next.resources[resource as ResourceId] += quantity;
  }
  next.rank += 1;
  return { ok: true, state: next };
}
