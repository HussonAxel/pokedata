import { fail, type ActionResult } from "./actions";
import { driveOf, PACES, residentsOf, WATER_PER_MINUTE } from "./comfort";
import type { ResourceId } from "./data";
import { gapBetween, levelOf, placedById, type Placed } from "./domain";
import { isAway, type GameState, type Mon } from "./state";
import { storageCap } from "./storage";
import type { Dex, PokemonType, Species } from "./types";
import { weatherAt, type WeatherId } from "./weather";

export const CROP_IDS = ["berry", "squash", "flax", "star"] as const;
export type CropId = (typeof CROP_IDS)[number];
export type Irrigation = "rain" | "safe" | "open";

interface Crop {
  name: string;
  rank: number;
  product: ResourceId;
  yield: number;
  minutes: number;
  /** Eau pour une pousse complète, par temps normal. */
  water: number;
  types: readonly PokemonType[];
}

export const CROPS: Record<CropId, Crop> = {
  berry: {
    name: "Fraisier",
    rank: 1,
    product: "berries",
    yield: 12,
    minutes: 3,
    water: 4,
    types: ["grass", "bug"],
  },
  squash: {
    name: "Courge",
    rank: 2,
    product: "meals",
    yield: 12,
    minutes: 8,
    water: 18,
    types: ["water", "ground"],
  },
  flax: {
    name: "Lin bleu",
    rank: 3,
    product: "fibers",
    yield: 36,
    minutes: 12,
    water: 9,
    types: ["flying", "normal"],
  },
  star: {
    name: "Fleur étoile",
    rank: 4,
    product: "candy",
    yield: 4,
    minutes: 30,
    water: 45,
    types: ["fairy", "psychic"],
  },
};

export interface Garden {
  crop: CropId | null;
  /** Si renseignée, les deux cultures échangent leur place à chaque cueillette. */
  alternate: CropId | null;
  /** La rotation bonifie la récolte suivante, jamais celle qui est déjà en terre. */
  rotated: boolean;
  growth: number;
  irrigation: Irrigation;
}

export const newGarden = (): Garden => ({
  crop: null,
  alternate: null,
  rotated: false,
  growth: 0,
  irrigation: "safe",
});

export const IRRIGATION_RANGE = 5;
export const RESERVE_MINUTES = 3;
/** Le stock protégé suit les besoins des habitants présents et la météo du moment. */
export function waterReserve(state: GameState) {
  const thirst = weatherAt(state.lastTick).thirst;
  return Math.ceil(residentsOf(state).length * WATER_PER_MINUTE * thirst * RESERVE_MINUTES - 1e-9);
}
export const CISTERN_CAPACITY = 120;
export const ROTATION_BONUS = 0.25;
export const GARDEN_LEVEL_BONUS = 0.25;
export const cisternCapacity = (state: GameState, id: string) =>
  CISTERN_CAPACITY * levelOf(state, id);

/** Unités captées par minute. La neige ne remplit pas la cuve. */
export const rainRate = (weather: WeatherId) =>
  weather === "storm" ? 6 : weather === "rain" ? 3 : 0;
export const waterFor = (crop: CropId, weather: WeatherId) =>
  rainRate(weather) ? 0 : CROPS[crop].water * (weather === "drought" ? 1.5 : 1);

export const nearbyWaterworks = (state: GameState, source: Placed) =>
  state.domain.placed
    .filter(
      (other) =>
        other.kind === (source.kind === "garden" ? "cistern" : "garden") &&
        gapBetween(source, other) <= IRRIGATION_RANGE,
    )
    .sort((a, b) => gapBetween(source, a) - gapBetween(source, b));

export function gardenYield(state: GameState, id: string) {
  const bed = state.gardens[id];
  if (!bed?.crop) return 0;
  const bonus = GARDEN_LEVEL_BONUS * (levelOf(state, id) - 1) + (bed.rotated ? ROTATION_BONUS : 0);
  return Math.round(CROPS[bed.crop].yield * (1 + bonus));
}

export function gardeningBonus(state: GameState, crop: CropId, mon: Mon, species: Species) {
  const match = species.types.some((type) => CROPS[crop].types.includes(type));
  return (match ? 0.5 : 0.2) * driveOf(mon) * PACES[state.pace].production;
}

export const gardenerOf = (state: GameState, id: string) =>
  state.mons.find((mon) => mon.job === id && !mon.boxed && !isAway(state, mon.uid));

/** Première culture ou alternance. Rechoisir la culture en terre annule l'alternance. */
export function sow(state: GameState, id: string, crop: CropId): ActionResult {
  if (!state.gardens[id]) return fail("Potager introuvable.");
  if (!CROP_IDS.includes(crop) || state.rank < CROPS[crop].rank)
    return fail("Cette semence n'est pas encore disponible.");
  const next = structuredClone(state);
  const bed = next.gardens[id]!;
  if (bed.crop) bed.alternate = bed.crop === crop ? null : crop;
  else bed.crop = crop;
  return { ok: true, state: next };
}

export function irrigate(state: GameState, id: string, mode: Irrigation): ActionResult {
  if (!state.gardens[id] || !["rain", "safe", "open"].includes(mode))
    return fail("Arrosage impossible.");
  const next = structuredClone(state);
  next.gardens[id]!.irrigation = mode;
  return { ok: true, state: next };
}

/** Transvaser ne crée pas d'eau, même avec une réserve déjà au-dessus de sa capacité. */
export function transferWater(
  state: GameState,
  id: string,
  direction: "fill" | "drain",
): ActionResult<{ amount: number }> {
  const stock = state.cisterns[id];
  if (stock === undefined || placedById(state, id)?.kind !== "cistern")
    return fail("Citerne introuvable.");
  const amount = Math.floor(
    direction === "fill"
      ? Math.min(50, state.resources.water, cisternCapacity(state, id) - stock)
      : Math.min(50, stock, storageCap(state, "water") - state.resources.water),
  );
  if (amount < 1) return fail("Il manque de l'eau ou de la place.");
  const next = structuredClone(state);
  const delta = direction === "fill" ? amount : -amount;
  next.cisterns[id] = stock + delta;
  next.resources.water -= delta;
  return { ok: true, state: next, amount };
}

function hasRoom(state: GameState, id: string) {
  const crop = state.gardens[id]?.crop;
  if (!crop) return false;
  const product = CROPS[crop].product;
  return state.resources[product] + gardenYield(state, id) <= storageCap(state, product);
}

function collect(state: GameState, id: string) {
  const bed = state.gardens[id]!;
  const product = CROPS[bed.crop!].product;
  const amount = gardenYield(state, id);
  state.resources[product] += amount;
  bed.growth = 0;
  bed.rotated = !!bed.alternate;
  if (bed.alternate) [bed.crop, bed.alternate] = [bed.alternate, bed.crop];
  return { product, amount };
}

export function harvest(
  state: GameState,
  id: string,
): ActionResult<{ product: ResourceId; amount: number }> {
  const bed = state.gardens[id];
  if (!bed?.crop || bed.growth < 1) return fail("La récolte n'est pas mûre.");
  if (!hasRoom(state, id)) return fail("Libère de la place dans la réserve pour toute la récolte.");
  const next = structuredClone(state);
  return { ok: true, state: next, ...collect(next, id) };
}

const usableStock = (state: GameState, bed: Garden) =>
  state.protectWater || bed.irrigation === "rain"
    ? 0
    : Math.max(0, state.resources.water - (bed.irrigation === "safe" ? waterReserve(state) : 0));

export function gardenStatus(state: GameState, id: string) {
  const bed = state.gardens[id];
  if (!bed?.crop) return "empty";
  if (bed.growth >= 1) return hasRoom(state, id) ? "ready" : "full";
  if (rainRate(weatherAt(state.lastTick).id)) return "rain";
  const plot = placedById(state, id);
  if (plot && nearbyWaterworks(state, plot).some((tank) => state.cisterns[tank.id]! > 0))
    return "tank";
  return usableStock(state, bed) > 0 ? "stock" : "dry";
}

/** Part de la croissance demandée qui a pu être arrosée. Les habitants ont déjà bu. */
function water(state: GameState, bed: Garden, tanks: Placed[], need: number) {
  if (need <= 0) return 1;
  let left = need;
  for (const tank of tanks) {
    const stock = state.cisterns[tank.id] ?? 0;
    const take = Math.min(stock, left);
    state.cisterns[tank.id] = stock - take;
    left -= take;
    if (left <= 0) return 1;
  }
  const extra = Math.min(usableStock(state, bed), left);
  state.resources.water -= extra;
  return Math.max(0, 1 - (left - extra) / need);
}

/** Les connexions et les postes sont fixes pendant un rattrapage. */
export function irrigationPlan(state: GameState) {
  return state.domain.placed
    .filter((plot) => plot.kind === "garden")
    .map((plot) => ({
      id: plot.id,
      tanks: nearbyWaterworks(state, plot),
      gardener: gardenerOf(state, plot.id),
    }));
}

export function growGardens(
  state: GameState,
  dex: Dex,
  seconds: number,
  plan: ReturnType<typeof irrigationPlan>,
  worked: Map<string, number>,
  gained: Partial<Record<ResourceId, number>>,
) {
  const weather = weatherAt(state.lastTick).id;
  const rain = rainRate(weather);
  if (rain) {
    for (const [id, stock] of Object.entries(state.cisterns)) {
      state.cisterns[id] = Math.min(cisternCapacity(state, id), stock + (rain * seconds) / 60);
    }
  }
  for (const { id, tanks, gardener } of plan) {
    const bed = state.gardens[id];
    if (!bed?.crop) continue;
    const species = gardener && dex.get(gardener.speciesId);
    const active = (worked.get(id) ?? 0) / seconds;
    let left = seconds;
    // Une cueillette peut changer la semence, son affinité et son besoin en eau au milieu d'un pas.
    while (left > 1e-8 && bed.crop) {
      const rate =
        (1 +
          (gardener && species ? active * gardeningBonus(state, bed.crop, gardener, species) : 0)) /
        (60 * CROPS[bed.crop].minutes);
      const growth = Math.min(1 - bed.growth, rate * left);
      const share = water(state, bed, tanks, growth * waterFor(bed.crop, weather));
      bed.growth = Math.min(1, bed.growth + growth * share);
      if (bed.growth < 1 - 1e-9) break;
      bed.growth = 1;
      if (!gardener || !hasRoom(state, id)) break;
      const { amount, product } = collect(state, id);
      gained[product] = (gained[product] ?? 0) + amount;
      left -= growth / rate;
    }
  }
}
