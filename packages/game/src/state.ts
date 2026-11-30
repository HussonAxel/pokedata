import { BUILDING_IDS, RESOURCE_IDS, type BuildingId, type Cost, type ResourceId } from "./data";
import { BASE_LEVEL, xpForLevel } from "./levels";
import type { PokemonType } from "./types";

export const SAVE_VERSION = 5;

/** Un individu de la boîte. Plusieurs individus peuvent partager une espèce. */
export interface Mon {
  uid: number;
  speciesId: number;
  job: BuildingId | null;
  level: number;
  /** Expérience totale ; le niveau suit la courbe n³. */
  xp: number;
  /** Endurance, de 0 à 1. */
  stamina: number;
  /** En pause : il ne travaille pas avant d'avoir retrouvé toute son endurance. */
  resting: boolean;
}

export type Ball = "pokeball" | "superball";

export type NodeKind = "wild" | "elite" | "gather" | "camp" | "treasure" | "event" | "boss";

/** Une salle de la carte d'expédition. */
export interface RunNode {
  id: number;
  layer: number;
  kind: NodeKind;
  /** Salles de l'étage suivant accessibles depuis celle-ci. */
  next: number[];
}

/** Un duel de la résolution automatique : un allié contre l'adversaire de la salle. */
export interface DuelLog {
  uid: number;
  speciesId: number;
  won: boolean;
  /** Multiplicateur de type de l'allié contre l'adversaire, et l'inverse. */
  multiplier: number;
  enemyMultiplier: number;
  /** PV restants en fraction après le duel. */
  allyHp: number;
  enemyHp: number;
}

export interface RunEvent {
  nodeId: number;
  kind: NodeKind;
  title: string;
  details: string[];
  enemy?: { speciesId: number; level: number };
  duels?: DuelLog[];
  won?: boolean;
  captured?: boolean;
  /** Pokémon de l'équipe qui ont gagné un niveau. */
  levelUps?: { uid: number; level: number }[];
}

export type RunStatus = "active" | "won" | "lost";

export type BattleSide = "p1" | "p2";

/** Un adversaire qui attend : résolution automatique ou combat au tour par tour. */
export interface Encounter {
  nodeId: number;
  speciesId: number;
  level: number;
  /**
   * Combat au tour par tour en cours : la graine du simulateur et tous les choix
   * des deux camps suffisent à le rejouer à l'identique.
   */
  battle: { seed: [number, number, number, number]; choices: [BattleSide, string][] } | null;
}

export interface Run {
  region: number;
  nodes: RunNode[];
  /** Salle actuelle ; `null` au départ, avant le premier étage. */
  position: number | null;
  visited: number[];
  /**
   * Équipe dans l'ordre choisi, avec les PV restants en fraction (0 = K.O.) et le poste
   * quitté au départ, repris au retour s'il est encore libre.
   */
  team: { uid: number; hp: number; job: BuildingId | null }[];
  /** Ressources gagnées pendant la run, versées au retour. */
  loot: Cost;
  /** Pokémon capturés pendant la run ; ils rejoignent la boîte aussitôt. */
  captured: number[];
  status: RunStatus;
  /** Événement qui attend la décision du joueur ; on ne peut pas avancer avant. */
  pending: { nodeId: number; eventId: string } | null;
  encounter: Encounter | null;
  log: RunEvent[];
}

export type MissionKind = "deliver" | "explore" | "capture" | "guardian";

export interface Mission {
  id: number;
  kind: MissionKind;
  /** Pokémon qui dépose la demande. */
  clientId: number;
  region: number;
  /** Livraison : ressources demandées. */
  cost?: Cost;
  /** Secours : étage à atteindre (0 = premier étage). */
  layer?: number;
  /** Capture : type recherché. */
  type?: PokemonType;
  reward: Cost;
  points: number;
  /** Mission spéciale : l'objet clé qu'elle rapporte. */
  keyItem?: string;
}

export interface MissionsState {
  points: number;
  board: Mission[];
  /** Objets clés déjà obtenus par une mission spéciale. */
  keyItems: string[];
  /** Missions accomplies, les plus récentes d'abord. */
  log: string[];
  nextId: number;
}

export const newMissions = (): MissionsState => ({
  points: 0,
  board: [],
  keyItems: [],
  log: [],
  nextId: 1,
});

export interface GameState {
  version: typeof SAVE_VERSION;
  resources: Record<ResourceId, number>;
  mons: Mon[];
  /** Niveau de chaque bâtiment. */
  buildings: Record<BuildingId, number>;
  /** Espèces capturées au moins une fois (Pokédex). */
  caught: number[];
  /** Espèces rencontrées, capturées ou non. */
  seen: number[];
  /** Régions d'expédition ouvertes, par numéro de génération. */
  regions: number[];
  run: Run | null;
  /** Nombre de boss vaincus par région. */
  clears: Record<string, number>;
  /** Légendaires invoqués par un rituel, qui attendent dans leur région. */
  rituals: number[];
  /** Tableau des missions, rang d'équipe et objets clés. */
  missions: MissionsState;
  nextUid: number;
  /** Dernier instant simulé, en millisecondes epoch. */
  lastTick: number;
  /** État du générateur pseudo-aléatoire : les tirages sont rejouables. */
  seed: number;
}

/** L'équipe de départ : de quoi faire tourner chaque bâtiment, plus deux Pokémon libres. */
export const STARTERS: readonly [number, BuildingId | null][] = [
  [69, "orchard"], // Chétiflor
  [1, "orchard"], // Bulbizarre
  [7, "spring"], // Carapuce
  [74, "quarry"], // Racaillou
  [4, "forge"], // Salamèche
  [25, "generator"], // Pikachu
  [16, "spinnery"], // Roucool
  [63, "lab"], // Abra
  [43, null], // Mystherbe
  [129, null], // Magicarpe
];

export const newMon = (uid: number, speciesId: number, level = BASE_LEVEL): Mon => ({
  uid,
  speciesId,
  job: null,
  level,
  xp: xpForLevel(level),
  stamina: 1,
  resting: false,
});

export function newGame(now: number, seed: number): GameState {
  const resources = Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0])) as Record<
    ResourceId,
    number
  >;
  Object.assign(resources, { berries: 20, water: 10, ore: 12, fibers: 6, pokeball: 3, candy: 1 });

  const mons = STARTERS.map(([speciesId, job], index) => ({
    ...newMon(index + 1, speciesId),
    job,
  }));
  return {
    version: SAVE_VERSION,
    resources,
    mons,
    buildings: Object.fromEntries(BUILDING_IDS.map((id) => [id, 1])) as Record<BuildingId, number>,
    caught: [...new Set(mons.map((mon) => mon.speciesId))],
    seen: [...new Set(mons.map((mon) => mon.speciesId))],
    regions: [1],
    run: null,
    clears: {},
    rituals: [],
    missions: newMissions(),
    nextUid: mons.length + 1,
    lastTick: now,
    seed: seed >>> 0,
  };
}

/**
 * Remet une ancienne sauvegarde au format courant, version après version.
 * v1 → v2 : plus d'expéditions minutées (la ball engagée est rendue), arrivée des niveaux.
 * v2 → v3 : arrivée de la fatigue, tout le monde repart en pleine forme.
 * v3 → v4 : arrivée des rituels des légendaires.
 * v4 → v5 : arrivée du tableau des missions et des objets clés.
 */
export function migrateSave(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  let save = raw as Record<string, unknown>;
  if (save.version === 1) {
    const expedition = save.expedition as { ball?: Ball } | null | undefined;
    const resources = { ...(save.resources as Record<string, number>) };
    if (expedition?.ball) resources[expedition.ball] = (resources[expedition.ball] ?? 0) + 1;
    const { expedition: _dropped, ...rest } = save;
    save = {
      ...rest,
      version: 2,
      resources,
      mons: (save.mons as Record<string, unknown>[]).map((mon) => ({
        ...mon,
        level: BASE_LEVEL,
        xp: xpForLevel(BASE_LEVEL),
      })),
      run: null,
      clears: {},
    };
  }
  if (save.version === 2) {
    save = {
      ...save,
      version: 3,
      mons: (save.mons as Record<string, unknown>[]).map((mon) => ({
        ...mon,
        stamina: 1,
        resting: false,
      })),
    };
  }
  if (save.version === 3) save = { ...save, version: 4, rituals: [] };
  if (save.version === 4) save = { ...save, version: 5, missions: newMissions() };
  return save;
}

export const workersOf = (state: GameState, building: BuildingId) =>
  state.mons.filter((mon) => mon.job === building);

/** Un Pokémon parti en expédition ne peut pas travailler. */
export const isAway = (state: GameState, uid: number) =>
  !!state.run?.team.some((member) => member.uid === uid);

export function register(state: GameState, speciesId: number, caught: boolean) {
  if (!state.seen.includes(speciesId)) state.seen.push(speciesId);
  if (caught && !state.caught.includes(speciesId)) state.caught.push(speciesId);
}
