import { fail, type ActionResult } from "./actions";
import { PACES, freeBeds, type PaceId } from "./comfort";
import { levelOf, productionKind, structureKind } from "./domain";
import { isAway, orderOf, type GameState, type Order } from "./state";
import { homeBeds, STRUCTURES } from "./structures";

/*
 * Prendre soin du foyer : qui y vit, qui reste dans le PC, une caresse de temps en temps,
 * et les consignes de travail.
 */

const find = (state: GameState, uid: number) => state.mons.find((mon) => mon.uid === uid);

/** Range un habitant dans le PC : il libère son lit et son poste. */
export function boxMon(state: GameState, uid: number): ActionResult {
  const mon = find(state, uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  if (mon.boxed) return { ok: true, state };
  if (isAway(state, uid)) return fail("Ce Pokémon est occupé ailleurs : attends son retour.");
  const next = structuredClone(state);
  Object.assign(find(next, uid)!, { boxed: true, job: null, home: null });
  return { ok: true, state: next };
}

/** Fait venir un Pokémon du PC : il lui faut un lit. */
export function inviteMon(state: GameState, uid: number): ActionResult {
  const mon = find(state, uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  if (!mon.boxed) return { ok: true, state };
  if (freeBeds(state) <= 0) {
    return fail("Plus de lit libre. Construis un abri, agrandis-en un, ou range un habitant.");
  }
  const next = structuredClone(state);
  find(next, uid)!.boxed = false;
  return { ok: true, state: next };
}

/** Chaque réservation est prioritaire sur les lits attribués automatiquement. */
export function reserveBed(state: GameState, uid: number, home: string | null): ActionResult {
  const mon = find(state, uid);
  if (!mon || mon.boxed || isAway(state, uid)) return fail("Ce Pokémon doit être au foyer.");
  if (mon.home === home) return { ok: true, state };
  if (home !== null) {
    const kind = structureKind(state, home);
    if (!kind || STRUCTURES[kind].category !== "home") return fail("Choisis un abri.");
    const taken = state.mons.filter((resident) => resident.home === home).length;
    if (taken >= homeBeds(levelOf(state, home))) return fail("Tous les lits sont réservés.");
  }
  const next = structuredClone(state);
  find(next, uid)!.home = home;
  return { ok: true, state: next };
}

/** Temps entre deux caresses. */
export const PET_COOLDOWN_MS = 20 * 60 * 1000;
export const PET_MOOD = 8;
export const PET_BOND = 2;

/** Temps à attendre avant de pouvoir caresser un Pokémon, en millisecondes. */
export const petDelay = (state: GameState, mon: { petAt: number }) =>
  Math.max(0, mon.petAt + PET_COOLDOWN_MS - state.lastTick);

export function petMon(state: GameState, uid: number): ActionResult {
  const mon = find(state, uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  if (mon.boxed) return fail("Fais-le d'abord venir au foyer.");
  if (petDelay(state, mon) > 0)
    return fail("Il vient d'avoir sa caresse. Reviens un peu plus tard.");
  const next = structuredClone(state);
  const target = find(next, uid)!;
  target.mood = Math.min(100, target.mood + PET_MOOD);
  target.bond = Math.min(100, target.bond + PET_BOND);
  target.petAt = state.lastTick;
  return { ok: true, state: next };
}

export function setPace(state: GameState, pace: PaceId): ActionResult {
  return setWorkPlan(state, pace, state.protectWater);
}

/** Valide les deux consignes essayées en prévision sans appliquer les stocks simulés. */
export function setWorkPlan(state: GameState, pace: PaceId, protectWater: boolean): ActionResult {
  if (!PACES[pace]) return fail("Rythme inconnu.");
  const next = structuredClone(state);
  next.pace = pace;
  next.protectWater = protectWater;
  return { ok: true, state: next };
}

/** Change les consignes d'un bâtiment de production. */
export function setOrder(state: GameState, building: string, change: Partial<Order>): ActionResult {
  if (!productionKind(state, building)) return fail("Ce bâtiment ne produit rien.");
  const order = { ...orderOf(state, building), ...change };
  if (order.priority < 0 || order.priority > 2 || order.reserve < 0) {
    return fail("Consigne invalide.");
  }
  const next = structuredClone(state);
  next.orders[building] = order;
  return { ok: true, state: next };
}
