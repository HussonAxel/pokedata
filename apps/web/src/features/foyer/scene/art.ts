import { CROP_IDS, cisternCapacity, type GameState, type BuildingKind } from "@pokedata/game";

/*
 * L'allure de chaque construction se compose d'un sol et de ses objets. Tout se
 * mesure en tuiles depuis le coin haut-gauche de l'emprise ; `y` est le point où l'objet
 * touche le sol, `w` sa largeur à l'écran.
 */

export interface Prop {
  sprite: string;
  x: number;
  y: number;
  w: number;
  /** Niveaux entre lesquels l'objet est là (bornes comprises). */
  from?: number;
  to?: number;
  flip?: boolean;
  /** Mouvement : feuillage qui ondule, roue ou ailes qui tournent. */
  motion?: "sway" | "pulse";
}

export type Ground = "sand" | "paving" | "pond" | "spring";

export interface Art {
  ground?: Ground;
  props: readonly Prop[];
  /** Lueurs la nuit : position et rayon en tuiles. */
  lights?: readonly { x: number; y: number; r: number; from?: number }[];
  /** Fumée ou vapeur, depuis ce point. */
  smoke?: { x: number; y: number };
}

const prop = (
  sprite: string,
  x: number,
  y: number,
  w: number,
  extra: Omit<Prop, "sprite" | "x" | "y" | "w"> = {},
): Prop => ({ sprite, x, y, w, ...extra });

/** Un abri grandit à chaque niveau : tanière, hutte, cottage, maison. */
const home = (family: string, garden: readonly Prop[]): Art => ({
  props: [
    prop(`${family}-den`, 2, 2.75, 2.9, { to: 1 }),
    prop(`${family}-hut`, 2, 2.75, 3.1, { from: 2, to: 2 }),
    prop(`${family}-cottage`, 2, 2.75, 3.3, { from: 3, to: 3 }),
    prop(`${family}-house`, 2, 2.75, 3.7, { from: 4 }),
    prop("mailbox", 3.75, 2.95, 0.42, { from: 2 }),
    ...garden,
  ],
  lights: [{ x: 2, y: 2.3, r: 2 }],
});

const ART: Record<Exclude<BuildingKind, "flowerbed" | "hedge" | "tree">, Art> = {
  garden: { props: [prop("garden/bed", 2, 3, 4)] },
  cistern: { props: [prop("garden/cistern-0", 1, 2, 2)] },
  orchard: {
    props: [
      prop("leppa-tree", 1, 1.95, 1.9, { motion: "sway" }),
      prop("pecha-tree", 3, 1.95, 1.9, { motion: "sway" }),
      prop("leppa-tree", 5, 1.95, 1.9, { motion: "sway" }),
      prop("chesto-tree", 1, 3.95, 1.9, { motion: "sway" }),
      prop("aspear-tree", 5, 3.95, 1.9, { motion: "sway" }),
      prop("rawst-tree", 3, 3.95, 1.9, { from: 2, motion: "sway" }),
      prop("pecha-tree", 1, 5.9, 1.9, { from: 3, motion: "sway" }),
      prop("lum-tree", 5, 5.9, 1.9, { from: 4, motion: "sway" }),
      prop("berry-basket", 3, 5.75, 1.6),
      prop("wooden-crate", 4.3, 5.85, 0.9, { from: 5 }),
    ],
  },
  spring: {
    ground: "spring",
    props: [
      prop("waterwheel", 4.05, 1.95, 1.7),
      prop("stone", 0.6, 1.15, 0.8),
      prop("flowering-duckweed", 1.5, 2.1, 0.9),
      prop("tall-grass", 0.55, 3.75, 0.95, { motion: "sway" }),
      prop("water-basin", 4.3, 3.8, 1.2, { from: 2 }),
      prop("flowering-duckweed", 2.7, 3, 0.8, { from: 3, flip: true }),
      prop("barrel", 3.3, 3.95, 0.7, { from: 4 }),
    ],
  },
  quarry: {
    ground: "sand",
    props: [
      prop("smooth-rock", 0.95, 1.6, 1.7),
      prop("iron-ore", 2.25, 1.55, 1.15),
      prop("excavation-tools", 0.5, 2.9, 0.75),
      prop("cart", 1.95, 2.8, 1.6),
      prop("copper-ore", 1.4, 2.1, 0.8, { from: 3 }),
      prop("lantern", 2.75, 2.2, 0.4, { from: 2 }),
    ],
    lights: [{ x: 2.75, y: 1.9, r: 1.6, from: 2 }],
  },
  forge: {
    ground: "paving",
    props: [
      prop("smelting-furnace", 1.5, 2.75, 2.5, { to: 3 }),
      prop("metallic-smelting-furnace", 1.5, 2.85, 2.5, { from: 4 }),
      prop("furnace", 3.75, 2.35, 1.5),
      prop("iron-ore", 2.6, 3.8, 0.85),
      prop("iron-ingot", 3.9, 3.75, 1.1),
      prop("iron-ingot", 4.2, 3.35, 1.1, { from: 2 }),
      prop("metal-drum", 0.5, 3.8, 0.7, { from: 3 }),
    ],
    lights: [
      { x: 1.5, y: 2.3, r: 2.6 },
      { x: 3.75, y: 1.9, r: 1.8 },
    ],
    smoke: { x: 1.5, y: 0.3 },
  },
  generator: {
    ground: "paving",
    props: [
      prop("windmill", 1.35, 2.75, 2.5),
      prop("mini-generator", 2.15, 3.8, 1.35),
      prop("control-unit", 0.65, 3.85, 0.95, { from: 3 }),
    ],
    lights: [{ x: 2.15, y: 3.3, r: 1.5 }],
  },
  spinnery: {
    ground: "sand",
    props: [
      prop("spinnery", 2.1, 2.9, 3.5),
      prop("knitting-supplies", 4.25, 3.65, 1.25),
      prop("fluff", 4.35, 2.35, 1),
      prop("twine", 2.9, 3.85, 0.95, { from: 2 }),
      prop("fluff", 0.6, 3.85, 0.8, { from: 3 }),
    ],
    lights: [{ x: 2.1, y: 2.3, r: 2 }],
  },
  lab: {
    ground: "paving",
    props: [
      prop("lab", 2.7, 3.2, 4.3),
      prop("science-experiment", 5.8, 3.75, 1.9),
      prop("computer", 5.9, 2.35, 1.4, { from: 2 }),
      prop("microscope", 0.45, 3.85, 0.7, { from: 3 }),
      prop("bookcase", 6.4, 1.6, 1, { from: 4 }),
    ],
    lights: [
      { x: 2.7, y: 2.6, r: 2.6 },
      { x: 5.9, y: 1.9, r: 1.3, from: 2 },
    ],
  },
  kitchen: {
    ground: "paving",
    props: [
      prop("bread-oven", 0.75, 2.15, 1.3),
      prop("beach-parasol", 2.95, 2.1, 2),
      prop("cooking-pot", 1.65, 2.75, 0.85),
      prop("kitchen-table", 3, 2.7, 1.55),
      prop("table-setting", 3, 2.3, 0.9),
      prop("menu-board", 0.45, 2.95, 0.65, { from: 2 }),
    ],
    lights: [{ x: 0.75, y: 1.7, r: 1.8 }],
    smoke: { x: 0.75, y: 0 },
  },
  center: {
    ground: "paving",
    props: [
      prop("center", 2, 3.2, 3.9),
      prop("poke-ball-light", 3.55, 3.9, 0.75),
      prop("garden-flowers", 0.45, 3.9, 0.65),
    ],
    lights: [
      { x: 2, y: 2.6, r: 2.8 },
      { x: 3.55, y: 3.4, r: 1.4 },
    ],
  },
  daycare: {
    ground: "sand",
    props: [
      prop("daycare", 1.5, 2.6, 2.95),
      prop("straw-bed", 0.8, 4, 1.25),
      prop("berry-bed", 2.2, 3.9, 1.1),
      prop("wooden-fencing", 0.75, 4.95, 1.45),
      prop("wooden-fencing", 2.25, 4.95, 1.45),
    ],
    lights: [{ x: 1.5, y: 2.1, r: 2 }],
  },
  leafhome: home("leaf", [
    prop("wildflowers", 0.45, 2.95, 0.8),
    prop("tall-grass", 3.5, 1.6, 0.8, { to: 3, motion: "sway" }),
  ]),
  stonehome: home("stone", [prop("stone", 0.4, 2.9, 0.7), prop("smooth-rock", 3.65, 1.7, 0.7)]),
  sandhome: home("sand", [
    prop("yellow-tall-grass", 0.42, 2.92, 0.8, { motion: "sway" }),
    prop("beach-chair", 3.7, 1.95, 0.7),
  ]),
  cityhome: home("city", [
    prop("damp-hedge", 0.42, 2.92, 0.75),
    prop("garden-light", 3.7, 1.75, 0.5),
  ]),
  storehouse: {
    ground: "sand",
    props: [
      prop("wooden-crate", 0.85, 1.75, 1.35),
      prop("wooden-crate", 2.15, 1.75, 1.35),
      prop("big-storage-box", 3.35, 1.75, 1.25),
      prop("barrel", 0.5, 2.85, 0.75),
      prop("storage-box", 1.5, 2.85, 1.05),
      prop("cardboard-boxes", 2.55, 2.85, 0.85, { from: 2 }),
      prop("barrel", 3.45, 2.85, 0.75, { from: 3 }),
      prop("wooden-crate", 1.5, 0.95, 1.3, { from: 4 }),
      prop("berry-basket", 2.95, 1, 1.2, { from: 5 }),
    ],
  },
  campfire: {
    ground: "sand",
    props: [
      prop("campfire", 1.5, 1.85, 1, { to: 1, motion: "pulse" }),
      prop("bonfire", 1.5, 1.95, 1.35, { from: 2, motion: "pulse" }),
      prop("sideways-log", 0.45, 2.15, 0.75),
      prop("sideways-log", 2.55, 2.15, 0.75, { flip: true }),
      prop("picnic-basket", 1.5, 2.85, 0.8, { from: 3 }),
    ],
    lights: [{ x: 1.5, y: 1.4, r: 3.4 }],
    smoke: { x: 1.5, y: 0.6 },
  },
  playground: {
    ground: "sand",
    props: [
      prop("slide", 1.1, 1.95, 1.9),
      prop("sandbox", 3.1, 2.45, 1.9),
      prop("tire-toy", 1.3, 2.85, 1.05),
      prop("punching-bag", 4.5, 1.8, 0.8, { from: 2 }),
      prop("pinwheels", 4.5, 2.9, 0.8, { from: 3 }),
    ],
  },
  bath: {
    ground: "pond",
    props: [
      prop("hot-spring-spout", 2, 0.95, 1.5),
      prop("stone", 0.4, 1.35, 0.6),
      prop("stone", 3.6, 1.35, 0.6, { flip: true }),
      prop("water-basin", 0.55, 2.95, 0.95, { from: 2 }),
      prop("beach-chair", 3.55, 2.95, 0.75, { from: 3 }),
    ],
    lights: [{ x: 2, y: 0.8, r: 1.8 }],
    smoke: { x: 2, y: 1.6 },
  },
  birdhouse: { props: [prop("wooden-birdhouse", 0.5, 0.95, 0.8)] },
  pinwheel: { props: [prop("pinwheels", 0.5, 0.95, 1)] },
  lamp: {
    props: [prop("town-streetlight", 0.5, 0.9, 0.6)],
    lights: [{ x: 0.5, y: -0.7, r: 3 }],
  },
  bench: { props: [prop("wooden-bench", 1, 0.85, 1.75)] },
  statue: { ground: "paving", props: [prop("mysterious-statue", 1, 1.7, 1.45)] },
  fountain: { ground: "pond", props: [prop("horsea-fountain", 1, 1.4, 1.05)] },
};

/** Décors dont l'espèce change d'un exemplaire à l'autre, selon leur identifiant. */
const VARIANTS = {
  flowerbed: ["wildflowers", "wildflowers-blue", "dandy-flowers", "mountain-flowers"],
  hedge: ["adorable-hedge", "damp-hedge", "stylish-hedge", "healthy-hedge"],
  tree: ["pointy-tree", "large-palm-tree", "lum-tree"],
} as const;

const variantOf = (kind: keyof typeof VARIANTS, id: string): string => {
  const list = VARIANTS[kind];
  const copy = Number(id.match(/-(\d+)$/)?.[1] ?? 0);
  return list[copy % list.length]!;
};

export function artOf(kind: BuildingKind, id: string = kind): Art {
  if (kind === "flowerbed") return { props: [prop(variantOf(kind, id), 0.5, 0.92, 1.08)] };
  if (kind === "hedge") return { props: [prop(variantOf(kind, id), 0.5, 0.95, 1.02)] };
  if (kind === "tree") {
    return { props: [prop(variantOf(kind, id), 1, 1.85, 1.95, { motion: "sway" })] };
  }
  return ART[kind];
}

/** Objets présents à ce niveau, de l'arrière vers l'avant. */
export const propsAt = (art: Art, level: number) =>
  art.props
    .filter(({ from = 1, to = Number.POSITIVE_INFINITY }) => level >= from && level <= to)
    .sort((a, b) => a.y - b.y);

/** Végétation qui couvre les parcelles à vendre. */
export const WILD_SPRITES = [
  "pointy-tree",
  "tall-grass",
  "yellow-tall-grass",
  "stone",
  "wildflowers",
] as const;

/** Toutes les images à charger avant de dessiner. */
export const SPRITES: readonly string[] = [
  ...new Set([
    ...Object.values(ART).flatMap((art) => art.props.map((entry) => entry.sprite)),
    ...Object.values(VARIANTS).flat(),
    ...WILD_SPRITES,
    "garden/sprouts",
    "garden/leaves",
    ...CROP_IDS.flatMap((id) => [`garden/${id}-bloom`, `garden/${id}-ripe`]),
    ...[1, 2, 3, 4].map((stage) => `garden/cistern-${stage}`),
    "signpost",
  ]),
];

const PORTRAITS: Readonly<Record<BuildingKind, string>> = {
  garden: "garden/berry-ripe",
  cistern: "garden/cistern-3",
  orchard: "leppa-tree",
  spring: "waterwheel",
  quarry: "smooth-rock",
  forge: "smelting-furnace",
  generator: "windmill",
  spinnery: "spinnery",
  lab: "lab",
  kitchen: "bread-oven",
  center: "center",
  daycare: "daycare",
  leafhome: "leaf-hut",
  stonehome: "stone-hut",
  sandhome: "sand-hut",
  cityhome: "city-hut",
  storehouse: "wooden-crate",
  campfire: "campfire",
  playground: "slide",
  bath: "hot-spring-spout",
  flowerbed: "wildflowers",
  hedge: "adorable-hedge",
  birdhouse: "wooden-birdhouse",
  pinwheel: "pinwheels",
  lamp: "town-streetlight",
  bench: "wooden-bench",
  tree: "pointy-tree",
  statue: "mysterious-statue",
  fountain: "horsea-fountain",
};

const HOME_STAGES = ["den", "hut", "cottage", "house"] as const;

/** Image d'une construction dans l'interface ; un abri montre son niveau. */
export function portraitOf(kind: BuildingKind, level?: number): string {
  if (level && kind.endsWith("home")) {
    const family = kind.slice(0, -"home".length);
    return `${family}-${HOME_STAGES[Math.min(HOME_STAGES.length, level) - 1]}`;
  }
  return PORTRAITS[kind];
}

/** Même image dans le panneau, la palette et sur le terrain. */
export const propPath = (name: string) =>
  name.startsWith("garden/") ? `${name}.webp` : `decor/${name}.webp`;

export function farmingSprite(state: GameState, id: string) {
  const bed = state.gardens[id];
  if (!bed) {
    const fraction = (state.cisterns[id] ?? 0) / cisternCapacity(state, id);
    return `garden/cistern-${Math.ceil(4 * fraction)}`;
  }
  if (!bed.crop) return "garden/bed";
  if (bed.growth < 0.25) return "garden/sprouts";
  if (bed.growth < 0.55) return "garden/leaves";
  return `garden/${bed.crop}-${bed.growth >= 1 ? "ripe" : "bloom"}`;
}
