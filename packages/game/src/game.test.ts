import { describe, expect, it } from "vite-plus/test";

import { assign, autoAssign, craft, evolve, unlockRegion, upgrade } from "./actions";
import { damage, duel, fight } from "./combat";
import { BUILDINGS, OFFLINE_CAP_SECONDS, upgradeCost } from "./data";
import { bestBuilding, efficiency, typeAffinity } from "./efficiency";
import { evolutionCost, evolutionsOf, stage } from "./evolution";
import { REST_SECONDS, advanceStamina, uptime, workSeconds } from "./fatigue";
import { advanceInPlace, catchUp, netRates, productionRate } from "./simulation";
import { isSynergyActive, SYNERGIES, synergyMultiplier } from "./synergies";
import { levelFactor, levelForXp, statAtLevel } from "./levels";
import {
  RUN_LAYERS,
  autoResolveEncounter,
  battleCaptureChance,
  beginBattle,
  captureChance,
  chooseEventOption,
  enterNode,
  finishRun,
  generateMap,
  pendingEvent,
  reachableNodes,
  recordBattleChoices,
  settleBattle,
  startRun,
  throwBall,
} from "./run";
import { legendLevel } from "./run";
import { deliverMission, dropMission, fillBoard, openSpecials, rankIndex, RANKS } from "./missions";
import { performRitual, ritualFor } from "./rituals";
import { guardianAura } from "./simulation";
import { migrateSave, newGame, newMon, type GameState } from "./state";
import { bestEffectiveness, effectiveness } from "./type-chart";
import { createDex, type PokemonType, type Species } from "./types";
import { weatherAt } from "./weather";

const sp = (
  id: number,
  name: string,
  types: PokemonType[],
  [hp, attack, defense, spAttack, spDefense, speed]: number[],
  evolvesFrom: number | null,
  generation: number,
  captureRate: number,
  legendary: boolean,
): Species => ({
  id,
  name,
  types,
  stats: {
    hp: hp!,
    attack: attack!,
    defense: defense!,
    spAttack: spAttack!,
    spDefense: spDefense!,
    speed: speed!,
  },
  evolvesFrom,
  generation,
  captureRate,
  legendary,
});

// Stats réelles, extraites du catalogue.
const dex = createDex([
  sp(1, "Bulbizarre", ["grass", "poison"], [45, 49, 49, 65, 65, 45], null, 1, 45, false),
  sp(2, "Herbizarre", ["grass", "poison"], [60, 62, 63, 80, 80, 60], 1, 1, 45, false),
  sp(3, "Florizarre", ["grass", "poison"], [80, 82, 83, 100, 100, 80], 2, 1, 45, false),
  sp(4, "Salamèche", ["fire"], [39, 52, 43, 60, 50, 65], null, 1, 45, false),
  sp(7, "Carapuce", ["water"], [44, 48, 65, 50, 64, 43], null, 1, 45, false),
  sp(16, "Roucool", ["normal", "flying"], [40, 45, 40, 35, 35, 56], null, 1, 255, false),
  sp(25, "Pikachu", ["electric"], [35, 55, 40, 50, 50, 90], 172, 1, 190, false),
  sp(43, "Mystherbe", ["grass", "poison"], [45, 50, 55, 75, 65, 30], null, 1, 255, false),
  sp(63, "Abra", ["psychic"], [25, 20, 15, 105, 55, 90], null, 1, 200, false),
  sp(69, "Chétiflor", ["grass", "poison"], [50, 75, 35, 70, 30, 40], null, 1, 255, false),
  sp(70, "Boustiflor", ["grass", "poison"], [65, 90, 50, 85, 45, 55], 69, 1, 120, false),
  sp(71, "Empiflor", ["grass", "poison"], [80, 105, 65, 100, 70, 70], 70, 1, 45, false),
  sp(74, "Racaillou", ["rock", "ground"], [40, 80, 100, 30, 30, 20], null, 1, 255, false),
  sp(129, "Magicarpe", ["water"], [20, 10, 55, 15, 20, 80], null, 1, 255, false),
  sp(133, "Évoli", ["normal"], [55, 55, 50, 45, 65, 55], null, 1, 45, false),
  sp(134, "Aquali", ["water"], [130, 65, 60, 110, 95, 65], 133, 1, 45, false),
  sp(135, "Voltali", ["electric"], [65, 65, 60, 110, 95, 130], 133, 1, 45, false),
  sp(136, "Pyroli", ["fire"], [65, 130, 60, 95, 110, 65], 133, 1, 45, false),
  sp(144, "Artikodin", ["ice", "flying"], [90, 85, 100, 95, 125, 85], null, 1, 3, true),
]);
const species = (id: number) => dex.get(id)!;
const NOW = 1_800_000_000_000;

function ok<T extends { ok: boolean }>(result: T) {
  if (!result.ok) throw new Error(`Action refusée : ${(result as { error?: string }).error}`);
  return result as Extract<T, { ok: true }>;
}

describe("efficacité", () => {
  it("suit la lignée au verger : Chétiflor, Boustiflor, Empiflor", () => {
    const orchard = BUILDINGS.orchard;
    expect(efficiency(species(69), orchard)).toBeCloseTo(1.033, 3);
    expect(efficiency(species(70), orchard)).toBeCloseTo(1.283, 3);
    expect(efficiency(species(71), orchard)).toBeCloseTo(1.533, 3);
    expect(efficiency(species(3), orchard)).toBeCloseTo(1.533, 3);
  });

  it("applique l'affinité du type principal, du secondaire, puis hors type", () => {
    expect(typeAffinity(species(74), BUILDINGS.quarry)).toBe(1);
    expect(typeAffinity(species(16), BUILDINGS.spinnery)).toBe(1);
    expect(typeAffinity(species(144), BUILDINGS.spinnery)).toBe(0.8);
    expect(typeAffinity(species(129), BUILDINGS.forge)).toBe(0.3);
  });

  it("trouve le meilleur poste", () => {
    expect(bestBuilding(species(74)).building.id).toBe("quarry");
    expect(bestBuilding(species(63)).building.id).toBe("lab");
  });
});

describe("simulation", () => {
  it("produit 6 baies par minute par point d'efficacité", () => {
    const state = newGame(NOW, 1);
    state.mons = [{ ...newMon(1, 69), job: "orchard" }];
    const rate = productionRate(state, dex, "orchard");
    const weather = 1 + (weatherAt(NOW).production.orchard ?? 0);
    expect(rate * 60).toBeCloseTo(1.0333 * 6 * weather, 3);
  });

  it("bride la forge au minerai disponible", () => {
    const state = newGame(NOW, 1);
    state.mons = [{ ...newMon(1, 136), job: "forge" }];
    state.resources.ore = 4;
    state.resources.ingots = 0;
    advanceInPlace(state, dex, 3600);
    expect(state.resources.ingots).toBeCloseTo(2, 6);
    expect(state.resources.ore).toBeCloseTo(0, 6);
  });

  it("compte la consommation de la forge dans le bilan net", () => {
    const state = newGame(NOW, 1);
    state.mons = [{ ...newMon(1, 136), job: "forge" }];
    const rates = netRates(state, dex);
    expect(rates.ore).toBeCloseTo(-2 * productionRate(state, dex, "forge"), 9);
  });

  it("rattrape le temps hors ligne sans dépasser le plafond", () => {
    const state = newGame(NOW, 1);
    const later = NOW + 24 * 3600 * 1000;
    const result = catchUp(state, dex, later);
    expect(result.seconds).toBe(OFFLINE_CAP_SECONDS);
    expect(result.state.lastTick).toBe(later);
    expect(result.state.resources.berries).toBeGreaterThan(state.resources.berries);
    expect(state.lastTick).toBe(NOW);
  });
});

describe("fatigue", () => {
  it("donne plus d'endurance aux Pokémon robustes", () => {
    expect(workSeconds(species(74))).toBeGreaterThan(workSeconds(species(63)));
    expect(uptime(species(74))).toBeGreaterThan(uptime(species(63)));
  });

  it("alterne travail et pause, puis repart en pleine forme", () => {
    const mon = newMon(1, 69);
    const work = workSeconds(species(69));
    expect(advanceStamina(mon, species(69), work, true)).toBeCloseTo(work, 6);
    expect(mon.resting).toBe(true);
    expect(advanceStamina(mon, species(69), REST_SECONDS / 2, true)).toBe(0);
    expect(mon.stamina).toBeCloseTo(0.5, 6);
    advanceStamina(mon, species(69), REST_SECONDS / 2, true);
    expect(mon.resting).toBe(false);
    expect(mon.stamina).toBeCloseTo(1, 6);
  });

  it("produit au rythme de l'endurance sur une longue absence", () => {
    const state = newGame(NOW, 1);
    state.mons = [{ ...newMon(1, 69), job: "orchard" }];
    state.resources.berries = 0;
    // De quoi boire : sans eau, son humeur baisserait et sa vitesse avec.
    state.resources.water = 100;
    const rate = productionRate(state, dex, "orchard");
    // Une tranche de météo entière, sans remplir la réserve.
    const seconds = 2 * 3600;
    const gained = advanceInPlace(state, dex, seconds);
    const expected = rate * seconds * uptime(species(69));
    expect(gained.berries).toBeGreaterThan(expected * 0.95);
    expect(gained.berries).toBeLessThan(expected * 1.1);
  });
});

describe("synergies", () => {
  it("activent leur bonus quand le bon type travaille dans la source", () => {
    const state = newGame(NOW, 1);
    state.mons = [{ ...newMon(1, 69), job: "orchard" }];
    expect(synergyMultiplier(state, dex, "orchard")).toBe(1);
    state.mons.push({ ...newMon(2, 7), job: "spring" });
    expect(synergyMultiplier(state, dex, "orchard")).toBeCloseTo(1.15, 9);
    state.mons.push({ ...newMon(3, 43), job: "lab" });
    expect(synergyMultiplier(state, dex, "orchard")).toBeCloseTo(1.35, 9);
    const frost = SYNERGIES.find((synergy) => synergy.id === "frost")!;
    expect(isSynergyActive(state, dex, frost)).toBe(false);
  });
});

describe("actions", () => {
  it("refuse d'affecter à un bâtiment complet", () => {
    const state = newGame(NOW, 1);
    const result = assign(state, 9, "orchard");
    expect(result.ok).toBe(false);
  });

  it("agrandit un bâtiment contre ses ressources", () => {
    const state = newGame(NOW, 1);
    Object.assign(state.resources, { ore: 100, fibers: 100 });
    const next = ok(upgrade(state, "orchard")).state;
    expect(next.buildings.orchard).toBe(2);
    expect(next.resources.ore).toBe(100 - (upgradeCost(1).ore ?? 0));
    expect(ok(assign(next, 9, "orchard")).state.mons.find((m) => m.uid === 9)?.job).toBe("orchard");
  });

  it("répartit chaque Pokémon à son meilleur poste libre", () => {
    const state = newGame(NOW, 1);
    const next = ok(autoAssign(state, dex)).state;
    expect(next.mons.find((m) => m.speciesId === 74)?.job).toBe("quarry");
    expect(next.mons.filter((m) => m.job === "orchard")).toHaveLength(2);
  });

  it("fabrique par lots", () => {
    const state = newGame(NOW, 1);
    Object.assign(state.resources, { berries: 50, ore: 30, fibers: 10, pokeball: 0 });
    const next = ok(craft(state, "pokeball", 5)).state;
    expect(next.resources.pokeball).toBe(5);
    expect(next.resources.berries).toBe(25);
    expect(craft(next, "pokeball", 100).ok).toBe(false);
  });

  it("fait évoluer contre des bonbons selon le stade", () => {
    expect(stage(dex, 71)).toBe(2);
    expect(evolutionCost(dex, 70)).toBe(1);
    expect(evolutionCost(dex, 71)).toBe(2);
    expect(evolutionsOf(dex, 133).map((s) => s.id)).toEqual([134, 135, 136]);

    const state = newGame(NOW, 1);
    state.resources.candy = 3;
    let next = ok(evolve(state, dex, 1, 70)).state;
    next = ok(evolve(next, dex, 1, 71)).state;
    expect(next.mons.find((m) => m.uid === 1)?.speciesId).toBe(71);
    expect(next.caught).toEqual(expect.arrayContaining([70, 71]));
    expect(next.resources.candy).toBe(0);
    expect(evolve(next, dex, 2, 3).ok).toBe(false);
  });

  it("ouvre une région contre du savoir et de l'énergie", () => {
    const state = newGame(NOW, 1);
    expect(unlockRegion(state, 2).ok).toBe(false);
    Object.assign(state.resources, { knowledge: 10, energy: 4 });
    expect(ok(unlockRegion(state, 2)).state.regions).toEqual([1, 2]);
  });
});

describe("niveaux et combat", () => {
  it("applique la formule des stats et la courbe d'expérience", () => {
    expect(statAtLevel(species(3), "hp", 50)).toBe(147);
    expect(statAtLevel(species(3), "spAttack", 50)).toBe(112);
    expect(levelForXp(125)).toBe(5);
    expect(levelForXp(215)).toBe(5);
    expect(levelForXp(216)).toBe(6);
    expect(levelFactor(5)).toBe(1);
    expect(efficiency(species(69), BUILDINGS.orchard, 50)).toBeCloseTo((62 / 60) * 1.9, 6);
  });

  it("lit la table des types", () => {
    expect(effectiveness("water", ["fire"])).toBe(2);
    expect(effectiveness("ground", ["flying"])).toBe(0);
    expect(effectiveness("fire", ["grass", "bug"])).toBe(4);
    expect(bestEffectiveness(["grass", "poison"], ["water"])).toBe(2);
  });

  it("donne l'avantage au bon type à niveau égal", () => {
    const state = newGame(NOW, 3);
    const water = { species: species(7), level: 10, hp: 1 };
    const fire = { species: species(4), level: 10, hp: 1 };
    expect(damage(water, fire)).toBeGreaterThan(damage(fire, water) * 1.5);
    const result = duel(state, water, fire);
    expect(result.won).toBe(true);
    expect(result.enemyHp).toBe(0);
    expect(result.allyHp).toBeGreaterThan(0);
  });

  it("envoie le meilleur allié et passe au suivant après un K.O.", () => {
    const state = newGame(NOW, 3);
    const enemy = { species: species(136), level: 12, hp: 1 };
    const result = fight(
      state,
      [
        { uid: 1, fighter: { species: species(69), level: 8, hp: 1 } },
        { uid: 2, fighter: { species: species(134), level: 12, hp: 1 } },
      ],
      enemy,
    );
    expect(result.duels[0]?.uid).toBe(2);
    expect(result.duels[0]?.multiplier).toBe(2);
    expect(result.won).toBe(true);
  });
});

describe("expéditions", () => {
  it("génère une carte jouable jusqu'au gardien", () => {
    const state = newGame(NOW, 11);
    const nodes = generateMap(state);
    const layers = new Set(nodes.map((node) => node.layer));
    expect(layers.size).toBe(RUN_LAYERS);
    expect(nodes.filter((node) => node.kind === "boss")).toHaveLength(1);
    expect(nodes.some((node) => node.layer === RUN_LAYERS - 2 && node.kind === "camp")).toBe(true);
    for (const node of nodes.filter((n) => n.layer < RUN_LAYERS - 1)) {
      expect(node.next.length).toBeGreaterThan(0);
    }
    for (const node of nodes.filter((n) => n.layer > 0)) {
      expect(nodes.some((previous) => previous.next.includes(node.id))).toBe(true);
    }
  });

  it("retire l'équipe de ses postes et consomme les provisions", () => {
    const state = newGame(NOW, 5);
    const next = ok(startRun(state, 1, [1, 3])).state;
    expect(next.run?.team.map((member) => member.uid)).toEqual([1, 3]);
    expect(next.mons.find((mon) => mon.uid === 1)?.job).toBeNull();
    expect(next.resources.berries).toBe(10);
    expect(assign(next, 1, "orchard").ok).toBe(false);
    expect(startRun(next, 1, [2]).ok).toBe(false);
    expect(startRun(state, 2, [1]).ok).toBe(false);
    expect(startRun(state, 1, [1, 2, 3, 4]).ok).toBe(false);
    const back = ok(finishRun(next)).state;
    expect(back.mons.find((mon) => mon.uid === 1)?.job).toBe("orchard");
    expect(back.mons.find((mon) => mon.uid === 3)?.job).toBe("spring");
  });

  it("va au bout d'une run, et ne garde que la moitié du butin en cas d'échec", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      let state: GameState = newGame(NOW, seed);
      state.mons.push({ ...newMon(99, 134, 40) });
      state = ok(startRun(state, 1, [99])).state;
      while (state.run?.status === "active") {
        if (state.run.encounter) {
          state = ok(autoResolveEncounter(state, dex)).state;
          continue;
        }
        if (state.run.pending) {
          const options = pendingEvent(state.run)!.options;
          state = ok(chooseEventOption(state, dex, options.length - 1)).state;
          continue;
        }
        const [node] = reachableNodes(state.run);
        if (!node) break;
        state = ok(enterNode(state, dex, node.id)).state;
      }
      const run = state.run!;
      expect(run.status).toBe("won");
      expect(state.clears[1]).toBe(1);
      expect(state.mons.find((mon) => mon.uid === 99)!.level).toBeGreaterThanOrEqual(40);
      const before = { ...state.resources };
      const done = ok(finishRun(state));
      expect(done.state.run).toBeNull();
      expect(done.summary.fullLoot).toBe(true);
      expect(done.state.mons.find((mon) => mon.uid === 99)!.job).toBeNull();
      for (const [id, quantity] of Object.entries(run.loot)) {
        expect(done.state.resources[id as keyof typeof before]).toBe(
          before[id as keyof typeof before] + quantity,
        );
      }
    }

    let state: GameState = newGame(NOW, 9);
    state = ok(startRun(state, 1, [10])).state;
    state.run!.loot = { berries: 9 };
    state.run!.status = "lost";
    const lost = ok(finishRun(state));
    expect(lost.summary.fullLoot).toBe(false);
    expect(lost.state.resources.berries).toBe(state.resources.berries + 4);
  });

  it("bloque la carte tant qu'un événement attend une réponse", () => {
    let state: GameState = newGame(NOW, 4);
    state = ok(startRun(state, 1, [1, 3])).state;
    const first = reachableNodes(state.run!)[0]!;
    state.run!.nodes.find((node) => node.id === first.id)!.kind = "event";
    state = ok(enterNode(state, dex, first.id)).state;
    expect(state.run!.pending).not.toBeNull();
    expect(reachableNodes(state.run!)).toHaveLength(0);
    const shown = pendingEvent(state.run!)!;
    expect(shown.options.length).toBeGreaterThanOrEqual(2);
    expect(chooseEventOption(state, dex, 9).ok).toBe(false);
    state = ok(chooseEventOption(state, dex, 0)).state;
    expect(state.run!.pending).toBeNull();
    expect(state.run!.log[0]!.details.some((line) => line.startsWith("Choix :"))).toBe(true);
    expect(reachableNodes(state.run!).length).toBeGreaterThan(0);
  });

  it("présente l'adversaire, puis applique l'issue d'un combat au tour par tour", () => {
    let state: GameState = newGame(NOW, 6);
    state.resources.pokeball = 5;
    state = ok(startRun(state, 1, [3, 5])).state;
    const first = reachableNodes(state.run!)[0]!;
    state.run!.nodes.find((node) => node.id === first.id)!.kind = "wild";
    state = ok(enterNode(state, dex, first.id)).state;
    const encounter = state.run!.encounter!;
    expect(encounter.battle).toBeNull();
    expect(reachableNodes(state.run!)).toHaveLength(0);

    state = ok(beginBattle(state)).state;
    expect(state.run!.encounter!.battle!.seed).toHaveLength(4);
    expect(autoResolveEncounter(state, dex).ok).toBe(false);
    state = ok(
      recordBattleChoices(state, [
        ["p1", "move 1"],
        ["p2", "move 1"],
      ]),
    ).state;
    expect(state.run!.encounter!.battle!.choices).toHaveLength(2);

    const thrown = ok(throwBall(state, dex, "pokeball", 0.1));
    expect(thrown.state.resources.pokeball).toBe(4);
    const before = state.mons.length;
    const settled = ok(
      settleBattle(thrown.state, dex, {
        result: "captured",
        hp: { 3: 0.4, 5: 1 },
        participants: [3],
        turns: 3,
        ball: "pokeball",
      }),
    ).state;
    expect(settled.run!.encounter).toBeNull();
    expect(settled.mons).toHaveLength(before + 1);
    expect(settled.caught).toContain(encounter.speciesId);
    expect(settled.run!.team.find((member) => member.uid === 3)!.hp).toBe(0.4);
    expect(settled.mons.find((mon) => mon.uid === 3)!.xp).toBeGreaterThan(
      state.mons.find((mon) => mon.uid === 3)!.xp,
    );
    expect(reachableNodes(settled.run!).length).toBeGreaterThan(0);
  });

  it("rend la capture plus facile sur un adversaire affaibli", () => {
    const fresh = battleCaptureChance(species(1), "pokeball", 1, false);
    const weak = battleCaptureChance(species(1), "pokeball", 0.1, false);
    expect(weak).toBeGreaterThan(fresh * 2);
    expect(battleCaptureChance(species(1), "pokeball", 0.1, true)).toBeCloseTo(weak / 2, 9);
    expect(battleCaptureChance(species(16), "superball", 0, false)).toBe(0.95);
  });

  it("rejoue les mêmes salles avec la même graine", () => {
    const map = () => generateMap(newGame(NOW, 21)).map((node) => `${node.kind}:${node.next}`);
    expect(map()).toEqual(map());
  });

  it("borne la chance de capture", () => {
    expect(captureChance(species(144), "pokeball")).toBeCloseTo(0.258, 3);
    expect(captureChance(species(16), "superball")).toBe(0.95);
  });
});

describe("rituels des légendaires", () => {
  it("demande Pokédex régional, type et niveau, puis une offrande", () => {
    let state: GameState = newGame(NOW, 2);
    const artikodin = species(144);
    let ritual = ritualFor(state, dex, artikodin);
    expect(ritual.status).toBe("locked");
    expect(ritual.requirements.map((requirement) => requirement.met)).toEqual([true, false, false]);
    expect(performRitual(state, dex, 144).ok).toBe(false);

    // Trois Pokémon Glace et un Pokémon entraîné.
    for (const uid of [80, 81, 82]) state.mons.push({ ...newMon(uid, 144, 5) });
    state.mons.push({ ...newMon(83, 134, 30) });
    ritual = ritualFor(state, dex, artikodin);
    expect(ritual.status).toBe("ready");
    Object.assign(state.resources, { knowledge: 500, energy: 500, candy: 5 });
    state = ok(performRitual(state, dex, 144)).state;
    expect(state.rituals).toEqual([144]);
    expect(ritualFor(state, dex, artikodin).status).toBe("summoned");
    expect(performRitual(state, dex, 144).ok).toBe(false);
    expect(performRitual(state, dex, 1).ok).toBe(false);
  });

  it("fait du légendaire invoqué le gardien de sa région, et le retire une fois capturé", () => {
    let state: GameState = newGame(NOW, 12);
    state.rituals = [144];
    state.resources.superball = 3;
    state = ok(startRun(state, 1, [10])).state;
    const boss = state.run!.nodes.find((node) => node.kind === "boss")!;
    state.run!.position = state.run!.nodes.find((node) => node.next.includes(boss.id))!.id;
    state = ok(enterNode(state, dex, boss.id)).state;
    expect(state.run!.encounter).toMatchObject({ speciesId: 144, level: legendLevel(1) });

    state = ok(beginBattle(state)).state;
    const caught = ok(
      settleBattle(state, dex, {
        result: "captured",
        hp: {},
        participants: [10],
        turns: 5,
        ball: "superball",
      }),
    ).state;
    expect(caught.rituals).toEqual([]);
    expect(caught.caught).toContain(144);
    expect(caught.run!.status).toBe("won");
  });

  it("donne une aura au bâtiment où travaille un légendaire", () => {
    const state = newGame(NOW, 1);
    expect(guardianAura(state, dex, "spring")).toBe(0);
    state.mons.push({ ...newMon(90, 144, 20), job: "spring" });
    expect(guardianAura(state, dex, "spring")).toBe(0.25);
  });
});

describe("tableau des missions", () => {
  it("garde trois demandes et remplace celles qu'on retire", () => {
    const state = fillBoard(newGame(NOW, 3), dex);
    expect(state.missions.board).toHaveLength(3);
    expect(fillBoard(state, dex)).toBe(state);
    const first = state.missions.board[0]!;
    const next = ok(dropMission(state, dex, first.id)).state;
    expect(next.missions.board).toHaveLength(3);
    expect(next.missions.board.some((mission) => mission.id === first.id)).toBe(false);
  });

  it("paie une livraison et fait monter le rang", () => {
    let state = newGame(NOW, 3);
    state.missions.board = [
      {
        id: 1,
        kind: "deliver",
        clientId: 16,
        region: 1,
        cost: { berries: 10 },
        reward: { knowledge: 4 },
        points: 60,
      },
    ];
    state = ok(deliverMission(state, dex, 1)).state;
    expect(state.resources.berries).toBe(10);
    expect(state.resources.knowledge).toBe(4);
    expect(RANKS[rankIndex(state.missions.points)]!.name).toBe("Bronze");
    expect(state.missions.board).toHaveLength(1);
    expect(state.missions.log[0]).toContain("Mission accomplie");
  });

  it("secourt un client en atteignant son étage, et débloque une mission spéciale", () => {
    let state: GameState = newGame(NOW, 5);
    state.missions.points = 60;
    state.missions.board = [
      {
        id: 7,
        kind: "explore",
        clientId: 16,
        region: 1,
        layer: 0,
        reward: { candy: 1 },
        points: 25,
      },
    ];
    const specials = openSpecials(state);
    expect(specials.map((mission) => mission.keyItem)).toEqual(["old-sea-map"]);
    state = ok(startRun(state, 1, [1])).state;
    const first = reachableNodes(state.run!)[0]!;
    state.run!.nodes.find((node) => node.id === first.id)!.kind = "gather";
    state = ok(enterNode(state, dex, first.id)).state;
    expect(state.missions.board.some((mission) => mission.id === 7)).toBe(false);
    expect(state.run!.log[0]!.details.some((line) => line.startsWith("Mission accomplie"))).toBe(
      true,
    );
    expect(state.missions.points).toBe(85);
  });

  it("ajoute objets clés et espèces aux rituels iconiques", () => {
    const state = newGame(NOW, 1);
    const mewtwo = { ...species(144), id: 150, legendary: true };
    const ritual = ritualFor(state, dex, mewtwo);
    expect(ritual.lore).toContain("Grotte Azurée");
    expect(ritual.requirements.at(-1)).toMatchObject({ target: 3, met: false });

    const mew = { ...species(144), id: 151, mythical: true };
    const withMap = ritualFor(
      { ...state, missions: { ...state.missions, keyItems: ["old-sea-map"] } },
      dex,
      mew,
    );
    expect(withMap.mythical).toBe(true);
    expect(withMap.requirements.find((r) => r.label.includes("Vieille Carte"))?.met).toBe(true);
  });
});

describe("sauvegarde", () => {
  it("migre une sauvegarde de la version 1", () => {
    const old = {
      version: 1,
      resources: { pokeball: 2 },
      mons: [{ uid: 1, speciesId: 69, job: "orchard" }],
      expedition: { region: 1, ball: "pokeball", startedAt: 0, endsAt: 1 },
    };
    const migrated = migrateSave(old) as GameState;
    expect(migrated.version).toBe(10);
    expect(migrated.domain.placed.map((placed) => placed.id)).toContain("orchard");
    expect(migrated.daycare.parents).toEqual([]);
    expect(migrated.mons[0]).toMatchObject({ abilitySlot: 1, shiny: false });
    expect(migrated.missions.board).toEqual([]);
    expect(migrated.rituals).toEqual([]);
    expect(migrated.resources.pokeball).toBe(3);
    expect(migrated.mons[0]).toMatchObject({ level: 5, xp: 125, stamina: 1, resting: false });
    expect(migrated.run).toBeNull();
    expect("expedition" in migrated).toBe(false);
  });
});
