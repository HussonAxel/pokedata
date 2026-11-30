import { Battle, Dex as ShowdownDex, Teams, toID } from "@pkmn/sim";

import type { ActionResult } from "./actions";
import { fail } from "./actions";
import { nextRandom } from "./random";
import { abilityOf, natureOf } from "./traits";
import {
  beginBattle,
  recordBattleChoices,
  settleBattle,
  throwBall,
  type BattleOutcome,
} from "./run";
import type { Ball, BattleSide, GameState } from "./state";
import type { Dex } from "./types";

/*
 * Combat au tour par tour (V2), sur le simulateur de Pokémon Showdown. Ce module est
 * séparé du reste du jeu : le simulateur pèse lourd, la page ne le charge qu'au
 * premier combat. Rien n'est gardé ici : le combat se rejoue à chaque action à partir
 * de la graine et des choix enregistrés dans la partie.
 */

const showdown = ShowdownDex.forGen(9);
const FORMAT = "gen9customgame";
const PLAYER = "Équipe";
const WILD = "Sauvage";

let speciesByNumber: Map<number, string> | null = null;

/** Nom Showdown de la forme de base d'une espèce (« Pikachu »). */
export function showdownSpecies(speciesId: number): string {
  speciesByNumber ??= new Map(
    showdown.species
      .all()
      .filter((species) => species.num > 0 && species.name === species.baseSpecies)
      .map((species) => [species.num, species.name]),
  );
  const name = speciesByNumber.get(speciesId);
  if (!name) throw new Error(`Espèce inconnue du simulateur : ${speciesId}`);
  return name;
}

/**
 * Les quatre attaques d'un Pokémon sauvage ou dressé à ce niveau : les dernières
 * apprises par montée de niveau, avec au moins une attaque offensive.
 */
export function levelUpMoves(speciesName: string, level: number): string[] {
  const learnset = showdown.species.getLearnsetData(toID(speciesName))?.learnset ?? {};
  const learned: { id: string; level: number }[] = [];
  for (const [id, sources] of Object.entries(learnset)) {
    const levels = (sources as string[])
      .map((source) => /^\dL(\d+)$/.exec(source)?.[1])
      .filter((value): value is string => !!value)
      .map(Number);
    if (levels.length === 0) continue;
    const at = Math.min(...levels);
    if (at <= level) learned.push({ id, level: at });
  }
  learned.sort((a, b) => b.level - a.level || a.id.localeCompare(b.id));
  const damaging = learned.filter(({ id }) => showdown.moves.get(id).basePower > 0);
  const status = learned.filter(({ id }) => showdown.moves.get(id).basePower === 0);
  const picked = [...damaging.slice(0, 3), ...status.slice(0, 1)];
  for (const entry of damaging.slice(3)) if (picked.length < 4) picked.push(entry);
  const moves = picked.map(({ id }) => id);
  if (!moves.some((id) => showdown.moves.get(id).basePower > 0)) moves.unshift("tackle");
  return moves.slice(0, 4);
}

const IVS = { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 };
const EVS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };

function setFor(
  speciesId: number,
  level: number,
  nickname: string,
  traits?: { nature: string; ability: string | null; shiny: boolean },
) {
  const species = showdownSpecies(speciesId);
  const own = traits?.ability ? showdown.abilities.get(traits.ability) : null;
  const ability =
    own?.exists && Object.values(showdown.species.get(species).abilities).includes(own.name)
      ? own.name
      : (Object.values(showdown.species.get(species).abilities)[0] ?? "");
  return {
    species,
    name: nickname,
    level,
    moves: levelUpMoves(species, level),
    ability,
    item: "",
    nature: traits ? natureOf(traits).showdown : "Hardy",
    gender: "",
    shiny: traits?.shiny ?? false,
    ivs: IVS,
    evs: EVS,
  };
}

interface Built {
  battle: Battle;
  /**
   * uid de chaque Pokémon de l'équipe. Le simulateur réordonne `p1.pokemon` à chaque
   * changement (le Pokémon en jeu passe en tête) : on suit donc les objets eux-mêmes,
   * jamais leur position dans la liste.
   */
  owner: WeakMap<object, number>;
}

/** Reconstruit le combat en cours à partir de la partie. */
function build(state: GameState, dex: Dex): Built {
  const run = state.run!;
  const encounter = run.encounter!;
  const stored = encounter.battle!;
  const members = run.team.filter((member) => member.hp > 0);
  const sets = members.map((member) => {
    const mon = state.mons.find((candidate) => candidate.uid === member.uid)!;
    const species = dex.get(mon.speciesId);
    return setFor(mon.speciesId, mon.level, species?.name ?? "?", {
      nature: mon.nature,
      ability: species ? abilityOf(mon, species) : null,
      shiny: mon.shiny,
    });
  });
  const enemy = setFor(
    encounter.speciesId,
    encounter.level,
    dex.get(encounter.speciesId)?.name ?? "?",
  );
  const battle = new Battle({ formatid: FORMAT as never, seed: stored.seed as never });
  battle.setPlayer("p1", { name: PLAYER, team: Teams.pack(sets as never) });
  battle.setPlayer("p2", { name: WILD, team: Teams.pack([enemy] as never) });
  battle.choose("p1", "team 1");
  battle.choose("p2", "team 1");
  // Les PV perdus dans les salles précédentes restent perdus.
  const owner = new WeakMap<object, number>();
  members.forEach((member, index) => {
    const pokemon = battle.p1.pokemon[index]!;
    owner.set(pokemon, member.uid);
    pokemon.hp = Math.max(1, Math.round(pokemon.maxhp * member.hp));
  });
  for (const [side, choice] of stored.choices) {
    if (!battle.choose(side, choice)) throw new Error("Combat enregistré illisible.");
  }
  return { battle, owner };
}

const waiting = (battle: Battle, side: BattleSide) => {
  const request = battle[side].activeRequest as { wait?: boolean } | null;
  return !battle.ended && !!request && !request.wait && !battle[side].isChoiceDone();
};

/** Le Pokémon sauvage choisit l'attaque qui frappe le plus fort, avec un peu de hasard. */
function wildChoice(state: GameState, battle: Battle): string {
  const self = battle.p2.active[0];
  const target = battle.p1.active[0];
  if (!self || !target) return "default";
  const options = self.moveSlots
    .map((slot, index) => ({ slot, index }))
    .filter(({ slot }) => !slot.disabled && slot.pp > 0);
  if (options.length === 0) return "default";
  if (nextRandom(state) < 0.2) {
    return `move ${options[Math.floor(nextRandom(state) * options.length)]!.index + 1}`;
  }
  const score = ({ slot }: (typeof options)[number]) => {
    const move = showdown.moves.get(slot.id);
    if (move.basePower === 0) return 10;
    const stab = self.hasType(move.type) ? 1.5 : 1;
    return (
      move.basePower *
      stab *
      target.runEffectiveness(move as never) ** 2 *
      (target.runImmunity(move.type) ? 1 : 0)
    );
  };
  const best = options.reduce((a, b) => (score(b) > score(a) ? b : a));
  return `move ${best.index + 1}`;
}

export interface BattleMember {
  uid: number;
  speciesId: number;
  name: string;
  level: number;
  hp: number;
  maxhp: number;
  fainted: boolean;
  active: boolean;
  status: string;
  shiny: boolean;
  /** Choix Showdown pour l'envoyer au combat (« switch 2 »), s'il est disponible. */
  switchChoice: string | null;
}

export interface BattleMove {
  choice: string;
  id: string;
  type: string;
  category: string;
  power: number;
  accuracy: number | true;
  pp: number;
  maxpp: number;
  disabled: boolean;
}

export interface BattleView {
  turn: number;
  ended: boolean;
  enemy: {
    speciesId: number;
    name: string;
    level: number;
    hp: number;
    maxhp: number;
    status: string;
  };
  team: BattleMember[];
  moves: BattleMove[];
  /** L'actif est K.O. : il faut envoyer un autre Pokémon avant de continuer. */
  mustSwitch: boolean;
  /** Journal brut du simulateur, lignes `|…|`. */
  log: string[];
}

/**
 * Journal vu par le joueur. Après `|split|p1`, le simulateur écrit la ligne exacte
 * (pour p1) puis la ligne publique : on garde la première et on saute la seconde.
 */
export function playerLog(log: readonly string[]): string[] {
  const lines: string[] = [];
  for (let index = 0; index < log.length; index++) {
    const line = log[index]!;
    if (line.startsWith("|split|")) {
      const exact = log[index + 1];
      const shared = log[index + 2];
      const kept = line === "|split|p1" ? exact : shared;
      if (kept) lines.push(kept);
      index += 2;
    } else if (!line.startsWith("|t:|")) {
      lines.push(line);
    }
  }
  return lines;
}

function view(state: GameState, built: Built): BattleView {
  const { battle, owner } = built;
  const encounter = state.run!.encounter!;
  const enemy = battle.p2.pokemon[0]!;
  const request = battle.p1.activeRequest as {
    forceSwitch?: boolean[];
    active?: { moves: { id: string; pp: number; maxpp: number; disabled?: boolean }[] }[];
  } | null;
  const mustSwitch = !!request?.forceSwitch?.[0];
  const active = battle.p1.active[0];
  const team = battle.p1.pokemon.map((pokemon, index) => {
    const uid = owner.get(pokemon)!;
    const mon = state.mons.find((candidate) => candidate.uid === uid)!;
    const available = !pokemon.fainted && !pokemon.isActive && !battle.ended;
    return {
      uid,
      speciesId: mon.speciesId,
      name: pokemon.name,
      level: pokemon.level,
      hp: pokemon.hp,
      maxhp: pokemon.maxhp,
      fainted: pokemon.fainted,
      active: pokemon.isActive,
      status: pokemon.status,
      shiny: mon.shiny,
      switchChoice: available ? `switch ${index + 1}` : null,
    };
  });
  const moves =
    mustSwitch || battle.ended || !active
      ? []
      : active.moveSlots.map((slot, index) => {
          const move = showdown.moves.get(slot.id);
          const requested = request?.active?.[0]?.moves[index];
          return {
            choice: `move ${index + 1}`,
            id: slot.id,
            type: move.type,
            category: move.category,
            power: move.basePower,
            accuracy: move.accuracy,
            pp: slot.pp,
            maxpp: slot.maxpp,
            disabled: !!requested?.disabled || slot.pp <= 0,
          };
        });
  return {
    turn: battle.turn,
    ended: battle.ended,
    enemy: {
      speciesId: encounter.speciesId,
      name: enemy.name,
      level: enemy.level,
      hp: enemy.hp,
      maxhp: enemy.maxhp,
      status: enemy.status,
    },
    team,
    moves,
    mustSwitch,
    log: playerLog(battle.log),
  };
}

function outcomeOf(built: Built, result: BattleOutcome["result"], ball?: Ball): BattleOutcome {
  const { battle, owner } = built;
  const hp: Record<number, number> = {};
  const participants: number[] = [];
  battle.p1.pokemon.forEach((pokemon) => {
    const uid = owner.get(pokemon)!;
    hp[uid] = pokemon.fainted ? 0 : pokemon.hp / pokemon.maxhp;
    if (pokemon.isActive || pokemon.previouslySwitchedIn > 0) participants.push(uid);
  });
  return { result, hp, participants, turns: Math.max(1, battle.turn), ball };
}

/** Engage le combat au tour par tour et renvoie la première vue. */
export function startBattle(state: GameState, dex: Dex): ActionResult<{ view: BattleView }> {
  const begun = beginBattle(state);
  if (!begun.ok) return begun;
  return { ok: true, state: begun.state, view: view(begun.state, build(begun.state, dex)) };
}

/** Vue du combat en cours, rejoué depuis la partie. */
export function battleView(state: GameState, dex: Dex): BattleView | null {
  if (!state.run?.encounter?.battle) return null;
  return view(state, build(state, dex));
}

/**
 * Joue un choix du joueur (« move 2 », « switch 3 »). Le Pokémon sauvage répond, le
 * tour se résout, et le combat se règle s'il est terminé ; la vue renvoyée est alors
 * celle du dernier tour (`view.ended`), pour l'animer avant l'écran de fin.
 */
export function playBattleChoice(
  state: GameState,
  dex: Dex,
  choice: string,
): ActionResult<{ view: BattleView }> {
  if (!state.run?.encounter?.battle) return fail("Aucun combat en cours.");
  const next = structuredClone(state);
  const built = build(next, dex);
  const { battle } = built;
  const played: [BattleSide, string][] = [];
  if (waiting(battle, "p2")) {
    let wild = wildChoice(next, battle);
    if (!battle.choose("p2", wild)) {
      wild = "default";
      battle.choose("p2", wild);
    }
    played.push(["p2", wild]);
  }
  if (!battle.choose("p1", choice)) return fail("Ce choix n'est pas possible maintenant.");
  played.push(["p1", choice]);
  // Le sauvage ne remplace jamais de K.O. (il est seul), mais il peut devoir rejouer.
  for (let guard = 0; guard < 3 && waiting(battle, "p2") && !waiting(battle, "p1"); guard++) {
    const wild = wildChoice(next, battle);
    if (!battle.choose("p2", wild)) break;
    played.push(["p2", wild]);
  }
  const recorded = recordBattleChoices(next, played);
  if (!recorded.ok) return recorded;
  if (battle.ended) {
    const result = battle.winner === PLAYER ? "won" : "lost";
    // La vue du dernier tour est prise avant le règlement, pour pouvoir l'animer.
    const last = view(recorded.state, built);
    const settled = settleBattle(recorded.state, dex, outcomeOf(built, result));
    if (!settled.ok) return settled;
    return { ok: true, state: settled.state, view: last };
  }
  return { ok: true, state: recorded.state, view: view(recorded.state, built) };
}

/** Lance une ball : capturé, le combat se règle ; raté, il continue. */
export function throwBattleBall(
  state: GameState,
  dex: Dex,
  ball: Ball,
): ActionResult<{ caught: boolean; chance: number; view: BattleView }> {
  if (!state.run?.encounter?.battle) return fail("Aucun combat en cours.");
  const built = build(state, dex);
  const enemy = built.battle.p2.pokemon[0]!;
  const thrown = throwBall(state, dex, ball, enemy.hp / enemy.maxhp);
  if (!thrown.ok) return thrown;
  if (!thrown.caught) {
    return { ...thrown, view: view(thrown.state, build(thrown.state, dex)) };
  }
  const last = view(thrown.state, built);
  const settled = settleBattle(thrown.state, dex, outcomeOf(built, "captured", ball));
  if (!settled.ok) return settled;
  return { ok: true, state: settled.state, caught: true, chance: thrown.chance, view: last };
}

/** Fuit le combat (impossible face à un gardien) : les PV perdus le restent. */
export function fleeBattle(state: GameState, dex: Dex): ActionResult {
  if (!state.run?.encounter?.battle) return fail("Aucun combat en cours.");
  return settleBattle(state, dex, outcomeOf(build(state, dex), "fled"));
}
