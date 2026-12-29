import { OFFLINE_CAP_SECONDS, type ResourceId } from "./data";
import { advanceInPlace } from "./simulation";
import type { GameState } from "./state";
import type { Dex } from "./types";

/** Une copie de la partie avance sans jamais modifier la graine ni les choix du joueur. */
export function stockOutlook(state: GameState, dex: Dex) {
  const next = structuredClone(state);
  const sample = (snapshot: GameState) => ({
    time: snapshot.lastTick,
    stocks: { ...snapshot.resources },
  });
  const samples = [sample(next)];
  let thirsty: number | null = null;
  let hungry: number | null = null;
  const gained = advanceInPlace(next, dex, OFFLINE_CAP_SECONDS, (snapshot) => {
    samples.push(sample(snapshot));
    if (snapshot.supply.water < 0.95) thirsty ??= snapshot.lastTick;
    if (snapshot.supply.meals + snapshot.supply.berries < 0.95) hungry ??= snapshot.lastTick;
  });
  const summary = (resource: ResourceId) => {
    const start = state.resources[resource];
    const end = next.resources[resource];
    const produced = gained[resource] ?? 0;
    const low = samples.reduce((a, b) => (a.stocks[resource] <= b.stocks[resource] ? a : b));
    return {
      start,
      end,
      produced,
      used: Math.max(0, start + produced - end),
      low: low.stocks[resource],
      lowAt: low.time,
    };
  };
  return { samples, thirsty, hungry, summary };
}
