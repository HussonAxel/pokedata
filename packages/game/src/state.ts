import { BUILDING_IDS, RESOURCE_IDS, type BuildingId, type Cost, type ResourceId } from "./data";
import { newDomain, type DomainState } from "./domain";
import { BASE_LEVEL, xpForLevel } from "./levels";
import { NATURES } from "./traits";
import type { PokemonType } from "./types";

/** Petit générateur à graine, pour les tirages faits avant que la partie existe. */
function seededDraw(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SAVE_VERSION = 8;

/** Un individu de la boîte. Plusieurs individus peuvent partager une espèce. */
export interface Mon {
  uid: number;
  speciesId: number;
  /** Bâtiment placé où il travaille (identifiant d'instance, voir domain.ts). */
  job: string | null;
  level: number;
  /** Expérience totale ; le niveau suit la courbe n³. */
  xp: number;
  /** Endurance, de 0 à 1. */
  stamina: number;
  /** En pause : il ne travaille pas avant d'avoir retrouvé toute son endurance. */
  resting: boolean;
  /** Identifiant de nature (traits.ts). */
  nature: string;
  /** Emplacement du talent chez l'espèce : 0, 1 ou 2 (caché). */
  abilitySlot: number;
  shiny: boolean;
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
  team: { uid: number; hp: number; job: string | null }[];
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

/** Un œuf de la Pension, avec ce que le bébé héritera. */
export interface Egg {
  id: number;
  speciesId: number;
  nature: string;
  abilitySlot: number;
  shiny: boolean;
  /** Secondes avant l'éclosion. */
  hatch: number;
}

export interface DaycareState {
  /** Jusqu'à deux Pokémon en pension, par uid. */
  parents: number[];
  /** Secondes accumulées vers le prochain œuf. */
  progress: number;
  eggs: Egg[];
  nextEggId: number;
}

export const newDaycare = (): DaycareState => ({
  parents: [],
  progress: 0,
  eggs: [],
  nextEggId: 1,
});

export interface GameState {
  version: typeof SAVE_VERSION;
  resources: Record<ResourceId, number>;
  mons: Mon[];
  /** Niveau de chaque bâtiment. */
  /** Niveau de chaque bâtiment de production placé, par identifiant d'instance. */
  buildings: Record<string, number>;
  /** Parcelles possédées et bâtiments placés. */
  domain: DomainState;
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
  daycare: DaycareState;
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

export const newMon = (
  uid: number,
  speciesId: number,
  level = BASE_LEVEL,
  traits: Partial<Pick<Mon, "nature" | "abilitySlot" | "shiny">> = {},
): Mon => ({
  uid,
  speciesId,
  job: null,
  level,
  xp: xpForLevel(level),
  stamina: 1,
  resting: false,
  nature: traits.nature ?? "hardy",
  abilitySlot: traits.abilitySlot ?? 0,
  shiny: traits.shiny ?? false,
});

export function newGame(now: number, seed: number): GameState {
  const resources = Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0])) as Record<
    ResourceId,
    number
  >;
  Object.assign(resources, { berries: 20, water: 10, ore: 12, fibers: 6, pokeball: 3, candy: 1 });

  // Natures et talents de départ tirés de la graine : chaque partie a son équipe.
  const draw = seededDraw(seed);
  const mons = STARTERS.map(([speciesId, job], index) => ({
    ...newMon(index + 1, speciesId, BASE_LEVEL, {
      nature: NATURES[Math.floor(draw() * NATURES.length)]!.id,
      abilitySlot: draw() < 0.5 ? 0 : 1,
    }),
    job,
  }));
  return {
    version: SAVE_VERSION,
    resources,
    mons,
    buildings: Object.fromEntries(BUILDING_IDS.map((id) => [id, 1])),
    domain: newDomain(),
    caught: [...new Set(mons.map((mon) => mon.speciesId))],
    seen: [...new Set(mons.map((mon) => mon.speciesId))],
    regions: [1],
    run: null,
    clears: {},
    rituals: [],
    missions: newMissions(),
    daycare: newDaycare(),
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
 * v5 → v6 : natures, talents et chromatiques ; tirés de l'uid pour les Pokémon existants.
 * v6 → v7 : arrivée de la Pension.
 * v7 → v8 : domaine libre ; les bâtiments reprennent leur place de la carte d'origine.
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
  if (save.version === 5) {
    save = {
      ...save,
      version: 6,
      mons: (save.mons as Record<string, unknown>[]).map((mon) => {
        const uid = Number(mon.uid);
        return {
          ...mon,
          nature: NATURES[(uid * 7 + Number(mon.speciesId)) % NATURES.length]!.id,
          abilitySlot: uid % 2,
          shiny: false,
        };
      }),
    };
  }
  if (save.version === 6) save = { ...save, version: 7, daycare: newDaycare() };
  if (save.version === 7) save = { ...save, version: 8, domain: newDomain() };
  return save;
}

export const workersOf = (state: GameState, building: string) =>
  state.mons.filter((mon) => mon.job === building);

/** Un Pokémon parti en expédition ou laissé à la Pension ne peut pas travailler. */
export const isAway = (state: GameState, uid: number) =>
  !!state.run?.team.some((member) => member.uid === uid) || state.daycare.parents.includes(uid);

export function register(state: GameState, speciesId: number, caught: boolean) {
  if (!state.seen.includes(speciesId)) state.seen.push(speciesId);
  if (caught && !state.caught.includes(speciesId)) state.caught.push(speciesId);
}
