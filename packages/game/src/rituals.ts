import { canPay, fail, pay, type ActionResult } from "./actions";
import { REGIONS, type Cost } from "./data";
import { KEY_ITEMS } from "./missions";
import { baseStatTotal } from "./levels";
import { legendLevel } from "./run";
import type { GameState } from "./state";
import { TYPE_NAMES, type Dex, type Species } from "./types";

/*
 * Rituels des légendaires (V3). Aucun légendaire n'apparaît au hasard : chacun
 * demande un seuil de Pokédex dans sa région, des Pokémon de son type et un Pokémon
 * assez entraîné, puis une offrande. Le rituel accompli, il remplace le gardien de sa
 * région à la prochaine expédition. Les formes évoluées (Solgaleo…) s'obtiennent en
 * faisant évoluer la forme de base, comme les autres Pokémon.
 */

/** Pokémon du type du légendaire à rassembler au foyer. */
export const TYPE_FOLLOWERS = 3;

export interface RitualRequirement {
  label: string;
  current: number;
  target: number;
  met: boolean;
}

export type RitualStatus = "locked" | "ready" | "summoned" | "caught";

interface LegendSpecial {
  /** Ce que racontent les jeux, en une phrase. */
  lore: string;
  /** Objets clés à posséder (missions spéciales). */
  items?: string[];
  /** Espèces à posséder toutes. */
  allOf?: number[];
  /** Au moins une de ces espèces. */
  anyOf?: number[];
  /** Gardiens vaincus dans une région. */
  clears?: { region: number; count: number };
  /** Espèces capturées en tout, toutes régions confondues. */
  caughtTotal?: number;
}

/** Conditions des légendaires et fabuleux iconiques, reprises des événements des jeux. */
export const LEGEND_SPECIALS: Readonly<Record<number, LegendSpecial>> = {
  150: {
    lore: "La Grotte Azurée ne s'ouvre qu'aux dresseurs qui ont vaincu plusieurs fois la Ligue de Kanto.",
    clears: { region: 1, count: 3 },
  },
  151: {
    lore: "Une vieille carte marine mène à l'île Lointaine, où Mew joue dans les herbes.",
    items: ["old-sea-map"],
  },
  249: {
    lore: "L'Argent'Plume appelle le gardien des mers aux îles Tourbillon.",
    items: ["silver-wing"],
  },
  250: {
    lore: "L'Arcenci'Plume fait descendre Ho-Oh au sommet de la Tour Carillon.",
    items: ["rainbow-wing"],
  },
  251: {
    lore: "La GS Ball, posée sur l'autel du bois aux Chênes, réveille le gardien de la forêt.",
    items: ["gs-ball"],
  },
  377: {
    lore: "Le message en braille de la grotte Emmurée demande Relicanth et Wailord.",
    allOf: [369, 321],
  },
  378: {
    lore: "Le message en braille de la grotte Emmurée demande Relicanth et Wailord.",
    allOf: [369, 321],
  },
  379: {
    lore: "Le message en braille de la grotte Emmurée demande Relicanth et Wailord.",
    allOf: [369, 321],
  },
  380: { lore: "Le Passe Éon ouvre la traversée vers l'île du Sud.", items: ["eon-ticket"] },
  381: { lore: "Le Passe Éon ouvre la traversée vers l'île du Sud.", items: ["eon-ticket"] },
  382: { lore: "L'Orbe Bleu éveille le maître des océans.", items: ["blue-orb"] },
  383: { lore: "L'Orbe Rouge éveille le maître des continents.", items: ["red-orb"] },
  384: {
    lore: "Rayquaza ne descend du pilier Céleste que pour apaiser Groudon et Kyogre.",
    items: ["jade-orb"],
    allOf: [382, 383],
  },
  385: {
    lore: "Jirachi s'éveille une semaine tous les mille ans, quand passe l'étoile du vœu.",
    items: ["wishing-star"],
  },
  386: { lore: "Deoxys est arrivé sur une météorite.", items: ["meteorite"] },
  485: {
    lore: "Heatran sommeille sous l'île de Fer, réveillé par la Pierre Magma.",
    items: ["magma-stone"],
  },
  486: { lore: "Regigigas ne bouge qu'en présence des trois Regi.", allOf: [377, 378, 379] },
  487: {
    lore: "Giratina surgit du Monde Distorsion quand Dialga et Palkia s'affrontent.",
    allOf: [483, 484],
  },
  488: { lore: "La Lunaile chasse les cauchemars et attire Cresselia.", items: ["lunar-wing"] },
  489: { lore: "Phione naît d'un œuf de Manaphy confié à Métamorph.", allOf: [490, 132] },
  491: {
    lore: "La Carte Membre de l'hôtel de Joliberges mène à l'île Nouvellune.",
    items: ["member-card"],
  },
  492: {
    lore: "La lettre du Prof. Chen invite au Champ Floral les dresseurs au Pokédex bien rempli.",
    items: ["oaks-letter"],
    caughtTotal: 300,
  },
  493: {
    lore: "La Flûte Azur ouvre le Hall Originel à qui a rencontré Dialga, Palkia et Giratina.",
    items: ["azure-flute"],
    allOf: [483, 484, 487],
  },
  494: {
    lore: "Le Passe Liberté conduit à l'île Liberté, où Victini attend.",
    items: ["liberty-pass"],
  },
  645: {
    lore: "Démétéros apparaît au sanctuaire de l'Abondance devant Boréas et Fulguris.",
    allOf: [641, 642],
  },
  646: {
    lore: "Kyurem répond au Pointeau ADN de qui détient la vérité ou l'idéal.",
    items: ["dna-splicers"],
    anyOf: [643, 644],
  },
  647: {
    lore: "Keldeo rejoint ses maîtres, les trois Épées de la Justice.",
    allOf: [638, 639, 640],
  },
  649: {
    lore: "Genesect est un ancien Pokémon Insecte ramené à la vie, comme Kabutops.",
    allOf: [141],
  },
  718: {
    lore: "Le Zygarde Cube rassemble les cellules éparpillées dans Kalos.",
    items: ["zygarde-cube"],
  },
  719: { lore: "Diancie est née d'une mutation de Strassie.", allOf: [703] },
  720: { lore: "Le Vase Scellé retient le pouvoir de Hoopa.", items: ["prison-bottle"] },
  789: { lore: "La Flûte Lune est jouée au rite qui appelle Cosmog.", items: ["moon-flute"] },
  800: { lore: "Necrozma cherche la lumière de Solgaleo ou de Lunala.", anyOf: [791, 792] },
  888: {
    lore: "L'Épée Rouillée de la forêt brumeuse de Galar appelle Zacian.",
    items: ["rusted-sword"],
  },
  889: {
    lore: "Le Bouclier Rouillé de la forêt brumeuse de Galar appelle Zamazenta.",
    items: ["rusted-shield"],
  },
  890: {
    lore: "Éthernatos se réveille quand Galar a vu ses héros et deux victoires sur la Ligue.",
    anyOf: [888, 889],
    clears: { region: 8, count: 2 },
  },
  891: { lore: "Kubfu s'entraîne à la tour des Ténèbres.", items: ["scroll-of-darkness"] },
  894: {
    lore: "Regieleki se montre aux dresseurs qui ont réuni les trois Regi.",
    allOf: [377, 378, 379],
  },
  895: {
    lore: "Regidrago se montre aux dresseurs qui ont réuni les trois Regi.",
    allOf: [377, 378, 379],
  },
  898: {
    lore: "Les Rênes de l'Unité rendent sa couronne au roi de la Couronne.",
    items: ["reins-of-unity"],
  },
  1025: {
    lore: "Pêchaminus mène les trois Loyaux : Félicanis, Fortusimia et Favianos.",
    allOf: [1014, 1015, 1016],
  },
};

export interface Ritual {
  species: Species;
  /** Histoire du légendaire, pour les iconiques. */
  lore?: string;
  /** Fabuleux : il faut toute la région, légendaires exceptés. */
  mythical: boolean;
  /** Niveau du légendaire quand il apparaît en gardien. */
  level: number;
  cost: Cost;
  requirements: RitualRequirement[];
  status: RitualStatus;
}

const ritualCache = new WeakMap<Dex, Map<number, Species[]>>();

/** Formes de base légendaires d'une région, de la plus faible à la plus forte. */
export function regionLegends(dex: Dex, region: number): Species[] {
  let byRegion = ritualCache.get(dex);
  if (!byRegion) {
    byRegion = new Map();
    for (const species of dex.values()) {
      if (!species.legendary || species.evolvesFrom !== null) continue;
      const list = byRegion.get(species.generation) ?? [];
      list.push(species);
      byRegion.set(species.generation, list);
    }
    for (const list of byRegion.values()) {
      list.sort((a, b) => baseStatTotal(a) - baseStatTotal(b) || a.id - b.id);
    }
    ritualCache.set(dex, byRegion);
  }
  return byRegion.get(region) ?? [];
}

export function ritualFor(state: GameState, dex: Dex, species: Species): Ritual {
  const region = species.generation;
  const legends = regionLegends(dex, region);
  const rank = Math.max(
    0,
    legends.findIndex((entry) => entry.id === species.id),
  );
  const mythical = !!species.mythical;
  const level = legendLevel(region);

  const regional = [...dex.values()].filter(
    (entry) => entry.generation === region && !entry.legendary,
  );
  const caught = new Set(state.caught);
  const regionalCaught = regional.filter((entry) => caught.has(entry.id)).length;
  const share = mythical ? 1 : 0.3 + (0.6 * rank) / Math.max(1, legends.length - 1);
  const dexTarget = Math.ceil(regional.length * share);

  const [primary] = species.types;
  const followers = state.mons.filter((mon) =>
    primary ? dex.get(mon.speciesId)?.types.includes(primary) : false,
  ).length;
  const strongest = state.mons.reduce((best, mon) => Math.max(best, mon.level), 0);
  const levelTarget = Math.max(10, level - 5);

  const requirements: RitualRequirement[] = [
    {
      label: `Pokémon de la région capturés`,
      current: regionalCaught,
      target: dexTarget,
      met: regionalCaught >= dexTarget,
    },
    {
      label: `Pokémon de type ${primary ? TYPE_NAMES[primary] : "?"} au foyer`,
      current: followers,
      target: TYPE_FOLLOWERS,
      met: followers >= TYPE_FOLLOWERS,
    },
    {
      label: `Un Pokémon au niveau ${levelTarget}`,
      current: strongest,
      target: levelTarget,
      met: strongest >= levelTarget,
    },
  ];
  const special = LEGEND_SPECIALS[species.id];
  const owned = new Set(state.mons.map((mon) => mon.speciesId));
  const nameOf = (id: number) => dex.get(id)?.name ?? `#${id}`;
  for (const item of special?.items ?? []) {
    const has = state.missions.keyItems.includes(item) ? 1 : 0;
    requirements.push({
      label: `Objet clé : ${KEY_ITEMS[item]?.name ?? item}`,
      current: has,
      target: 1,
      met: has === 1,
    });
  }
  if (special?.allOf) {
    const count = special.allOf.filter((id) => owned.has(id)).length;
    requirements.push({
      label: `Au foyer : ${special.allOf.map(nameOf).join(", ")}`,
      current: count,
      target: special.allOf.length,
      met: count === special.allOf.length,
    });
  }
  if (special?.anyOf) {
    const has = special.anyOf.some((id) => owned.has(id)) ? 1 : 0;
    requirements.push({
      label: `Au foyer : ${special.anyOf.map(nameOf).join(" ou ")}`,
      current: has,
      target: 1,
      met: has === 1,
    });
  }
  if (special?.clears) {
    const done = state.clears[special.clears.region] ?? 0;
    requirements.push({
      label: `Gardiens vaincus à ${REGIONS[special.clears.region - 1]}`,
      current: done,
      target: special.clears.count,
      met: done >= special.clears.count,
    });
  }
  if (special?.caughtTotal) {
    requirements.push({
      label: "Espèces capturées en tout",
      current: state.caught.length,
      target: special.caughtTotal,
      met: state.caught.length >= special.caughtTotal,
    });
  }
  const cost: Cost = {
    knowledge: 20 + region * 10 + rank * 10,
    energy: 10 + region * 5,
    candy: mythical ? 3 : 2,
  };
  const status: RitualStatus = caught.has(species.id)
    ? "caught"
    : state.rituals.includes(species.id)
      ? "summoned"
      : requirements.every((requirement) => requirement.met)
        ? "ready"
        : "locked";
  return { species, lore: special?.lore, mythical, level, cost, requirements, status };
}

/** Accomplit le rituel : l'offrande est consommée, le légendaire attend dans sa région. */
export function performRitual(state: GameState, dex: Dex, speciesId: number): ActionResult {
  const species = dex.get(speciesId);
  if (!species?.legendary || species.evolvesFrom !== null) {
    return fail("Ce Pokémon ne s'invoque pas par un rituel.");
  }
  const ritual = ritualFor(state, dex, species);
  if (ritual.status === "caught") return fail(`${species.name} est déjà au foyer.`);
  if (ritual.status === "summoned") return fail(`${species.name} attend déjà dans sa région.`);
  if (ritual.status !== "ready")
    return fail("Toutes les conditions du rituel ne sont pas remplies.");
  if (!canPay(state, ritual.cost)) return fail("Il manque des ressources pour l'offrande.");
  const next = structuredClone(state);
  pay(next, ritual.cost);
  next.rituals.push(speciesId);
  if (!next.seen.includes(speciesId)) next.seen.push(speciesId);
  return { ok: true, state: next };
}

/** Légendaire invoqué qui attend dans cette région, le plus ancien d'abord. */
export function summonedIn(state: GameState, dex: Dex, region: number): Species | undefined {
  const id = state.rituals.find((entry) => dex.get(entry)?.generation === region);
  return id ? dex.get(id) : undefined;
}
