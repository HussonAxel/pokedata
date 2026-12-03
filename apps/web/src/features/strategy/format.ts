/** Part d'usage (0..1) en pourcentage français : « 32,8 % ». */
export const formatShare = (share: number) =>
  share.toLocaleString("fr", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

/** Nom d'un format : « OU », « VGC 2022 », précédé de sa génération si demandé. */
export const formatFormatName = (
  format: { name: string; generationId: number },
  withGen = false,
) => (withGen ? `G${format.generationId} ${format.name}` : format.name);

const NATURES: Record<string, string> = {
  Hardy: "Hardi",
  Lonely: "Solo",
  Brave: "Brave",
  Adamant: "Rigide",
  Naughty: "Mauvais",
  Bold: "Assuré",
  Docile: "Docile",
  Relaxed: "Relax",
  Impish: "Malin",
  Lax: "Lâche",
  Timid: "Timide",
  Hasty: "Pressé",
  Serious: "Sérieux",
  Jolly: "Jovial",
  Naive: "Naïf",
  Modest: "Modeste",
  Mild: "Doux",
  Quiet: "Discret",
  Bashful: "Pudique",
  Rash: "Foufou",
  Calm: "Calme",
  Gentle: "Gentil",
  Sassy: "Malpoli",
  Careful: "Prudent",
  Quirky: "Bizarre",
};

/** Nature Showdown (anglais) en français. */
export const formatNature = (nature: string) => NATURES[nature] ?? nature;

const STATS = ["hp", "atk", "def", "spa", "spd", "spe"] as const;
type Stat = (typeof STATS)[number];

const STAT_LABELS: Record<Stat, string> = {
  hp: "PV",
  atk: "Att.",
  def: "Déf.",
  spa: "Att. Spé.",
  spd: "Déf. Spé.",
  spe: "Vit.",
};

/** Identifiant PokéAPI de la statistique, pour sa couleur (`data-stat` dans globals.css). */
const STAT_IDENTIFIERS: Record<Stat, string> = {
  hp: "hp",
  atk: "attack",
  def: "defense",
  spa: "special-attack",
  spd: "special-defense",
  spe: "speed",
};

export type EvPart = { stat: string; value: number; label: string };

/** EV non nuls, dans l'ordre des statistiques. */
export function evParts(evs: Partial<Record<string, number>>): EvPart[] {
  return STATS.filter((stat) => evs[stat]).map((stat) => ({
    stat: STAT_IDENTIFIERS[stat],
    value: evs[stat]!,
    label: STAT_LABELS[stat],
  }));
}

/** EV en texte : « 252 Att. / 4 Déf. / 252 Vit. ». */
export const formatEvs = (evs: Partial<Record<string, number>>) =>
  evParts(evs)
    .map(({ value, label }) => `${value} ${label}`)
    .join(" / ");

// Natures dans l'ordre de `NATURES` : ligne = stat augmentée, colonne = stat diminuée.
const NATURE_STATS: Stat[] = ["atk", "def", "spe", "spa", "spd"];

/** Effet d'une nature Showdown : stats augmentée et diminuée, `null` si neutre. */
export function natureEffect(nature: string) {
  const index = Object.keys(NATURES).indexOf(nature);
  const up = NATURE_STATS[Math.floor(index / 5)];
  const down = NATURE_STATS[index % 5];
  if (index < 0 || !up || !down || up === down) return null;
  const part = (stat: Stat) => ({ stat: STAT_IDENTIFIERS[stat], label: STAT_LABELS[stat] });
  return { up: part(up), down: part(down) };
}

/** Répartition Smogon `"Jolly:0/252/4/0/0/252"` -> nature et EV. */
export function parseSpread(spread: string) {
  const [nature = "", values = ""] = spread.split(":");
  const evs = Object.fromEntries(
    values.split("/").map((value, index) => [STATS[index], Number(value)]),
  );
  return { nature: formatNature(nature), evs };
}
