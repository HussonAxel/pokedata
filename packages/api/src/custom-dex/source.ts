/**
 * Format du fichier exporté depuis la ROM (`meta.format` = 1). Les nombres sont
 * les index internes du jeu : espèce, attaque, talent, objet, type, groupe
 * d'œufs. Les noms sont ceux, anglais, de la ROM.
 */
export type SourceStats = {
  hp: number;
  attack: number;
  defense: number;
  specialAttack: number;
  specialDefense: number;
  speed: number;
};

export type SourceEvolution = {
  methodId: number;
  param: number;
  /** Index d'espèce de l'évolution. */
  target: number;
  /** Forme de l'évolution (0 : forme de base). */
  targetForm: number;
};

export type SourcePokemon = {
  /** Index de la fiche dans la table du jeu. */
  id: number;
  species: number;
  form: number;
  name: string;
  /** `power` : forme de puissance (apparence de l'espèce, données de `powerOf`). */
  kind: "base" | "form" | "power";
  powerOf?: number;
  formName?: string;
  types: number[];
  stats: SourceStats;
  /** Talent 1, talent 2, talent caché ; 0 = aucun. */
  abilities: number[];
  evYield: SourceStats;
  catchRate: number;
  baseExp: number;
  /** Taux de femelles en %, ou genre unique. */
  gender: "male" | "female" | "genderless" | number;
  hatchCycles: number;
  baseFriendship: number;
  growthRate: number;
  eggGroups: number[];
  heldItems: { common: number; rare: number; veryRare: number };
  /** Décimètres et hectogrammes. */
  height: number;
  weight: number;
  /** [niveau, attaque] ; niveau 0 = à l'évolution. */
  levelMoves: [number, number][];
  /** Index dans `machines`. */
  machines: number[];
  evolutions: SourceEvolution[];
  eggMoves?: number[];
};

export type SourceMove = {
  id: number;
  name: string;
  type: number;
  category: "status" | "physical" | "special";
  power: number | null;
  accuracy: number | null;
  pp: number;
  priority: number;
  description: string;
};

export type SourceSlot = {
  species: number;
  form: number;
  minLevel: number;
  maxLevel: number;
  /** Probabilité de l'emplacement, en %. */
  rate: number;
};

export type SourceGroup = { method: string; encounterRate: number; slots: SourceSlot[] };

export type SourceTable = {
  id: number;
  zones: number[];
  /** Une seule entrée (`season: null`) quand les quatre saisons sont identiques. */
  seasons: { season: string | null; groups: SourceGroup[] }[];
};

export type SourceLocation = { id: number; name: string; tables: SourceTable[] };

export type CustomDexSource = {
  meta: { slug: string; title: string; generatedAt: string; romSha256: string; format: number };
  types: string[];
  abilities: { id: number; name: string; description: string }[];
  items: { id: number; name: string }[];
  moves: SourceMove[];
  machines: { index: number; label: string; move: number }[];
  pokemon: SourcePokemon[];
  locations: SourceLocation[];
};
