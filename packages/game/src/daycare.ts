import { fail, type ActionResult } from "./actions";
import { freeBeds } from "./comfort";
import { weeklyEvent } from "./events";
import { nextRandom } from "./random";
import { isAway, newMon, register, type Egg, type GameState, type Mon } from "./state";
import { NATURES, SHINY_CHANCE } from "./traits";
import type { Dex, Species } from "./types";

/*
 * La Pension, sur le terrain à bâtir. Deux Pokémon d'un même groupe d'œufs (ou un
 * Pokémon et Métamorph) y pondent un œuf toutes les 15 minutes. L'œuf éclot 10 minutes
 * plus tard en la forme de base de la lignée : c'est le seul moyen d'obtenir certains
 * bébés, et de multiplier les natures et les talents d'une espèce.
 */

export const EGG_SECONDS = 15 * 60;
export const HATCH_SECONDS = 10 * 60;
export const MAX_EGGS = 3;
export const HATCH_LEVEL = 1;

const NO_EGGS = "no-eggs";
const DITTO = "ditto";

const groupsOf = (species: Species | undefined) => species?.eggGroups ?? [];

/** Les deux Pokémon peuvent-ils avoir un œuf ensemble ? */
export function canBreed(a: Species | undefined, b: Species | undefined): boolean {
  if (!a || !b) return false;
  const ga = groupsOf(a);
  const gb = groupsOf(b);
  if (ga.length === 0 || gb.length === 0) return false;
  if (ga.includes(NO_EGGS) || gb.includes(NO_EGGS)) return false;
  const dittoA = ga.includes(DITTO);
  const dittoB = gb.includes(DITTO);
  if (dittoA && dittoB) return false;
  if (dittoA || dittoB) return true;
  return ga.some((group) => gb.includes(group));
}

/** Forme de base de la lignée (Pichu pour Raichu). */
export function baseForm(dex: Dex, speciesId: number): Species | undefined {
  let current = dex.get(speciesId);
  for (let guard = 0; current?.evolvesFrom != null && guard < 10; guard++) {
    current = dex.get(current.evolvesFrom) ?? current;
  }
  return current;
}

const parentsOf = (state: GameState) =>
  state.daycare.parents
    .map((uid) => state.mons.find((mon) => mon.uid === uid))
    .filter((mon): mon is Mon => !!mon);

export function daycareCompatible(state: GameState, dex: Dex): boolean {
  const [a, b] = parentsOf(state);
  return !!a && !!b && canBreed(dex.get(a.speciesId), dex.get(b.speciesId));
}

/** Pond un œuf, en place : espèce, nature et talent tirés des parents. */
function layEgg(state: GameState, dex: Dex) {
  const parents = parentsOf(state);
  const breeders = parents.filter((mon) => !groupsOf(dex.get(mon.speciesId)).includes(DITTO));
  const mother = breeders[Math.floor(nextRandom(state) * breeders.length)] ?? parents[0];
  if (!mother) return;
  const species = baseForm(dex, mother.speciesId);
  if (!species) return;
  // La nature d'un parent passe une fois sur deux ; le talent suit la mère.
  const inherited = parents[Math.floor(nextRandom(state) * parents.length)];
  const nature =
    nextRandom(state) < 0.5 && inherited
      ? inherited.nature
      : NATURES[Math.floor(nextRandom(state) * NATURES.length)]!.id;
  const shiny = nextRandom(state) < SHINY_CHANCE * (weeklyEvent(state.lastTick).shiny ?? 1);
  state.daycare.eggs.push({
    id: state.daycare.nextEggId++,
    speciesId: species.id,
    nature,
    abilitySlot: mother.abilitySlot,
    shiny,
    hatch: HATCH_SECONDS,
  });
}

/** Avance la Pension de `seconds` secondes, en place. */
export function advanceDaycare(state: GameState, dex: Dex, seconds: number) {
  for (const egg of state.daycare.eggs) egg.hatch = Math.max(0, egg.hatch - seconds);
  if (!daycareCompatible(state, dex)) {
    state.daycare.progress = 0;
    return;
  }
  state.daycare.progress += seconds;
  while (state.daycare.progress >= EGG_SECONDS && state.daycare.eggs.length < MAX_EGGS) {
    state.daycare.progress -= EGG_SECONDS;
    const count = state.daycare.eggs.length;
    layEgg(state, dex);
    // Le reste du compteur est le temps écoulé depuis la ponte : l'œuf a déjà couvé.
    const egg = state.daycare.eggs[count];
    if (egg) egg.hatch = Math.max(0, HATCH_SECONDS - state.daycare.progress);
  }
  // Pension pleine : le compteur attend qu'on ramasse un œuf.
  if (state.daycare.eggs.length >= MAX_EGGS) {
    state.daycare.progress = Math.min(state.daycare.progress, EGG_SECONDS);
  }
}

export function depositParent(state: GameState, dex: Dex, uid: number): ActionResult {
  const mon = state.mons.find((candidate) => candidate.uid === uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  if (state.daycare.parents.includes(uid)) return { ok: true, state };
  if (isAway(state, uid)) return fail("Ce Pokémon est déjà occupé ailleurs.");
  if (state.daycare.parents.length >= 2)
    return fail("La Pension accueille deux Pokémon à la fois.");
  if (groupsOf(dex.get(mon.speciesId)).includes(NO_EGGS)) {
    return fail("Ce Pokémon ne peut pas avoir d'œuf.");
  }
  const next = structuredClone(state);
  Object.assign(
    next.mons.find((candidate) => candidate.uid === uid)!,
    { job: null, home: null },
  );
  next.daycare.parents.push(uid);
  next.daycare.progress = 0;
  return { ok: true, state: next };
}

export function withdrawParent(state: GameState, uid: number): ActionResult {
  if (!state.daycare.parents.includes(uid)) return fail("Ce Pokémon n'est pas à la Pension.");
  const next = structuredClone(state);
  next.daycare.parents = next.daycare.parents.filter((entry) => entry !== uid);
  next.daycare.progress = 0;
  // Son lit a pu être pris entre-temps : il attend alors dans le PC.
  const mon = next.mons.find((candidate) => candidate.uid === uid);
  if (mon && !mon.boxed && freeBeds(next) < 0) mon.boxed = true;
  return { ok: true, state: next };
}

/** Fait éclore un œuf prêt : le bébé rejoint la boîte. */
export function hatchEgg(
  state: GameState,
  dex: Dex,
  eggId: number,
): ActionResult<{ mon: Mon; isNew: boolean }> {
  const egg = state.daycare.eggs.find((entry: Egg) => entry.id === eggId);
  if (!egg) return fail("Cet œuf n'existe plus.");
  if (egg.hatch > 0) return fail("L'œuf n'est pas encore prêt à éclore.");
  if (!dex.get(egg.speciesId)) return fail("Espèce inconnue.");
  const next = structuredClone(state);
  next.daycare.eggs = next.daycare.eggs.filter((entry) => entry.id !== eggId);
  const isNew = !next.caught.includes(egg.speciesId);
  const mon = newMon(next.nextUid, egg.speciesId, HATCH_LEVEL, {
    nature: egg.nature,
    abilitySlot: egg.abilitySlot,
    shiny: egg.shiny,
  });
  mon.boxed = freeBeds(next) <= 0;
  next.nextUid += 1;
  next.mons.push(mon);
  register(next, egg.speciesId, true);
  return { ok: true, state: next, mon, isNew };
}
