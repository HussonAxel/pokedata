import { describe, expect, it } from "vite-plus/test";

import {
  battleView,
  fleeBattle,
  levelUpMoves,
  playBattleChoice,
  playerLog,
  showdownSpecies,
  startBattle,
  throwBattleBall,
} from "./battle";
import { enterNode, reachableNodes, startRun } from "./run";
import { newGame, newMon, type GameState } from "./state";
import { createDex, type Species } from "./types";

const sp = (
  id: number,
  name: string,
  types: Species["types"],
  stats: number[],
  from: number | null,
): Species => ({
  id,
  name,
  types,
  stats: {
    hp: stats[0]!,
    attack: stats[1]!,
    defense: stats[2]!,
    spAttack: stats[3]!,
    spDefense: stats[4]!,
    speed: stats[5]!,
  },
  evolvesFrom: from,
  generation: 1,
  captureRate: 255,
  legendary: false,
});

const dex = createDex([
  sp(7, "Carapuce", ["water"], [44, 48, 65, 50, 64, 43], null),
  sp(4, "Salamèche", ["fire"], [39, 52, 43, 60, 50, 65], null),
  sp(19, "Rattata", ["normal"], [30, 56, 35, 25, 35, 72], null),
  sp(134, "Aquali", ["water"], [130, 65, 60, 110, 95, 65], null),
]);

function ok<T extends { ok: boolean }>(result: T) {
  if (!result.ok) throw new Error(`Action refusée : ${(result as { error?: string }).error}`);
  return result as Extract<T, { ok: true }>;
}

/** Une run avec une salle sauvage forcée contre Rattata. */
function encounter(team: number[], seed = 3): GameState {
  let state = newGame(0, seed);
  state.mons.push({ ...newMon(50, 134, 30) });
  state.resources.pokeball = 5;
  state = ok(startRun(state, 1, team)).state;
  const first = reachableNodes(state.run!)[0]!;
  state.run!.nodes.find((node) => node.id === first.id)!.kind = "wild";
  state = ok(enterNode(state, dex, first.id)).state;
  state.run!.encounter!.speciesId = 19;
  return state;
}

describe("combat au tour par tour", () => {
  it("retrouve les espèces et des attaques de niveau", () => {
    expect(showdownSpecies(25)).toBe("Pikachu");
    const moves = levelUpMoves("Squirtle", 10);
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.length).toBeLessThanOrEqual(4);
    expect(moves).toContain("watergun");
  });

  it("ne garde qu'une version des lignes partagées du journal", () => {
    const log = [
      "|turn|1",
      "|split|p1",
      "|-damage|p1a: X|12/20",
      "|-damage|p1a: X|60/100",
      "|t:|9",
    ];
    expect(playerLog(log)).toEqual(["|turn|1", "|-damage|p1a: X|12/20"]);
  });

  it("joue un combat jusqu'au bout et le règle dans la run", () => {
    let state = encounter([50]);
    const started = ok(startBattle(state, dex));
    state = started.state;
    expect(started.view.team[0]?.active).toBe(true);
    expect(started.view.moves.length).toBeGreaterThan(0);
    for (let turn = 0; turn < 30 && state.run?.encounter; turn++) {
      const view = battleView(state, dex)!;
      const choice = view.mustSwitch
        ? view.team.find((member) => member.switchChoice)!.switchChoice!
        : view.moves.find((move) => !move.disabled && move.power > 0)!.choice;
      state = ok(playBattleChoice(state, dex, choice)).state;
    }
    expect(state.run!.encounter).toBeNull();
    expect(state.run!.log[0]!.won).toBe(true);
    expect(state.mons.find((mon) => mon.uid === 50)!.xp).toBeGreaterThan(newMon(0, 134, 30).xp);
  });

  it("rejoue le combat à l'identique depuis la partie", () => {
    let state = ok(startBattle(encounter([3, 5]), dex)).state;
    const choice = battleView(state, dex)!.moves[0]!.choice;
    const played = ok(playBattleChoice(state, dex, choice));
    state = played.state;
    const again = battleView(state, dex)!;
    expect(again.enemy.hp).toBe(played.view!.enemy.hp);
    expect(again.team.map((member) => member.hp)).toEqual(played.view!.team.map((m) => m.hp));
  });

  it("garde le bon Pokémon après un changement, malgré le réordonnancement du simulateur", () => {
    let state = ok(startBattle(encounter([3, 5]), dex)).state;
    expect(battleView(state, dex)!.team.find((member) => member.active)?.uid).toBe(3);
    state = ok(playBattleChoice(state, dex, "switch 2")).state;
    const view = battleView(state, dex)!;
    const active = view.team.find((member) => member.active)!;
    expect(active.uid).toBe(5);
    expect(active.speciesId).toBe(4);
    expect(active.name).toBe("Salamèche");
    const bench = view.team.find((member) => !member.active)!;
    expect(bench).toMatchObject({ uid: 3, speciesId: 7, name: "Carapuce" });
  });

  it("capture avec une ball ou fuit", () => {
    let state = ok(startBattle(encounter([3]), dex)).state;
    for (let tries = 0; tries < 5 && state.run?.encounter; tries++) {
      state = ok(throwBattleBall(state, dex, "pokeball")).state;
    }
    expect(state.resources.pokeball).toBeLessThan(5);

    const fleeing = ok(startBattle(encounter([3], 8), dex)).state;
    const fled = ok(fleeBattle(fleeing, dex)).state;
    expect(fled.run!.encounter).toBeNull();
    expect(fled.run!.log[0]!.details).toContain("L'équipe prend la fuite.");
  });
});
