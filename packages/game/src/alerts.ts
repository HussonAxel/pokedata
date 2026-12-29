import {
  averageMood,
  bedsOf,
  bedsTaken,
  freeBeds,
  residentsOf,
  type ColonyPlan,
  colonyPlan,
} from "./comfort";
import { BUILDINGS, RESOURCES, type BuildingId, type ResourceId } from "./data";
import { placedName, productionPlaced } from "./domain";
import { CROPS, gardenStatus } from "./garden";
import { canRankUp } from "./foyer-ranks";
import { buildingStatus, missingInput, netRates, type Gains } from "./simulation";
import type { GameState } from "./state";
import { capacityOf } from "./storage";
import { STRUCTURES, isStructure } from "./structures";
import type { Dex } from "./types";
import { forecast } from "./weather";

/*
 * Ce qui demande l'attention du joueur, du plus urgent au moins urgent. Chaque alerte dit
 * ce qui se passe, ce qu'on peut y faire, et où aller.
 */

export type AlertTarget =
  | { kind: "building"; id: string }
  | { kind: "roster" }
  | { kind: "build"; category: "home" | "storage" | "leisure" | "decor" | "production" }
  | { kind: "rank" };

export interface Alert {
  id: string;
  level: "danger" | "warning" | "info";
  title: string;
  detail: string;
  target?: AlertTarget;
}

const minutes = (value: number) =>
  value < 60 ? `${Math.max(1, Math.round(value))} min` : `${Math.floor(value / 60)} h`;

/** Temps avant qu'une réserve soit vide, en minutes ; infini si elle ne baisse pas. */
export function minutesLeft(state: GameState, rates: Gains, resource: ResourceId): number {
  const rate = rates[resource] ?? 0;
  return rate >= -1e-9 ? Number.POSITIVE_INFINITY : state.resources[resource] / -rate / 60;
}

const LEVELS = { danger: 0, warning: 1, info: 2 } as const;

export function alertsOf(
  state: GameState,
  dex: Dex,
  rates: Gains = netRates(state, dex),
  plan: ColonyPlan = colonyPlan(state, dex),
): Alert[] {
  const alerts: Alert[] = [];
  const placed = state.domain.placed;
  const { supply } = state;

  if (supply.meals + supply.berries < 0.95) {
    alerts.push({
      id: "hungry",
      level: "danger",
      title: "Tes Pokémon ont faim",
      detail: "Mets du monde au Verger, ou range quelques habitants dans le PC.",
      target: { kind: "building", id: "orchard" },
    });
  } else {
    const left = minutesLeft(state, rates, "berries");
    if (left < 60) {
      alerts.push({
        id: "berries",
        level: "warning",
        title: `Plus de baies dans ${minutes(left)}`,
        detail: "Le foyer en mange plus qu'il n'en cueille.",
        target: { kind: "building", id: "orchard" },
      });
    }
  }
  if (supply.water < 0.95) {
    alerts.push({
      id: "thirsty",
      level: "danger",
      title: "Tes Pokémon ont soif",
      detail: "Mets du monde à la Source.",
      target: { kind: "building", id: "spring" },
    });
  } else {
    const left = minutesLeft(state, rates, "water");
    if (left < 60) {
      alerts.push({
        id: "water",
        level: "warning",
        title: `Plus d'eau dans ${minutes(left)}`,
        detail: "La consommation dépasse la production.",
        target: { kind: "building", id: "spring" },
      });
    }
  }

  const homeless = [...plan.lodging.values()].filter((entry) => entry.fit === "none").length;
  if (homeless > 0) {
    alerts.push({
      id: "homeless",
      level: "danger",
      title: homeless > 1 ? `${homeless} Pokémon dorment dehors` : "Un Pokémon dort dehors",
      detail: "Construis un abri, ou agrandis-en un.",
      target: { kind: "build", category: "home" },
    });
  }

  const next = forecast(state.lastTick, 2)[1]!;
  if (next.weather.id === "drought") {
    alerts.push({
      id: "drought",
      level: "warning",
      title: `Sécheresse dans ${minutes((next.from - state.lastTick) / 60_000)}`,
      detail: "La Source donnera presque trois fois moins : fais des réserves d'eau.",
      target: { kind: "building", id: "spring" },
    });
  }

  for (const [id, bed] of Object.entries(state.gardens)) {
    const status = gardenStatus(state, id);
    if (!bed.crop || (status !== "ready" && status !== "dry" && status !== "full")) continue;
    const crop = CROPS[bed.crop];
    alerts.push({
      id: `garden-${id}`,
      level: status === "dry" ? "warning" : "info",
      title: `${crop.name} · ${status === "ready" ? "récolte prête" : status === "dry" ? "terre sèche" : "réserve pleine"}`,
      detail:
        status === "ready"
          ? "Ramasse la récolte ou affecte un jardinier."
          : status === "dry"
            ? "Vérifie l’arrosage ou remplis une citerne à proximité."
            : `Fais de la place pour les ${RESOURCES[crop.product].name.toLowerCase()}.`,
      target: { kind: "building", id },
    });
  }

  const full: ResourceId[] = [];
  for (const entry of productionPlaced(state)) {
    const status = buildingStatus(state, entry.id);
    const name = placedName(state, entry.id);
    const target = { kind: "building" as const, id: entry.id };
    if (status === "full") {
      const product = BUILDINGS[entry.kind as BuildingId].produces;
      if (!full.includes(product)) full.push(product);
    } else if (status === "empty") {
      alerts.push({
        id: `empty-${entry.id}`,
        level: "info",
        title: `Personne ne travaille : ${name}`,
        detail: "Un poste vide ne produit rien.",
        target,
      });
    } else if (status === "starved") {
      const input = missingInput(state, entry.id);
      alerts.push({
        id: `starved-${entry.id}`,
        level: "warning",
        title: `${name} : manque de ${input ? RESOURCES[input].name.toLowerCase() : "matière"}`,
        detail: "La production tourne au ralenti.",
        target,
      });
    }
  }
  if (full.length > 0) {
    const names = full.map((id) => RESOURCES[id].name.toLowerCase()).join(", ");
    alerts.push({
      id: "full",
      level: "warning",
      title: `Réserve pleine : ${names}`,
      detail: `La limite est de ${capacityOf(state)}. Dépense, ou construis un entrepôt.`,
      target: { kind: "build", category: "storage" },
    });
  }

  for (const id of plan.closed) {
    const entry = placed.find((candidate) => candidate.id === id);
    if (!entry || !isStructure(entry.kind)) continue;
    const missing = Object.keys(STRUCTURES[entry.kind].upkeep ?? {})
      .filter((resource) => state.resources[resource as ResourceId] <= 0)
      .map((resource) => RESOURCES[resource as ResourceId].name.toLowerCase());
    alerts.push({
      id: `closed-${id}`,
      level: "warning",
      title: `${placedName(state, id)} : fermé`,
      detail: `Il manque ${missing.join(" et ")} pour le faire tourner.`,
      target: { kind: "building", id },
    });
  }

  const residents = residentsOf(state);
  if (residents.length > 0 && averageMood(state) < 40) {
    alerts.push({
      id: "gloomy",
      level: "warning",
      title: "Le moral est bas",
      detail: "Sous 40 d'humeur, on travaille moins vite. Regarde ce qui manque au confort.",
      target: { kind: "roster" },
    });
  }

  const ready = state.daycare.eggs.filter((egg) => egg.hatch <= 0).length;
  if (ready > 0) {
    alerts.push({
      id: "eggs",
      level: "info",
      title: ready > 1 ? `${ready} œufs vont éclore` : "Un œuf va éclore",
      detail: "Passe à la Pension.",
      target: { kind: "building", id: "daycare" },
    });
  }
  const boxed = state.mons.filter((mon) => mon.boxed).length;
  const free = freeBeds(state);
  if (free > 0 && boxed > 0) {
    alerts.push({
      id: "beds",
      level: "info",
      title: free > 1 ? `${free} lits libres` : "1 lit libre",
      detail: `${bedsTaken(state)} habitants pour ${bedsOf(state)} lits. Fais venir quelqu'un du PC.`,
      target: { kind: "roster" },
    });
  }
  if (canRankUp(state)) {
    alerts.push({
      id: "rank",
      level: "info",
      title: "Le foyer peut passer au palier suivant",
      detail: "Tous les objectifs sont atteints.",
      target: { kind: "rank" },
    });
  }
  return alerts.sort((a, b) => LEVELS[a.level] - LEVELS[b.level]);
}
