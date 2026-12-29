import { HAPPY, HAPPY_XP, freeBeds } from "./comfort";
import { canPay, fail, isFull, pay, type ActionResult } from "./actions";
import { fight, xpReward, type Fighter } from "./combat";
import { RESOURCES, NEW_SPECIES_WEIGHT, type Cost, type ResourceId } from "./data";
import { placedById } from "./domain";
import { evolutionsOf } from "./evolution";
import { levelForXp } from "./levels";
import { eventEncounterWeight, rumorWeight, weeklyEvent } from "./events";
import { onCapture, onExplore, onGuardian } from "./missions";
import { NATURES, SHINY_CHANCE } from "./traits";
import { nextRandom, weightedPick } from "./random";
import {
  newMon,
  register,
  type Ball,
  type BattleSide,
  type GameState,
  type NodeKind,
  type Run,
  type RunEvent,
  type RunNode,
} from "./state";
import type { Dex, Species } from "./types";

/*
 * Expéditions en roguelite : une carte de salles à embranchements, générée à partir
 * de la graine de la partie. Chaque salle se résout dès qu'on y entre.
 */

export const RUN_LAYERS = 7;
export const TEAM_MAX = 3;
/** Provisions emportées au départ. */
export const RUN_COST: Cost = { berries: 10, water: 5 };
/** Part du butin gardée quand l'équipe est vaincue ou rentre hors d'un campement. */
export const RETREAT_SHARE = 0.5;

export const NODE_LABELS: Record<NodeKind, string> = {
  wild: "Combat sauvage",
  elite: "Élite",
  gather: "Gisement",
  camp: "Campement",
  treasure: "Trésor",
  event: "Événement",
  boss: "Gardien",
};

/** Niveau des adversaires : il monte avec la région et l'étage. */
export function enemyLevel(region: number, layer: number, kind: NodeKind): number {
  const bonus = kind === "boss" ? 3 : kind === "elite" ? 2 : 0;
  return 3 + (region - 1) * 8 + layer + bonus;
}

/** Niveau d'un légendaire invoqué, quand il prend la place du gardien. */
export const legendLevel = (region: number) => enemyLevel(region, RUN_LAYERS - 1, "boss") + 5;

/** Espèces qu'on peut croiser à l'état sauvage dans une région (formes de base). */
export function wildPool(dex: Dex, region: number, legendary = false): Species[] {
  return [...dex.values()].filter(
    (species) =>
      species.generation === region &&
      species.evolvesFrom === null &&
      species.legendary === legendary,
  );
}

/** Les élites sont des Pokémon déjà évolués de la région. */
const elitePool = (dex: Dex, region: number) =>
  [...dex.values()].filter(
    (species) =>
      species.generation === region && species.evolvesFrom !== null && !species.legendary,
  );

/** Les gardiens sont des formes finales : plus d'évolution possible. */
const bossPool = (dex: Dex, region: number) =>
  elitePool(dex, region).filter((species) => evolutionsOf(dex, species.id).length === 0);

/** Chance de capture d'un Pokémon affaibli : 25 % de base, plus le taux officiel. */
export function captureChance(species: Species, ball: Ball): number {
  return Math.min(0.95, 0.25 + (species.captureRate / 255) * (ball === "superball" ? 2 : 1) * 0.7);
}

function pickKind(state: GameState, layer: number): NodeKind {
  const kinds: NodeKind[] = ["wild", "gather", "treasure", "elite", "camp", "event"];
  const weights = [40, 16, 9, layer >= 2 ? 13 : 0, layer >= 1 ? 9 : 0, layer >= 1 ? 13 : 0];
  return weightedPick(state, kinds, weights);
}

/** Carte d'une run : 2 à 4 salles par étage, un campement garanti avant le gardien. */
export function generateMap(state: GameState): RunNode[] {
  const layers: RunNode[][] = [];
  let id = 0;
  for (let layer = 0; layer < RUN_LAYERS; layer++) {
    const last = layer === RUN_LAYERS - 1;
    const count = last ? 1 : 2 + Math.floor(nextRandom(state) * 3);
    const row: RunNode[] = [];
    for (let index = 0; index < count; index++) {
      row.push({ id: id++, layer, kind: last ? "boss" : pickKind(state, layer), next: [] });
    }
    if (layer === RUN_LAYERS - 2 && !row.some((node) => node.kind === "camp")) {
      row[Math.floor(nextRandom(state) * row.length)]!.kind = "camp";
    }
    layers.push(row);
  }

  // Chaque salle mène à la salle « en face » à l'étage suivant, parfois à sa voisine.
  for (let layer = 0; layer < RUN_LAYERS - 1; layer++) {
    const row = layers[layer]!;
    const next = layers[layer + 1]!;
    row.forEach((node, index) => {
      const target =
        row.length === 1 ? 0 : Math.round((index * (next.length - 1)) / (row.length - 1));
      node.next.push(next[target]!.id);
      const neighbour = target + (nextRandom(state) < 0.5 ? -1 : 1);
      if (next[neighbour] && nextRandom(state) < 0.55) node.next.push(next[neighbour]!.id);
    });
    next.forEach((node, index) => {
      if (row.some((previous) => previous.next.includes(node.id))) return;
      const source =
        next.length === 1 ? 0 : Math.round((index * (row.length - 1)) / (next.length - 1));
      row[source]!.next.push(node.id);
    });
    for (const node of row) node.next.sort((a, b) => a - b);
  }
  return layers.flat();
}

export function startRun(state: GameState, region: number, teamUids: number[]): ActionResult {
  if (state.run) return fail("Une expédition est déjà en cours.");
  if (!state.regions.includes(region)) return fail("Cette région n'est pas encore ouverte.");
  const team = [...new Set(teamUids)];
  if (team.length < 1 || team.length > TEAM_MAX) {
    return fail(`Choisis de 1 à ${TEAM_MAX} Pokémon pour l'équipe.`);
  }
  if (!team.every((uid) => state.mons.some((mon) => mon.uid === uid))) {
    return fail("Un Pokémon de l'équipe n'est plus dans la boîte.");
  }
  if (team.some((uid) => state.daycare.parents.includes(uid))) {
    return fail("Un Pokémon de l'équipe est à la Pension.");
  }
  if (!canPay(state, RUN_COST)) return fail("Il manque des provisions : 10 baies et 5 eau.");

  const next = structuredClone(state);
  pay(next, RUN_COST);
  const jobs = new Map(next.mons.map((mon) => [mon.uid, mon.job]));
  for (const mon of next.mons) if (team.includes(mon.uid)) mon.job = null;
  next.run = {
    region,
    nodes: generateMap(next),
    position: null,
    visited: [],
    team: team.map((uid) => ({ uid, hp: 1, job: jobs.get(uid) ?? null })),
    loot: {},
    captured: [],
    status: "active",
    pending: null,
    encounter: null,
    log: [],
  };
  return { ok: true, state: next };
}

/** Salles où l'équipe peut entrer maintenant. */
export function reachableNodes(run: Run): RunNode[] {
  if (run.status !== "active" || run.pending || run.encounter) return [];
  if (run.position === null) return run.nodes.filter((node) => node.layer === 0);
  const current = run.nodes.find((node) => node.id === run.position);
  return run.nodes.filter((node) => current?.next.includes(node.id));
}

function addLoot(run: Run, gains: Cost) {
  for (const [resource, quantity] of Object.entries(gains)) {
    const key = resource as ResourceId;
    run.loot[key] = (run.loot[key] ?? 0) + quantity;
  }
}

const describe = (gains: Cost) =>
  Object.entries(gains)
    .map(([id, quantity]) => `+${quantity} ${RESOURCES[id as ResourceId].name.toLowerCase()}`)
    .join(", ");

const HARVEST: ResourceId[] = ["berries", "water", "ore", "fibers"];

function chooseEnemy(state: GameState, dex: Dex, run: Run, kind: NodeKind): Species | undefined {
  if (kind === "boss") {
    // Un légendaire invoqué dans cette région prend la place du gardien.
    const summoned = state.rituals
      .map((id) => dex.get(id))
      .find((species) => species?.generation === run.region);
    if (summoned) return summoned;
  }
  const pool =
    kind === "boss"
      ? bossPool(dex, run.region)
      : kind === "elite"
        ? elitePool(dex, run.region)
        : [];
  const candidates = pool.length > 0 ? pool : wildPool(dex, run.region);
  if (candidates.length === 0) return undefined;
  const caught = new Set(state.caught);
  const event = weeklyEvent(state.lastTick);
  const weights = candidates.map(
    (species) =>
      Math.max(3, species.captureRate) *
      (caught.has(species.id) ? 1 : NEW_SPECIES_WEIGHT * (event.newSpecies ?? 1)) *
      eventEncounterWeight(state, species, run.region) *
      rumorWeight(state, dex, species, run.region),
  );
  return weightedPick(state, candidates, weights);
}

/** L'expérience revient aux participants d'un combat gagné, partagée à parts égales. */
function awardXp(state: GameState, participants: number[], enemy: Fighter, event: RunEvent) {
  const share = Math.floor(
    (xpReward(enemy) * (weeklyEvent(state.lastTick).xp ?? 1)) / Math.max(1, participants.length),
  );
  event.levelUps = event.levelUps ?? [];
  for (const uid of participants) {
    const mon = state.mons.find((candidate) => candidate.uid === uid);
    if (!mon) continue;
    const before = mon.level;
    // Un Pokémon heureux apprend plus vite.
    mon.xp += mon.mood >= HAPPY ? Math.floor(share * HAPPY_XP) : share;
    mon.level = levelForXp(mon.xp);
    if (mon.level > before) event.levelUps.push({ uid, level: mon.level });
  }
  event.details.push(`+${share} XP par participant.`);
}

/**
 * Fait combattre l'équipe contre un adversaire (résolution automatique) : PV, journal
 * des duels, et expérience en cas de victoire. Renvoie la victoire.
 */
function fightEnemy(state: GameState, dex: Dex, run: Run, enemy: Fighter, event: RunEvent) {
  const fighters = run.team
    .filter((member) => member.hp > 0)
    .map((member) => {
      const mon = state.mons.find((candidate) => candidate.uid === member.uid)!;
      return {
        uid: member.uid,
        fighter: { species: dex.get(mon.speciesId)!, level: mon.level, hp: member.hp },
      };
    });
  const result = fight(state, fighters, enemy);
  event.duels = result.duels;
  event.won = result.won;
  for (const member of run.team) {
    if (result.hp.has(member.uid)) member.hp = result.hp.get(member.uid)!;
  }
  if (!result.won) {
    event.details.push(`${enemy.species.name} a mis l'équipe en déroute.`);
    return false;
  }
  awardXp(state, [...new Set(result.duels.map((entry) => entry.uid))], enemy, event);
  return true;
}

const ballName = (ball: Ball) => (ball === "superball" ? "Super Ball" : "Poké Ball");

function addCapture(
  state: GameState,
  dex: Dex,
  run: Run,
  species: Species,
  level: number,
  event: RunEvent,
  ball: Ball,
) {
  const isNew = !state.caught.includes(species.id);
  // Nature au hasard, talent caché une fois sur vingt, chromatique une fois sur 256.
  const abilities = species.abilities ?? [];
  const hidden = abilities[2] && nextRandom(state) < 0.05;
  const shiny = nextRandom(state) < SHINY_CHANCE * (weeklyEvent(state.lastTick).shiny ?? 1);
  const housed = freeBeds(state) > 0;
  state.mons.push({
    ...newMon(state.nextUid, species.id, level, {
      nature: NATURES[Math.floor(nextRandom(state) * NATURES.length)]!.id,
      abilitySlot: hidden ? 2 : abilities[1] && nextRandom(state) < 0.5 ? 1 : 0,
      shiny,
    }),
    boxed: !housed,
  });
  if (shiny)
    event.details.push(`Il brille d'un éclat inhabituel : ${species.name} est chromatique !`);
  run.captured.push(state.nextUid);
  state.nextUid += 1;
  register(state, species.id, true);
  // Capturé, le légendaire quitte la liste des invocations.
  state.rituals = state.rituals.filter((id) => id !== species.id);
  event.captured = true;
  event.details.push(
    `${species.name} est capturé avec une ${ballName(ball)}${isNew ? " : nouveau dans le Pokédex !" : "."}`,
  );
  if (!housed) event.details.push("Plus de lit libre au foyer : il attend dans le PC.");
  event.details.push(...onCapture(state, dex, run.region, species));
}

/** Une salle de combat présente son adversaire ; le joueur choisit comment l'affronter. */
function startEncounter(state: GameState, dex: Dex, run: Run, node: RunNode, event: RunEvent) {
  const species = chooseEnemy(state, dex, run, node.kind);
  if (!species) {
    event.details.push("La salle est vide.");
    return;
  }
  const level = species.legendary
    ? legendLevel(run.region)
    : enemyLevel(run.region, node.layer, node.kind);
  event.enemy = { speciesId: species.id, level };
  event.title = `${NODE_LABELS[node.kind]} : ${species.name} niv. ${level}`;
  register(state, species.id, false);
  run.encounter = { nodeId: node.id, speciesId: species.id, level, battle: null };
}

/** Fin d'un combat : butin des élites et du gardien, puis état de la run. */
function closeEncounter(state: GameState, dex: Dex, run: Run, event: RunEvent, won: boolean) {
  const node = run.nodes.find((candidate) => candidate.id === run.encounter?.nodeId);
  run.encounter = null;
  event.won = won;
  if (won && node) {
    const reward: Cost =
      node.kind === "boss"
        ? { candy: 2, knowledge: 20 + run.region * 5, energy: 10 }
        : node.kind === "elite"
          ? { candy: 1, ingots: 2 + run.region }
          : {};
    if (Object.keys(reward).length > 0) {
      addLoot(run, reward);
      event.details.push(`Butin : ${describe(reward)}.`);
    }
  }
  if (run.team.every((member) => member.hp <= 0)) run.status = "lost";
  else if (won && node?.kind === "boss") {
    run.status = "won";
    state.clears[run.region] = (state.clears[run.region] ?? 0) + 1;
    event.details.push(...onGuardian(state, dex, run.region));
  }
}

function encounterContext(state: GameState, dex: Dex) {
  const run = state.run!;
  const encounter = run.encounter!;
  const node = run.nodes.find((candidate) => candidate.id === encounter.nodeId)!;
  const event = run.log.find((entry) => entry.nodeId === encounter.nodeId)!;
  const species = dex.get(encounter.speciesId)!;
  return { run, encounter, node, event, species };
}

/** Résolution automatique (V1) : duels calculés, puis capture avec la meilleure ball. */
export function autoResolveEncounter(state: GameState, dex: Dex): ActionResult {
  if (!state.run?.encounter) return fail("Aucun adversaire n'attend.");
  if (state.run.encounter.battle) return fail("Un combat au tour par tour est déjà engagé.");
  const next = structuredClone(state);
  const { run, encounter, node, event, species } = encounterContext(next, dex);
  const enemy: Fighter = { species, level: encounter.level, hp: 1 };
  const won = fightEnemy(next, dex, run, enemy, event);
  if (won) {
    const ball: Ball | null =
      node.kind !== "wild" && next.resources.superball >= 1
        ? "superball"
        : next.resources.pokeball >= 1
          ? "pokeball"
          : next.resources.superball >= 1
            ? "superball"
            : null;
    if (ball) {
      next.resources[ball] -= 1;
      const chance = captureChance(species, ball) * (node.kind === "boss" ? 0.5 : 1);
      if (nextRandom(next) < chance)
        addCapture(next, dex, run, species, encounter.level, event, ball);
      else {
        event.captured = false;
        event.details.push(
          `${species.name} s'échappe de la ${ballName(ball)} (${Math.round(chance * 100)} %).`,
        );
      }
    } else {
      event.details.push("Plus de ball pour tenter une capture.");
    }
  }
  closeEncounter(next, dex, run, event, won);
  return { ok: true, state: next };
}

/**
 * Chance de capture en combat : plus l'adversaire est affaibli, plus elle monte.
 * Un gardien se laisse deux fois moins facilement attraper.
 */
export function battleCaptureChance(
  species: Species,
  ball: Ball,
  enemyHp: number,
  boss: boolean,
): number {
  const base = 0.15 + (species.captureRate / 255) * 0.8 * (ball === "superball" ? 2 : 1);
  return Math.min(0.95, base * (1.5 - Math.max(0, Math.min(1, enemyHp)))) * (boss ? 0.5 : 1);
}

/** Engage le combat au tour par tour : on tire la graine du simulateur. */
export function beginBattle(state: GameState): ActionResult {
  if (!state.run?.encounter) return fail("Aucun adversaire n'attend.");
  if (state.run.encounter.battle) return { ok: true, state };
  const next = structuredClone(state);
  const seed: [number, number, number, number] = [0, 0, 0, 0].map(() =>
    Math.floor(nextRandom(next) * 0x10000),
  ) as [number, number, number, number];
  next.run!.encounter!.battle = { seed, choices: [] };
  return { ok: true, state: next };
}

/** Ajoute les choix joués pendant un tour ; le combat se rejoue à partir d'eux. */
export function recordBattleChoices(
  state: GameState,
  choices: [BattleSide, string][],
): ActionResult {
  if (!state.run?.encounter?.battle) return fail("Aucun combat en cours.");
  const next = structuredClone(state);
  next.run!.encounter!.battle!.choices.push(...choices);
  return { ok: true, state: next };
}

/** Lance une ball pendant le combat. Ratée, elle est perdue mais le combat continue. */
export function throwBall(
  state: GameState,
  dex: Dex,
  ball: Ball,
  enemyHp: number,
): ActionResult<{ caught: boolean; chance: number }> {
  if (!state.run?.encounter?.battle) return fail("Aucun combat en cours.");
  if (state.resources[ball] < 1) return fail(`Plus de ${ballName(ball)}.`);
  const next = structuredClone(state);
  const { node, event, species } = encounterContext(next, dex);
  next.resources[ball] -= 1;
  const chance = battleCaptureChance(species, ball, enemyHp, node.kind === "boss");
  const caught = nextRandom(next) < chance;
  if (!caught) {
    event.details.push(
      `${species.name} s'échappe de la ${ballName(ball)} (${Math.round(chance * 100)} %).`,
    );
  }
  return { ok: true, state: next, caught, chance };
}

export interface BattleOutcome {
  result: "won" | "lost" | "fled" | "captured";
  /** PV restants de chaque membre de l'équipe, en fraction. */
  hp: Record<number, number>;
  /** Membres qui sont entrés sur le terrain. */
  participants: number[];
  turns: number;
  ball?: Ball;
}

/** Applique l'issue d'un combat au tour par tour. */
export function settleBattle(state: GameState, dex: Dex, outcome: BattleOutcome): ActionResult {
  if (!state.run?.encounter?.battle) return fail("Aucun combat en cours.");
  const next = structuredClone(state);
  const { run, encounter, node, event, species } = encounterContext(next, dex);
  if (outcome.result === "fled" && node.kind === "boss") return fail("On ne fuit pas un gardien.");
  for (const member of run.team) {
    const hp = outcome.hp[member.uid];
    if (hp !== undefined) member.hp = Math.max(0, Math.min(1, hp));
  }
  const enemy: Fighter = { species, level: encounter.level, hp: 1 };
  const turns = `${outcome.turns} tour${outcome.turns > 1 ? "s" : ""}`;
  switch (outcome.result) {
    case "won":
      event.details.push(`Combat au tour par tour : ${species.name} est K.O. en ${turns}.`);
      awardXp(next, outcome.participants, enemy, event);
      break;
    case "captured":
      event.details.push(`Combat au tour par tour : capture en ${turns}.`);
      awardXp(next, outcome.participants, enemy, event);
      addCapture(next, dex, run, species, encounter.level, event, outcome.ball ?? "pokeball");
      break;
    case "lost":
      event.details.push(`${species.name} a mis l'équipe en déroute.`);
      break;
    case "fled":
      event.details.push("L'équipe prend la fuite.");
      break;
  }
  closeEncounter(next, dex, run, event, outcome.result === "won" || outcome.result === "captured");
  return { ok: true, state: next };
}

export interface RunEventOption {
  label: string;
  /** Ce que le joueur sait avant de choisir. */
  hint: string;
}

interface RunEventDef {
  id: string;
  title: string;
  text: string;
  options: readonly (RunEventOption & {
    resolve: (state: GameState, dex: Dex, run: Run, event: RunEvent) => void;
  })[];
}

const aliveMembers = (run: Run) => run.team.filter((member) => member.hp > 0);

/** Événements à choix : un pari, une ressource contre une autre, ou rien. */
const RUN_EVENTS: readonly RunEventDef[] = [
  {
    id: "berry-bush",
    title: "Buisson de baies",
    text: "Un buisson ploie sous les baies. Quelque chose bouge au fond.",
    options: [
      {
        label: "Cueillir",
        hint: "Des baies, sans risque.",
        resolve: (state, _dex, run, event) => {
          const gains: Cost = { berries: 10 + run.region * 3 + Math.floor(nextRandom(state) * 6) };
          addLoot(run, gains);
          event.details.push(`Cueillette : ${describe(gains)}.`);
        },
      },
      {
        label: "Fouiller le fond",
        hint: "Une chance sur deux de trouver un bonbon, sinon des épines.",
        resolve: (state, _dex, run, event) => {
          if (nextRandom(state) < 0.5) {
            addLoot(run, { candy: 1 });
            event.details.push("Un bonbon était caché sous les feuilles : +1 bonbon.");
          } else {
            for (const member of aliveMembers(run)) member.hp = Math.max(0.01, member.hp - 0.2);
            event.details.push("Des épines ! L'équipe perd 20 % de PV.");
          }
        },
      },
    ],
  },
  {
    id: "dark-cave",
    title: "Grotte sombre",
    text: "Une grotte s'ouvre sur le côté du chemin. On entend l'eau goutter sur du métal.",
    options: [
      {
        label: "Explorer",
        hint: "Minerai et lingots, mais un Pokémon de l'équipe se blesse.",
        resolve: (state, dex, run, event) => {
          const gains: Cost = { ore: 10 + run.region * 4, ingots: 1 + run.region };
          addLoot(run, gains);
          const alive = aliveMembers(run);
          const hurt = alive[Math.floor(nextRandom(state) * alive.length)];
          if (hurt) {
            hurt.hp = Math.max(0.01, hurt.hp - 0.35);
            const mon = state.mons.find((candidate) => candidate.uid === hurt.uid);
            const name = mon ? dex.get(mon.speciesId)?.name : undefined;
            event.details.push(`${name ?? "Un Pokémon"} glisse sur la roche : −35 % PV.`);
          }
          event.details.push(`Butin : ${describe(gains)}.`);
        },
      },
      {
        label: "Contourner",
        hint: "Rien ne se passe.",
        resolve: (_state, _dex, _run, event) => {
          event.details.push("L'équipe passe son chemin.");
        },
      },
    ],
  },
  {
    id: "traveller",
    title: "Voyageur",
    text: "Un voyageur fatigué propose d'échanger une Super Ball contre de quoi manger.",
    options: [
      {
        label: "Échanger 10 baies",
        hint: "Les baies sont prises sur le stock du foyer.",
        resolve: (state, _dex, _run, event) => {
          if (state.resources.berries < 10) {
            event.details.push("Il n'y a pas assez de baies au foyer : le voyageur repart.");
            return;
          }
          state.resources.berries -= 10;
          state.resources.superball += 1;
          event.details.push("Marché conclu : −10 baies, +1 Super Ball, utilisable tout de suite.");
        },
      },
      {
        label: "Refuser",
        hint: "Rien ne se passe.",
        resolve: (_state, _dex, _run, event) => {
          event.details.push("Le voyageur salue et s'éloigne.");
        },
      },
    ],
  },
  {
    id: "hot-spring",
    title: "Source chaude",
    text: "Une source fume entre les rochers. L'eau est limpide.",
    options: [
      {
        label: "Se baigner",
        hint: "+30 % PV pour les Pokémon debout.",
        resolve: (_state, _dex, run, event) => {
          for (const member of aliveMembers(run)) member.hp = Math.min(1, member.hp + 0.3);
          event.details.push("L'équipe se délasse : +30 % PV.");
        },
      },
      {
        label: "Remplir les gourdes",
        hint: "De l'eau pour le foyer.",
        resolve: (_state, _dex, run, event) => {
          const gains: Cost = { water: 12 + run.region * 4 };
          addLoot(run, gains);
          event.details.push(`Gourdes pleines : ${describe(gains)}.`);
        },
      },
    ],
  },
  {
    id: "trainer",
    title: "Dresseur",
    text: "Un dresseur barre le chemin et lance un défi. Son Pokémon a l'air entraîné.",
    options: [
      {
        label: "Accepter le duel",
        hint: "Combat plus dur que d'habitude, sans capture. Savoir et XP en cas de victoire.",
        resolve: (state, dex, run, event) => {
          const node = run.nodes.find((candidate) => candidate.id === event.nodeId)!;
          const species = chooseEnemy(state, dex, run, "elite");
          if (!species) return;
          const level = enemyLevel(run.region, node.layer, "elite") + 1;
          event.enemy = { speciesId: species.id, level };
          event.details.push(`Le dresseur envoie ${species.name} niv. ${level}.`);
          register(state, species.id, false);
          if (fightEnemy(state, dex, run, { species, level, hp: 1 }, event)) {
            const gains: Cost = { knowledge: 10 + run.region * 3 };
            addLoot(run, gains);
            event.details.push(`Le dresseur s'incline : ${describe(gains)}.`);
          }
        },
      },
      {
        label: "Décliner",
        hint: "Rien ne se passe.",
        resolve: (_state, _dex, _run, event) => {
          event.details.push("Le dresseur hausse les épaules.");
        },
      },
    ],
  },
];

/** L'événement en attente, avec ses options, pour l'afficher. */
export function pendingEvent(
  run: Run,
): { title: string; text: string; options: RunEventOption[] } | null {
  const definition = run.pending && RUN_EVENTS.find((entry) => entry.id === run.pending!.eventId);
  if (!definition) return null;
  return {
    title: definition.title,
    text: definition.text,
    options: definition.options.map(({ label, hint }) => ({ label, hint })),
  };
}

/** Le joueur tranche l'événement en attente. */
export function chooseEventOption(state: GameState, dex: Dex, optionIndex: number): ActionResult {
  const pending = state.run?.pending;
  if (!pending) return fail("Aucun événement n'attend de réponse.");
  const definition = RUN_EVENTS.find((entry) => entry.id === pending.eventId);
  const option = definition?.options[optionIndex];
  if (!option) return fail("Ce choix n'existe pas.");
  const next = structuredClone(state);
  const run = next.run!;
  const event = run.log.find((entry) => entry.nodeId === pending.nodeId);
  if (!event) return fail("L'événement est introuvable dans le journal.");
  event.details.push(`Choix : ${option.label}.`);
  option.resolve(next, dex, run, event);
  run.pending = null;
  if (run.team.every((member) => member.hp <= 0)) run.status = "lost";
  return { ok: true, state: next };
}

/** Entre dans une salle accessible et la résout. */
export function enterNode(state: GameState, dex: Dex, nodeId: number): ActionResult {
  if (!state.run) return fail("Aucune expédition en cours.");
  if (!reachableNodes(state.run).some((node) => node.id === nodeId)) {
    return fail("Cette salle n'est pas accessible d'ici.");
  }
  const next = structuredClone(state);
  const run = next.run!;
  const node = run.nodes.find((candidate) => candidate.id === nodeId)!;
  run.position = nodeId;
  run.visited.push(nodeId);
  const event: RunEvent = { nodeId, kind: node.kind, title: NODE_LABELS[node.kind], details: [] };

  switch (node.kind) {
    case "wild":
    case "elite":
    case "boss":
      startEncounter(next, dex, run, node, event);
      break;
    case "gather": {
      const first = weightedPick(next, HARVEST, [1, 1, 1, 1]);
      const second = weightedPick(
        next,
        HARVEST.filter((id) => id !== first),
        [1, 1, 1],
      );
      const gains: Cost = {
        [first]: 8 + run.region * 4 + Math.floor(nextRandom(next) * 8),
        [second]: 4 + run.region * 2 + Math.floor(nextRandom(next) * 6),
      };
      addLoot(run, gains);
      event.details.push(`Récolte : ${describe(gains)}.`);
      break;
    }
    case "camp":
      for (const member of run.team) member.hp = member.hp > 0 ? Math.min(1, member.hp + 0.5) : 0.3;
      event.details.push("L'équipe se repose : +50 % PV, les K.O. se relèvent à 30 %.");
      event.details.push("Rentrer d'ici permet de garder tout le butin.");
      break;
    case "event": {
      const definition = weightedPick(
        next,
        RUN_EVENTS,
        RUN_EVENTS.map(() => 1),
      );
      run.pending = { nodeId, eventId: definition.id };
      event.title = `${NODE_LABELS.event} : ${definition.title}`;
      event.details.push(definition.text);
      break;
    }
    case "treasure": {
      const roll = nextRandom(next);
      const gains: Cost =
        roll < 0.55 ? { candy: 1 } : roll < 0.85 ? { superball: 1 } : { knowledge: 15 };
      addLoot(run, gains);
      event.details.push(`Trésor : ${describe(gains)}.`);
      break;
    }
  }

  // Atteindre l'étage suffit à secourir un client perdu là.
  event.details.push(...onExplore(next, dex, run.region, node.layer));
  run.log.unshift(event);
  if (run.team.every((member) => member.hp <= 0)) run.status = "lost";
  return { ok: true, state: next };
}

/** Le butin entier n'est gardé qu'après le gardien, ou en rentrant depuis un campement. */
export function keepsFullLoot(run: Run): boolean {
  if (run.status === "won") return true;
  if (run.status === "lost") return false;
  return run.nodes.find((node) => node.id === run.position)?.kind === "camp";
}

export interface RunSummary {
  region: number;
  status: Run["status"] | "retreated";
  loot: Cost;
  captured: number[];
  fullLoot: boolean;
}

/** Ramène l'équipe au foyer et verse le butin. Les Pokémon capturés restent acquis. */
export function finishRun(state: GameState): ActionResult<{ summary: RunSummary }> {
  const run = state.run;
  if (!run) return fail("Aucune expédition en cours.");
  const fullLoot = keepsFullLoot(run);
  const bonus = weeklyEvent(state.lastTick).loot ?? 1;
  const loot: Cost = Object.fromEntries(
    Object.entries(run.loot).map(([id, quantity]) => [
      id,
      Math.floor(quantity * bonus * (fullLoot ? 1 : RETREAT_SHARE)),
    ]),
  );
  const next = structuredClone(state);
  for (const [id, quantity] of Object.entries(loot)) {
    next.resources[id as ResourceId] += quantity;
  }
  next.run = null;
  // Chacun reprend son poste s'il n'a pas été pourvu entre-temps.
  for (const member of run.team) {
    const mon = next.mons.find((candidate) => candidate.uid === member.uid);
    if (!mon) continue;
    if (member.job && placedById(next, member.job) && !isFull(next, member.job)) {
      mon.job = member.job;
    }
    // Une victoire rend fier et rapproche ; une défaite pèse un peu.
    if (run.status === "won") {
      mon.mood = Math.min(100, mon.mood + 10);
      mon.bond = Math.min(100, mon.bond + 4);
    } else if (run.status === "lost") mon.mood = Math.max(0, mon.mood - 10);
  }
  return {
    ok: true,
    state: next,
    summary: {
      region: run.region,
      status: run.status === "active" ? "retreated" : run.status,
      loot,
      captured: run.captured,
      fullLoot,
    },
  };
}
