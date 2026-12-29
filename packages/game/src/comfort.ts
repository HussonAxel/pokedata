import { FOOTPRINTS, gapBetween, levelOf, type Placed } from "./domain";
import type { ResourceId } from "./data";
import type { GameState, Mon } from "./state";
import {
  DORM_BEDS,
  LEISURE_RANGE,
  STRUCTURES,
  homeBeds,
  isStructure,
  leisureSeats,
  type LeisureId,
  type StructureId,
} from "./structures";
import { natureOf } from "./traits";
import type { Dex, Species } from "./types";
import { weatherAt } from "./weather";

/*
 * Le confort d'un habitant, de 0 à 100 : manger, boire, dormir, se distraire et vivre
 * dans un joli cadre. Son humeur rejoint peu à peu son confort, et son humeur fait sa
 * vitesse de travail. Une colonie heureuse produit moitié plus qu'une colonie tranquille ;
 * une colonie négligée ralentit, mais personne ne part ni ne tombe malade.
 */

/* --- Habitants --------------------------------------------------------------------- */

/** Ce que consomme un habitant par minute. Un repas nourrit mieux que des baies. */
export const BERRIES_PER_MINUTE = 0.25;
export const MEALS_PER_MINUTE = 0.1;
export const WATER_PER_MINUTE = 0.2;

const isOnRun = (state: GameState, uid: number) =>
  !!state.run?.team.some((member) => member.uid === uid);

/** Vit au foyer en ce moment : ni rangé dans le PC, ni parti en expédition. */
export const isResident = (state: GameState, mon: Mon) =>
  (!mon.boxed || state.daycare.parents.includes(mon.uid)) && !isOnRun(state, mon.uid);

export const residentsOf = (state: GameState) => state.mons.filter((mon) => isResident(state, mon));

/** Lits du dortoir et des abris. */
export const bedsOf = (state: GameState) =>
  state.domain.placed.reduce(
    (total, entry) =>
      isStructure(entry.kind) && STRUCTURES[entry.kind].category === "home"
        ? total + homeBeds(levelOf(state, entry.id))
        : total,
    DORM_BEDS,
  );

/** Pokémon qui gardent un lit : les partants en expédition aussi, pas les pensionnaires. */
export const bedsTaken = (state: GameState) =>
  state.mons.filter((mon) => !mon.boxed && !state.daycare.parents.includes(mon.uid)).length;

export const freeBeds = (state: GameState) => bedsOf(state) - bedsTaken(state);

/* --- Humeur et complicité ----------------------------------------------------------- */

export interface MoodLevel {
  id: "miserable" | "gloomy" | "calm" | "content" | "happy" | "radiant";
  name: string;
  min: number;
  /** Multiplicateur de vitesse de travail. */
  speed: number;
}

/** Du meilleur au pire : on prend le premier palier atteint. */
export const MOODS: readonly MoodLevel[] = [
  { id: "radiant", name: "Épanoui", min: 85, speed: 1.5 },
  { id: "happy", name: "Heureux", min: 70, speed: 1.3 },
  { id: "content", name: "Content", min: 55, speed: 1.15 },
  { id: "calm", name: "Tranquille", min: 40, speed: 1 },
  { id: "gloomy", name: "Morose", min: 20, speed: 0.85 },
  { id: "miserable", name: "Malheureux", min: 0, speed: 0.7 },
];

export const moodOf = (mood: number): MoodLevel =>
  MOODS.find((level) => mood >= level.min) ?? MOODS.at(-1)!;

/** Humeur à partir de laquelle la complicité grandit et l'expérience monte plus vite. */
export const HAPPY = 70;
/** Bonus d'expérience en expédition d'un Pokémon heureux. */
export const HAPPY_XP = 1.2;

const BOND_NAMES = ["Nouveau venu", "Copain", "Ami", "Proche", "Inséparable"] as const;
/** La complicité, de 0 à 100, donne 3 % de vitesse tous les 25 points. */
export const bondLevel = (bond: number) => Math.min(4, Math.floor(bond / 25));
export const bondName = (bond: number) => BOND_NAMES[bondLevel(bond)]!;
export const BOND_SPEED = 0.03;

/** Multiplicateur de vitesse d'un habitant : son humeur et sa complicité. */
export const driveOf = (mon: Pick<Mon, "mood" | "bond">) =>
  moodOf(mon.mood).speed * (1 + BOND_SPEED * bondLevel(mon.bond));

/* --- Rythme de travail --------------------------------------------------------------- */

export const PACE_IDS = ["calm", "steady", "intense"] as const;
export type PaceId = (typeof PACE_IDS)[number];

export interface Pace {
  id: PaceId;
  name: string;
  effect: string;
  production: number;
  /** Vitesse à laquelle l'endurance s'use. */
  drain: number;
  comfort: number;
}

export const PACES: Readonly<Record<PaceId, Pace>> = {
  calm: {
    id: "calm",
    name: "Tranquille",
    effect: "−15 % de production, +8 de confort, pauses plus rares.",
    production: 0.85,
    drain: 0.7,
    comfort: 8,
  },
  steady: {
    id: "steady",
    name: "Normal",
    effect: "Le rythme habituel.",
    production: 1,
    drain: 1,
    comfort: 0,
  },
  intense: {
    id: "intense",
    name: "Soutenu",
    effect: "+25 % de production, −15 de confort, pauses plus fréquentes.",
    production: 1.25,
    drain: 1.6,
    comfort: -15,
  },
};

/* --- Répartition des lits, des loisirs et du cadre ------------------------------------ */

export type LodgingFit = "own" | "shared" | "daycare" | "dorm" | "none";

export interface Lodging {
  /** Bâtiment où il dort ; `null` s'il dort dehors. */
  id: string | null;
  fit: LodgingFit;
}

export const LODGING: Readonly<Record<LodgingFit, { comfort: number; rest: number }>> = {
  // `rest` : durée d'une pause complète, par rapport au dortoir.
  own: { comfort: 25, rest: 0.7 },
  shared: { comfort: 18, rest: 0.85 },
  daycare: { comfort: 18, rest: 1 },
  dorm: { comfort: 14, rest: 1 },
  none: { comfort: 0, rest: 1.5 },
};

export interface LeisureVisit {
  /** Loisir fréquenté ; `null` si aucun n'est à portée ou n'a de place. */
  id: string | null;
  kind: LeisureId | null;
  favorite: boolean;
}

/** Ce qui ne change que quand on construit, déplace ou affecte. */
export interface ColonyPlan {
  residents: Mon[];
  lodging: Map<number, Lodging>;
  leisure: Map<number, LeisureVisit>;
  /** Points de cadre par habitant. */
  setting: Map<number, number>;
  /** Loisirs fermés faute de ressource. */
  closed: Set<string>;
}

/** Loisir préféré, selon la nature : bouger, se détendre, ou écouter des histoires. */
export function favoriteLeisure(mon: Pick<Mon, "nature">): LeisureId {
  const { plus } = natureOf(mon);
  if (plus === "attack" || plus === "speed") return "playground";
  if (plus === "defense" || plus === "spDefense") return "bath";
  return "campfire";
}

/** Abri où une espèce se sent chez elle : celui de son premier type qui en a un. */
export function favoriteHome(species: Species): StructureId {
  for (const type of species.types) {
    for (const id of ["leafhome", "stonehome", "sandhome", "cityhome"] as const) {
      if (STRUCTURES[id].types!.includes(type)) return id;
    }
  }
  return "leafhome";
}

const suits = (kind: StructureId, species: Species) =>
  species.types.some((type) => STRUCTURES[kind].types?.includes(type));

export const SETTING_MAX = 15;

/** Points de cadre autour d'un bâtiment : chaque sorte de décor à portée compte une fois. */
export function settingAround(state: GameState, anchor: Placed): number {
  const seen = new Set<StructureId>();
  let points = 0;
  for (const entry of state.domain.placed) {
    if (!isStructure(entry.kind) || seen.has(entry.kind)) continue;
    const { beauty } = STRUCTURES[entry.kind];
    if (!beauty || gapBetween(entry, anchor) > beauty.range) continue;
    seen.add(entry.kind);
    points += beauty.points;
  }
  return Math.min(SETTING_MAX, points);
}

/** Consommation par minute d'un loisir à son niveau. */
export function upkeepOf(state: GameState, placed: Placed): [ResourceId, number][] {
  if (!isStructure(placed.kind)) return [];
  const level = levelOf(state, placed.id);
  return Object.entries(STRUCTURES[placed.kind].upkeep ?? {}).map(([id, quantity]) => [
    id as ResourceId,
    quantity * (1 + 0.5 * (level - 1)),
  ]);
}

/** Un loisir ferme quand il manque ce qui le fait tourner. */
export const isOpen = (state: GameState, placed: Placed) =>
  upkeepOf(state, placed).every(([resource]) => state.resources[resource] > 0);

const isLeisure = (entry: Placed) =>
  isStructure(entry.kind) && STRUCTURES[entry.kind].category === "leisure";

/** Loisirs fermés, en une chaîne : sert à savoir quand refaire la répartition. */
export const closedKey = (state: GameState) =>
  state.domain.placed
    .filter((entry) => isLeisure(entry) && !isOpen(state, entry))
    .map((entry) => entry.id)
    .join();

const distance = (a: Placed, b: Placed) => {
  const sa = FOOTPRINTS[a.kind];
  const sb = FOOTPRINTS[b.kind];
  return Math.hypot(a.x + sa.w / 2 - b.x - sb.w / 2, a.y + sa.h / 2 - b.y - sb.h / 2);
};

/**
 * Répartit lits, loisirs et cadre entre les habitants. Chacun prend le lit libre qui lui
 * convient le mieux, le plus proche de son poste ; puis une place à son loisir préféré,
 * sinon à n'importe lequel.
 */
export function colonyPlan(state: GameState, dex: Dex): ColonyPlan {
  const placed = new Map(state.domain.placed.map((entry) => [entry.id, entry]));
  const center = state.domain.placed.find((entry) => entry.kind === "center");
  const daycare = state.domain.placed.find((entry) => entry.kind === "daycare");
  const residents = residentsOf(state);

  const lodging = new Map<number, Lodging>();
  const homes = state.domain.placed
    .filter((entry) => isStructure(entry.kind) && STRUCTURES[entry.kind].category === "home")
    .map((entry) => ({ entry, free: homeBeds(levelOf(state, entry.id)) }));
  const lodge = (mon: Mon, accept: (kind: StructureId) => boolean, fit: LodgingFit) => {
    if (lodging.has(mon.uid)) return;
    const work = (mon.job && placed.get(mon.job)) || center;
    let best: (typeof homes)[number] | undefined;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const home of homes) {
      if (home.free <= 0 || !accept(home.entry.kind as StructureId)) continue;
      const far = work ? distance(home.entry, work) : 0;
      if (far < bestDistance) [best, bestDistance] = [home, far];
    }
    if (!best) return;
    best.free -= 1;
    lodging.set(mon.uid, { id: best.entry.id, fit });
  };
  // Un lit réservé reste libre pendant une expédition. La Pension dispose de ses propres lits.
  for (const mon of state.mons) {
    if (state.daycare.parents.includes(mon.uid)) {
      lodging.set(mon.uid, { id: daycare?.id ?? null, fit: "daycare" });
    } else if (mon.home && !mon.boxed) {
      const home = homes.find(({ entry }) => entry.id === mon.home);
      if (!home || home.free <= 0) continue;
      home.free -= 1;
      if (isOnRun(state, mon.uid)) continue;
      const species = dex.get(mon.speciesId);
      lodging.set(mon.uid, {
        id: home.entry.id,
        fit: species && suits(home.entry.kind as StructureId, species) ? "own" : "shared",
      });
    }
  }
  for (const mon of residents) {
    const species = dex.get(mon.speciesId);
    if (species) lodge(mon, (kind) => suits(kind, species), "own");
  }
  for (const mon of residents) lodge(mon, () => true, "shared");
  let dorm = DORM_BEDS;
  for (const mon of residents) {
    if (lodging.has(mon.uid)) continue;
    lodging.set(
      mon.uid,
      dorm-- > 0 ? { id: center?.id ?? null, fit: "dorm" } : { id: null, fit: "none" },
    );
  }

  /** Les deux endroits où vit un habitant : son lit et son poste. */
  const anchorsOf = (mon: Mon) => {
    const home = lodging.get(mon.uid)?.id;
    return [home ? placed.get(home) : center, mon.job ? placed.get(mon.job) : undefined].filter(
      (entry): entry is Placed => !!entry,
    );
  };

  const closed = new Set<string>();
  const venues = state.domain.placed.filter(isLeisure).flatMap((entry) => {
    if (!isOpen(state, entry)) {
      closed.add(entry.id);
      return [];
    }
    return [{ entry, free: leisureSeats(levelOf(state, entry.id)) }];
  });
  const leisure = new Map<number, LeisureVisit>();
  const visit = (mon: Mon, favoriteOnly: boolean) => {
    if (leisure.has(mon.uid)) return;
    const favorite = favoriteLeisure(mon);
    const anchors = anchorsOf(mon);
    const venue = venues.find(
      ({ entry, free }) =>
        free > 0 &&
        (!favoriteOnly || entry.kind === favorite) &&
        anchors.some((anchor) => gapBetween(entry, anchor) <= LEISURE_RANGE),
    );
    if (!venue) return;
    venue.free -= 1;
    leisure.set(mon.uid, {
      id: venue.entry.id,
      kind: venue.entry.kind as LeisureId,
      favorite: venue.entry.kind === favorite,
    });
  };
  for (const mon of residents) visit(mon, true);
  for (const mon of residents) visit(mon, false);

  const around = new Map<string, number>();
  const setting = new Map<number, number>();
  for (const mon of residents) {
    let best = 0;
    for (const anchor of anchorsOf(mon)) {
      if (!around.has(anchor.id)) around.set(anchor.id, settingAround(state, anchor));
      best = Math.max(best, around.get(anchor.id)!);
    }
    setting.set(mon.uid, best);
  }
  return { residents, lodging, leisure, setting, closed };
}

/* --- Confort d'un habitant ------------------------------------------------------------ */

export type NeedId = "food" | "water" | "bed" | "leisure" | "setting";

export interface Need {
  id: NeedId;
  name: string;
  value: number;
  max: number;
  /** Où il en est, et ce qui ferait mieux. */
  hint: string;
}

export interface Comfort {
  needs: Need[];
  /** Météo et rythme de travail, ajoutés à la fin. */
  modifiers: { name: string; value: number }[];
  total: number;
}

export const NEED_NAMES: Readonly<Record<NeedId, string>> = {
  food: "Nourriture",
  water: "Eau",
  bed: "Lit",
  leisure: "Loisirs",
  setting: "Cadre",
};
export const NEED_MAX: Readonly<Record<NeedId, number>> = {
  food: 25,
  water: 15,
  bed: 25,
  leisure: 20,
  setting: SETTING_MAX,
};
const BERRIES_COMFORT = 15;
const ANY_LEISURE = 12;

const LODGING_HINTS: Record<LodgingFit, string> = {
  own: "Il dort dans un abri à son goût.",
  shared: "Il a un lit, mais pas dans l'abri qu'il préfère.",
  daycare: "Il dort à la Pension.",
  dorm: "Il dort au dortoir du Centre Pokémon.",
  none: "Il dort dehors : il manque des lits.",
};

export function comfortOf(
  state: GameState,
  dex: Dex,
  mon: Mon,
  plan: ColonyPlan = colonyPlan(state, dex),
): Comfort {
  const species = dex.get(mon.speciesId);
  const { supply } = state;
  const lodging = plan.lodging.get(mon.uid) ?? { id: null, fit: "none" as const };
  const visit = plan.leisure.get(mon.uid);
  const setting = plan.setting.get(mon.uid) ?? 0;
  const favorite = STRUCTURES[favoriteLeisure(mon)].name;
  const fed = supply.meals + supply.berries;
  const needs: Need[] = [
    {
      id: "food",
      name: NEED_NAMES.food,
      value: NEED_MAX.food * supply.meals + BERRIES_COMFORT * supply.berries,
      max: NEED_MAX.food,
      hint:
        fed < 0.95
          ? "Il ne mange pas à sa faim."
          : supply.meals > 0.95
            ? "Il mange de vrais repas."
            : "Il mange des baies. Un repas de la Cuisine lui ferait plus plaisir.",
    },
    {
      id: "water",
      name: NEED_NAMES.water,
      value: NEED_MAX.water * supply.water,
      max: NEED_MAX.water,
      hint: supply.water < 0.95 ? "Il a soif." : "Il boit à sa soif.",
    },
    {
      id: "bed",
      name: NEED_NAMES.bed,
      value: LODGING[lodging.fit].comfort,
      max: NEED_MAX.bed,
      hint: LODGING_HINTS[lodging.fit],
    },
    {
      id: "leisure",
      name: NEED_NAMES.leisure,
      value: visit ? (visit.favorite ? NEED_MAX.leisure : ANY_LEISURE) : 0,
      max: NEED_MAX.leisure,
      hint: visit
        ? visit.favorite
          ? `Son loisir préféré est tout près : ${favorite}.`
          : `Il a de quoi se distraire, mais il préfère : ${favorite}.`
        : `Rien pour se distraire à moins de ${LEISURE_RANGE} tuiles. Il aimerait : ${favorite}.`,
    },
    {
      id: "setting",
      name: NEED_NAMES.setting,
      value: setting,
      max: NEED_MAX.setting,
      hint:
        setting >= SETTING_MAX
          ? "Son coin est magnifique."
          : setting > 0
            ? "Quelques décors. D'autres sortes embelliraient le coin."
            : "Aucun décor près de son lit ni de son poste.",
    },
  ];
  const modifiers: Comfort["modifiers"] = [];
  const weather = weatherAt(state.lastTick);
  if (species?.types.some((type) => weather.enjoyedBy.includes(type))) {
    modifiers.push({ name: `${weather.name} : il adore ça`, value: 3 });
  } else if (weather.comfort !== 0) {
    modifiers.push({ name: weather.name, value: weather.comfort });
  }
  const pace = PACES[state.pace];
  if (pace.comfort !== 0) {
    modifiers.push({ name: `Rythme ${pace.name.toLowerCase()}`, value: pace.comfort });
  }
  const total =
    needs.reduce((sum, need) => sum + need.value, 0) +
    modifiers.reduce((sum, modifier) => sum + modifier.value, 0);
  return { needs, modifiers, total: Math.max(0, Math.min(100, total)) };
}

/** Points d'humeur gagnés ou perdus par minute, jusqu'à rejoindre le confort. */
export const MOOD_PER_MINUTE = 2;
/** Complicité gagnée par minute chez un Pokémon heureux : 4 par heure. */
export const BOND_PER_MINUTE = 1 / 15;

/** Humeur moyenne des habitants (0 s'il n'y a personne). */
export function averageMood(state: GameState): number {
  const residents = residentsOf(state);
  return residents.length
    ? residents.reduce((sum, mon) => sum + mon.mood, 0) / residents.length
    : 0;
}
