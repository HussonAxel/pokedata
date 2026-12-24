/**
 * Repères d'une statistique de base parmi les espèces de la génération 9 : la plus faible de
 * chaque cinquième du bas, du haut, et des 7 % du haut. Une valeur se juge face aux autres
 * Pokémon, pas dans l'absolu : 95 est haut en Défense, moyen en Attaque.
 */
const STAT_MARKS: Record<string, { low: number; high: number; top: number }> = {
  hp: { low: 50, high: 90, top: 108 },
  attack: { low: 50, high: 104, top: 125 },
  defense: { low: 48, high: 95, top: 120 },
  "special-attack": { low: 44, high: 95, top: 122 },
  "special-defense": { low: 48, high: 90, top: 110 },
  speed: { low: 40, high: 94, top: 110 },
};

/** La statistique est-elle parmi les 20 % les plus hautes ? */
export const isHighStat = (identifier: string, value: number) =>
  value >= (STAT_MARKS[identifier]?.high ?? 100);

type Stat = { identifier: string; value: number };
type Matchup = { name: string; multiplier: number };

const LIST = new Intl.ListFormat("fr", { type: "conjunction" });

/** « Attaquant physique très rapide et résistant », d'après les statistiques de base. */
export function describeRole(stats: Stat[]) {
  const base = (identifier: string) =>
    stats.find((stat) => stat.identifier === identifier)?.value ?? 0;
  const marks = (identifier: string) => STAT_MARKS[identifier]!;

  const attack = base("attack");
  // Avant la deuxième génération, une seule statistique « Spécial ».
  const special = base("special-attack") || base("special");
  const attackLevel = attack / marks("attack").high;
  const specialLevel = special / marks("special-attack").high;
  const offense = Math.max(attackLevel, specialLevel);

  const hp = base("hp");
  const defense = base("defense");
  const specialDefense = base("special-defense") || base("special");
  // Endurance d'un Pokémon moyen : 1. Les PV comptent des deux côtés.
  const physicalBulk = (hp * defense) / (68 * 70);
  const specialBulk = (hp * specialDefense) / (68 * 67);
  const bulk = (physicalBulk + specialBulk) / 2;

  const speed = base("speed");
  const traits = [
    speed >= marks("speed").top
      ? "très rapide"
      : speed >= marks("speed").high
        ? "rapide"
        : speed <= marks("speed").low
          ? "lent"
          : null,
  ];

  let role: string;
  if (offense >= 1) {
    role =
      Math.abs(attackLevel - specialLevel) < 0.12
        ? "Attaquant mixte"
        : attackLevel > specialLevel
          ? "Attaquant physique"
          : "Attaquant spécial";
    traits.push(bulk >= 1.7 ? "résistant" : bulk <= 0.75 ? "fragile" : null);
  } else if (bulk >= 1.5) {
    role =
      physicalBulk > specialBulk * 1.4
        ? "Défenseur physique"
        : specialBulk > physicalBulk * 1.4
          ? "Défenseur spécial"
          : "Défenseur solide";
  } else {
    role = "Pokémon polyvalent";
    traits.push(bulk <= 0.6 ? "fragile" : null);
  }

  return [role, LIST.format(traits.filter((trait) => trait !== null))].filter(Boolean).join(" ");
}

/** « Craint surtout les attaques Glace (×4), puis Dragon et Fée. Insensible à Électrik. » */
export function describeMatchups(matchups: Matchup[]) {
  const names = (multiplier: number) =>
    matchups.filter((entry) => entry.multiplier === multiplier).map((entry) => entry.name);
  const [double, single, immune] = [names(4), names(2), names(0)];

  const sentences: string[] = [];
  if (double.length) {
    sentences.push(
      `Craint surtout les attaques ${LIST.format(double)} (×4)${
        single.length ? `, puis ${LIST.format(single)}` : ""
      }.`,
    );
  } else if (single.length) {
    sentences.push(`Craint les attaques ${LIST.format(single)}.`);
  } else {
    sentences.push("Aucune faiblesse de type.");
  }
  if (immune.length) sentences.push(`Insensible aux attaques ${LIST.format(immune)}.`);
  return sentences.join(" ");
}

/** Le Pokémon en deux phrases : son rôle, puis ce qu'il craint. */
export const describePokemon = (stats: Stat[], matchups: Matchup[]) =>
  `${describeRole(stats)}. ${describeMatchups(matchups)}`;
