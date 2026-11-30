import { baseStatTotal, statAtLevel } from "./levels";
import { nextRandom } from "./random";
import type { DuelLog, GameState } from "./state";
import { bestEffectiveness } from "./type-chart";
import type { Species } from "./types";

/*
 * Résolution automatique des combats (V1). Chaque duel est calculé, pas simulé tour
 * par tour : on compte combien d'attaques chaque camp doit porter pour mettre l'autre
 * K.O., et le plus rapide frappe en premier. Les dégâts suivent la formule des jeux,
 * avec une attaque de puissance 70 du meilleur type de l'attaquant.
 */

export interface Fighter {
  species: Species;
  level: number;
  /** PV restants en fraction, de 0 à 1. */
  hp: number;
}

const MOVE_POWER = 70;
const STAB = 1.5;

/** Dégâts d'une attaque, en PV, avant la variation aléatoire. */
export function damage(attacker: Fighter, defender: Fighter): number {
  const physical = attacker.species.stats.attack >= attacker.species.stats.spAttack;
  const attack = statAtLevel(attacker.species, physical ? "attack" : "spAttack", attacker.level);
  const defense = statAtLevel(defender.species, physical ? "defense" : "spDefense", defender.level);
  const multiplier = bestEffectiveness(attacker.species.types, defender.species.types);
  const base = (((2 * attacker.level) / 5 + 2) * MOVE_POWER * attack) / defense / 50 + 2;
  return base * multiplier * STAB;
}

const maxHp = (fighter: Fighter) => statAtLevel(fighter.species, "hp", fighter.level);
const speed = (fighter: Fighter) => statAtLevel(fighter.species, "speed", fighter.level);

/** Attaques nécessaires pour mettre `defender` K.O. (Infinity si l'attaquant ne le touche pas). */
function hitsToKo(attacker: Fighter, defender: Fighter, roll: number): number {
  const hit = damage(attacker, defender) * roll;
  return hit > 0 ? Math.ceil((defender.hp * maxHp(defender)) / hit) : Number.POSITIVE_INFINITY;
}

/** Note d'un allié face à un adversaire : plus elle est haute, plus le duel est favorable. */
export function matchupScore(ally: Fighter, enemy: Fighter): number {
  const ours = hitsToKo(ally, enemy, 0.925);
  const theirs = hitsToKo(enemy, ally, 0.925);
  if (ours === Number.POSITIVE_INFINITY) return 0;
  return theirs / ours;
}

export interface DuelResult {
  won: boolean;
  allyHp: number;
  enemyHp: number;
}

/** Un duel jusqu'au K.O. de l'un des deux. Les dégâts varient de 85 à 100 %. */
export function duel(state: GameState, ally: Fighter, enemy: Fighter): DuelResult {
  const allyRoll = 0.85 + 0.15 * nextRandom(state);
  const enemyRoll = 0.85 + 0.15 * nextRandom(state);
  const ours = hitsToKo(ally, enemy, allyRoll);
  const theirs = hitsToKo(enemy, ally, enemyRoll);
  if (ours === Number.POSITIVE_INFINITY && theirs === Number.POSITIVE_INFINITY) {
    // Personne ne peut toucher l'autre : l'allié se retire sans dégâts.
    return { won: false, allyHp: ally.hp, enemyHp: enemy.hp };
  }
  const allyFirst = speed(ally) >= speed(enemy);
  const won = allyFirst ? ours <= theirs : ours < theirs;
  if (won) {
    const hitsTaken = allyFirst ? ours - 1 : ours;
    const lost = (hitsTaken * damage(enemy, ally) * enemyRoll) / maxHp(ally);
    return { won, allyHp: Math.max(0.01, ally.hp - lost), enemyHp: 0 };
  }
  const hitsDealt = allyFirst ? theirs : theirs - 1;
  const lost = (hitsDealt * damage(ally, enemy) * allyRoll) / maxHp(enemy);
  return { won, allyHp: 0, enemyHp: Math.max(0.01, enemy.hp - lost) };
}

export interface FightResult {
  won: boolean;
  duels: DuelLog[];
  /** PV restants de chaque allié, par uid. */
  hp: Map<number, number>;
}

/**
 * Combat d'une équipe contre un adversaire : à chaque duel, l'allié valide le mieux
 * placé (type et stats) entre en jeu. L'équipe perd quand plus personne ne peut combattre.
 */
export function fight(
  state: GameState,
  team: { uid: number; fighter: Fighter }[],
  enemy: Fighter,
): FightResult {
  const hp = new Map(team.map((member) => [member.uid, member.fighter.hp]));
  const duels: DuelLog[] = [];
  const benched = new Set<number>();
  let enemyHp = enemy.hp;

  while (enemyHp > 0) {
    const current = { ...enemy, hp: enemyHp };
    const candidates = team
      .filter((member) => (hp.get(member.uid) ?? 0) > 0 && !benched.has(member.uid))
      .map((member) => ({ ...member, fighter: { ...member.fighter, hp: hp.get(member.uid)! } }))
      .sort((a, b) => matchupScore(b.fighter, current) - matchupScore(a.fighter, current));
    const champion = candidates[0];
    if (!champion) break;

    const result = duel(state, champion.fighter, current);
    if (!result.won && result.allyHp > 0) benched.add(champion.uid);
    hp.set(champion.uid, result.allyHp);
    enemyHp = result.enemyHp;
    duels.push({
      uid: champion.uid,
      speciesId: champion.fighter.species.id,
      won: result.won,
      multiplier: bestEffectiveness(champion.fighter.species.types, enemy.species.types),
      enemyMultiplier: bestEffectiveness(enemy.species.types, champion.fighter.species.types),
      allyHp: result.allyHp,
      enemyHp: result.enemyHp,
    });
  }
  return { won: enemyHp <= 0, duels, hp };
}

/** Expérience donnée par un adversaire vaincu, à partager entre les participants. */
export const xpReward = (enemy: Fighter) =>
  Math.floor((baseStatTotal(enemy.species) * enemy.level) / 4);
