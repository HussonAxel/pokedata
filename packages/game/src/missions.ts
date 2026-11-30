import { canPay, fail, pay, type ActionResult } from "./actions";
import { REGIONS, RESOURCES, type Cost, type ResourceId } from "./data";
import { nextRandom, weightedPick } from "./random";
import type { GameState, Mission, MissionKind } from "./state";
import { TYPE_NAMES, type Dex, type PokemonType, type Species } from "./types";

/*
 * Tableau des missions, à la manière de Pokémon Donjon Mystère : des Pokémon clients
 * déposent des demandes (livrer, secourir, capturer, affronter un gardien), et chaque
 * mission accomplie fait monter le rang de l'équipe de secours. Les missions spéciales,
 * débloquées par le rang, rapportent les objets clés des jeux qui ouvrent les rituels
 * des légendaires iconiques (rituals.ts).
 */

export const BOARD_SIZE = 3;

/** Rangs d'équipe de secours de Donjon Mystère, avec les points à atteindre. */
export const RANKS = [
  { name: "Normal", points: 0 },
  { name: "Bronze", points: 50 },
  { name: "Argent", points: 150 },
  { name: "Or", points: 300 },
  { name: "Platine", points: 500 },
  { name: "Diamant", points: 800 },
  { name: "Super", points: 1200 },
  { name: "Ultra", points: 1800 },
  { name: "Hyper", points: 2500 },
  { name: "Maître", points: 3500 },
] as const;

export function rankIndex(points: number): number {
  let index = 0;
  RANKS.forEach((rank, i) => {
    if (points >= rank.points) index = i;
  });
  return index;
}

export interface KeyItem {
  id: string;
  name: string;
  /** Identifiant du sprite d'objet PokéAPI. */
  sprite: string;
  description: string;
}

export const KEY_ITEMS: Readonly<Record<string, KeyItem>> = Object.fromEntries(
  (
    [
      [
        "old-sea-map",
        "Vieille Carte",
        "old-sea-map",
        "Une carte jaunie qui mène à l'île Lointaine.",
      ],
      ["silver-wing", "Argent'Plume", "silver-wing", "Une plume qui scintille comme la mer."],
      ["rainbow-wing", "Arcenci'Plume", "rainbow-wing", "Une plume aux sept couleurs."],
      ["gs-ball", "GS Ball", "park-ball", "Une Ball mystérieuse confiée par Fargas."],
      ["red-orb", "Orbe Rouge", "red-orb", "Un orbe qui brille d'un rouge profond."],
      ["blue-orb", "Orbe Bleu", "blue-orb", "Un orbe qui brille d'un bleu profond."],
      ["jade-orb", "Orbe Jade", "jade-orb", "Un orbe qui apaise les deux titans."],
      ["eon-ticket", "Passe Éon", "eon-ticket", "Un billet pour l'île du Sud."],
      ["meteorite", "Météorite", "meteorite", "Une pierre tombée du ciel, encore tiède."],
      [
        "wishing-star",
        "Étoile Vœu",
        "wishing-star",
        "Une étoile qui exauce un vœu tous les mille ans.",
      ],
      ["member-card", "Carte Membre", "member-card", "La carte de l'hôtel de Joliberges."],
      ["magma-stone", "Pierre Magma", "magma-stone", "Une pierre brûlante tirée du mont Couronné."],
      ["lunar-wing", "Lunaile", "lunar-wing", "Une plume qui chasse les cauchemars."],
      [
        "oaks-letter",
        "Lettre du Prof. Chen",
        "oaks-letter",
        "Une lettre qui invite au Champ Floral.",
      ],
      ["azure-flute", "Flûte Azur", "azure-flute", "Une flûte dont le son ouvre le Hall Originel."],
      ["liberty-pass", "Passe Liberté", "liberty-pass", "Un billet pour l'île Liberté."],
      ["dna-splicers", "Pointeau ADN", "dna-splicers", "Un outil qui unit deux êtres."],
      ["prison-bottle", "Vase Scellé", "prison-bottle", "Un vase qui retient un pouvoir immense."],
      ["zygarde-cube", "Zygarde Cube", "zygarde-cube", "Il rassemble les cellules de Zygarde."],
      ["moon-flute", "Flûte Lune", "moon-flute", "Une flûte jouée lors du rite de la Lune."],
      ["rusted-sword", "Épée Rouillée", "rusted-sword", "Une vieille épée, rongée par le temps."],
      [
        "rusted-shield",
        "Bouclier Rouillé",
        "rusted-shield",
        "Un vieux bouclier, rongé par le temps.",
      ],
      [
        "scroll-of-darkness",
        "Rouleau des Ténèbres",
        "scroll-of-darkness",
        "Le secret de la tour des Ténèbres.",
      ],
      [
        "reins-of-unity",
        "Rênes de l'Unité",
        "reins-of-unity",
        "Des rênes qui unissent un roi et sa monture.",
      ],
    ] as const
  ).map(([id, name, sprite, description]) => [id, { id, name, sprite, description }]),
);

interface SpecialMission {
  keyItem: string;
  title: string;
  /** Rang d'équipe et région ouverte nécessaires pour la voir au tableau. */
  rank: number;
  region: number;
  clientId: number;
  kind: MissionKind;
  cost?: Cost;
  layer?: number;
  type?: PokemonType;
}

/** Missions spéciales, inspirées des événements des jeux. L'étage 5 précède le gardien. */
export const SPECIAL_MISSIONS: readonly SpecialMission[] = [
  {
    keyItem: "old-sea-map",
    title: "Une vieille carte marine",
    rank: 1,
    region: 1,
    clientId: 72,
    kind: "explore",
    layer: 5,
  },
  {
    keyItem: "silver-wing",
    title: "La plume argentée",
    rank: 1,
    region: 2,
    clientId: 120,
    kind: "capture",
    type: "water",
  },
  {
    keyItem: "rainbow-wing",
    title: "La plume arc-en-ciel",
    rank: 2,
    region: 2,
    clientId: 198,
    kind: "guardian",
  },
  {
    keyItem: "gs-ball",
    title: "La GS Ball de Fargas",
    rank: 2,
    region: 2,
    clientId: 154,
    kind: "deliver",
    cost: { ingots: 20 },
  },
  {
    keyItem: "red-orb",
    title: "L'Orbe Rouge du mont Chimnée",
    rank: 2,
    region: 3,
    clientId: 322,
    kind: "capture",
    type: "fire",
  },
  {
    keyItem: "blue-orb",
    title: "L'Orbe Bleu des fonds marins",
    rank: 2,
    region: 3,
    clientId: 318,
    kind: "capture",
    type: "water",
  },
  {
    keyItem: "jade-orb",
    title: "L'Orbe Jade du pilier Céleste",
    rank: 3,
    region: 3,
    clientId: 334,
    kind: "guardian",
  },
  {
    keyItem: "eon-ticket",
    title: "Le Passe Éon",
    rank: 3,
    region: 3,
    clientId: 279,
    kind: "deliver",
    cost: { knowledge: 60 },
  },
  {
    keyItem: "meteorite",
    title: "Une étoile filante",
    rank: 3,
    region: 3,
    clientId: 337,
    kind: "explore",
    layer: 5,
  },
  {
    keyItem: "wishing-star",
    title: "Le vœu de l'étoile",
    rank: 3,
    region: 3,
    clientId: 282,
    kind: "capture",
    type: "psychic",
  },
  {
    keyItem: "member-card",
    title: "Un cauchemar à Joliberges",
    rank: 3,
    region: 4,
    clientId: 441,
    kind: "explore",
    layer: 5,
  },
  {
    keyItem: "magma-stone",
    title: "La chaleur du mont Couronné",
    rank: 3,
    region: 4,
    clientId: 390,
    kind: "capture",
    type: "fire",
  },
  {
    keyItem: "lunar-wing",
    title: "La lune de l'île Pleine Lune",
    rank: 3,
    region: 4,
    clientId: 433,
    kind: "capture",
    type: "psychic",
  },
  {
    keyItem: "oaks-letter",
    title: "La lettre du Prof. Chen",
    rank: 4,
    region: 4,
    clientId: 470,
    kind: "deliver",
    cost: { berries: 80, water: 40 },
  },
  {
    keyItem: "azure-flute",
    title: "La flûte des origines",
    rank: 5,
    region: 4,
    clientId: 448,
    kind: "guardian",
  },
  {
    keyItem: "liberty-pass",
    title: "Le Passe Liberté",
    rank: 3,
    region: 5,
    clientId: 506,
    kind: "guardian",
  },
  {
    keyItem: "dna-splicers",
    title: "L'idéal et la vérité",
    rank: 4,
    region: 5,
    clientId: 610,
    kind: "explore",
    layer: 5,
  },
  {
    keyItem: "prison-bottle",
    title: "Le vase scellé",
    rank: 4,
    region: 6,
    clientId: 677,
    kind: "deliver",
    cost: { energy: 60 },
  },
  {
    keyItem: "zygarde-cube",
    title: "Les cellules de Kalos",
    rank: 4,
    region: 6,
    clientId: 704,
    kind: "explore",
    layer: 5,
  },
  {
    keyItem: "moon-flute",
    title: "Le rite de la Lune",
    rank: 4,
    region: 7,
    clientId: 742,
    kind: "explore",
    layer: 5,
  },
  {
    keyItem: "rusted-sword",
    title: "L'épée de la forêt brumeuse de Galar",
    rank: 5,
    region: 8,
    clientId: 831,
    kind: "guardian",
  },
  {
    keyItem: "rusted-shield",
    title: "Le bouclier de la forêt brumeuse de Galar",
    rank: 5,
    region: 8,
    clientId: 831,
    kind: "explore",
    layer: 5,
  },
  {
    keyItem: "scroll-of-darkness",
    title: "La tour des Ténèbres",
    rank: 4,
    region: 8,
    clientId: 852,
    kind: "capture",
    type: "fighting",
  },
  {
    keyItem: "reins-of-unity",
    title: "Le roi de la Couronne",
    rank: 5,
    region: 8,
    clientId: 875,
    kind: "deliver",
    cost: { candy: 5 },
  },
];

/** Missions spéciales visibles au tableau : débloquées et pas encore accomplies. */
export function openSpecials(state: GameState): Mission[] {
  const rank = rankIndex(state.missions.points);
  return SPECIAL_MISSIONS.filter(
    (special) =>
      rank >= special.rank &&
      state.regions.includes(special.region) &&
      !state.missions.keyItems.includes(special.keyItem),
  ).map((special) => ({
    id: -(SPECIAL_MISSIONS.indexOf(special) + 1),
    kind: special.kind,
    clientId: special.clientId,
    region: special.region,
    cost: special.cost,
    layer: special.layer,
    type: special.type,
    reward: {},
    points: 50,
    keyItem: special.keyItem,
  }));
}

export const specialTitle = (keyItem: string) =>
  SPECIAL_MISSIONS.find((special) => special.keyItem === keyItem)?.title ?? "";

/** Toutes les missions qui comptent maintenant : le tableau et les missions spéciales. */
export const activeMissions = (state: GameState): Mission[] => [
  ...state.missions.board,
  ...openSpecials(state),
];

const describeCost = (cost: Cost) =>
  Object.entries(cost)
    .map(([id, quantity]) => `${quantity} ${RESOURCES[id as ResourceId].name.toLowerCase()}`)
    .join(" et ");

/** La demande, dans les mots du client. */
export function missionText(mission: Mission, dex: Dex): string {
  const client = dex.get(mission.clientId)?.name ?? "Un Pokémon";
  const region = REGIONS[mission.region - 1];
  switch (mission.kind) {
    case "deliver":
      return `${client} a besoin de ${describeCost(mission.cost ?? {})}.`;
    case "explore":
      return `${client} est perdu à l'étage ${(mission.layer ?? 0) + 1} de ${region}. Va le secourir !`;
    case "capture":
      return `${client} cherche un ami de type ${TYPE_NAMES[mission.type ?? "normal"]} à ${region}.`;
    case "guardian":
      return `${client} te met au défi de vaincre le gardien de ${region}.`;
  }
}

const HARVEST: ResourceId[] = ["berries", "water", "ore", "fibers"];

/** Une nouvelle demande, à la mesure du rang de l'équipe. */
function generateMission(state: GameState, dex: Dex): Mission {
  const tier = rankIndex(state.missions.points);
  const region = state.regions[Math.floor(nextRandom(state) * state.regions.length)] ?? 1;
  const clients = [...dex.values()].filter(
    (species) => species.generation === region && !species.legendary,
  );
  const client: Species | undefined = clients[Math.floor(nextRandom(state) * clients.length)];
  const kind = weightedPick<MissionKind>(
    state,
    ["deliver", "explore", "capture", "guardian"],
    [4, 3, 3, tier >= 1 ? 2 : 0],
  );
  const id = state.missions.nextId++;
  const base = { id, kind, clientId: client?.id ?? 25, region };
  switch (kind) {
    case "deliver": {
      const resource = HARVEST[Math.floor(nextRandom(state) * HARVEST.length)]!;
      return {
        ...base,
        cost: { [resource]: 10 + tier * 8 },
        reward: { knowledge: 4 + tier * 2 },
        points: 10,
      };
    }
    case "explore":
      return {
        ...base,
        layer: Math.min(5, 1 + tier + Math.floor(nextRandom(state) * 2)),
        reward: { candy: 1, knowledge: 6 + tier * 2 },
        points: 25,
      };
    case "capture": {
      const types = [...new Set(clients.flatMap((species) => species.types))];
      return {
        ...base,
        type: types[Math.floor(nextRandom(state) * types.length)] ?? "normal",
        reward: { superball: 1 },
        points: 20,
      };
    }
    case "guardian":
      return { ...base, reward: { candy: 2 }, points: 40 };
  }
}

/** Complète le tableau jusqu'à trois demandes. Renvoie le même état s'il est plein. */
export function fillBoard(state: GameState, dex: Dex): GameState {
  if (state.missions.board.length >= BOARD_SIZE) return state;
  const next = structuredClone(state);
  while (next.missions.board.length < BOARD_SIZE)
    next.missions.board.push(generateMission(next, dex));
  return next;
}

/** Verse la récompense, en place, et retire la mission du tableau. */
function complete(state: GameState, dex: Dex, mission: Mission): string {
  state.missions.points += mission.points;
  for (const [resource, quantity] of Object.entries(mission.reward)) {
    state.resources[resource as ResourceId] += quantity;
  }
  let line: string;
  if (mission.keyItem) {
    state.missions.keyItems.push(mission.keyItem);
    line = `Mission spéciale accomplie : ${KEY_ITEMS[mission.keyItem]?.name} obtenu !`;
  } else {
    state.missions.board = state.missions.board.filter((entry) => entry.id !== mission.id);
    state.missions.board.push(generateMission(state, dex));
    const client = dex.get(mission.clientId)?.name ?? "Le client";
    line = `Mission accomplie pour ${client} : +${mission.points} points d'équipe.`;
  }
  state.missions.log = [line, ...state.missions.log].slice(0, 12);
  return line;
}

/** Livre ce que demande une mission de livraison. */
export function deliverMission(state: GameState, dex: Dex, missionId: number): ActionResult {
  const mission = activeMissions(state).find((entry) => entry.id === missionId);
  if (!mission || mission.kind !== "deliver") return fail("Cette livraison n'existe plus.");
  if (!canPay(state, mission.cost ?? {}))
    return fail("Il manque des ressources pour cette livraison.");
  const next = structuredClone(state);
  pay(next, mission.cost ?? {});
  complete(next, dex, mission);
  return { ok: true, state: next };
}

/** Retire une demande du tableau sans la faire ; une autre la remplace. */
export function dropMission(state: GameState, dex: Dex, missionId: number): ActionResult {
  if (!state.missions.board.some((entry) => entry.id === missionId)) {
    return fail("Seules les demandes du tableau peuvent être retirées.");
  }
  const next = structuredClone(state);
  next.missions.board = next.missions.board.filter((entry) => entry.id !== missionId);
  next.missions.board.push(generateMission(next, dex));
  return { ok: true, state: next };
}

/*
 * Progrès pendant les expéditions, appelés par run.ts. Chacun agit en place et renvoie
 * les lignes à ajouter au journal de la salle.
 */

export function onExplore(state: GameState, dex: Dex, region: number, layer: number): string[] {
  return activeMissions(state)
    .filter((m) => m.kind === "explore" && m.region === region && layer >= (m.layer ?? 0))
    .map((mission) => complete(state, dex, mission));
}

export function onCapture(state: GameState, dex: Dex, region: number, species: Species): string[] {
  return activeMissions(state)
    .filter(
      (m) =>
        m.kind === "capture" && m.region === region && species.types.includes(m.type ?? "normal"),
    )
    .map((mission) => complete(state, dex, mission));
}

export function onGuardian(state: GameState, dex: Dex, region: number): string[] {
  return activeMissions(state)
    .filter((m) => m.kind === "guardian" && m.region === region)
    .map((mission) => complete(state, dex, mission));
}
