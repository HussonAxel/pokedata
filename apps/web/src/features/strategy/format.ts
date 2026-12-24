/** Part d'usage (0..1) en pourcentage français : « 32,8 % ». */
export const formatShare = (share: number) =>
  share.toLocaleString("fr", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

/** Pokémon Champions suit les règles de la génération 9, mais ses formats se jouent à part. */
export const isChampions = (format: { id: string }) => format.id.startsWith("gen9champions");

/** Jeu ou génération d'un format, pour le situer : « Champions », « Gen 9 ». */
export const formatEdition = (format: { id: string; generationId: number }) =>
  isChampions(format) ? "Champions" : `Gen ${format.generationId}`;

/** Nom d'un format : « OU », « Champions OU », précédé de sa génération si demandé : « G8 OU ». */
export const formatFormatName = (
  format: { id: string; name: string; generationId: number },
  withGen = false,
) => {
  if (isChampions(format)) return `Champions ${format.name}`;
  return withGen ? `G${format.generationId} ${format.name}` : format.name;
};

const MONTH = new Intl.DateTimeFormat("fr", { month: "long", year: "numeric", timeZone: "UTC" });

/** Mois des statistiques : `2026-11` -> « novembre 2026 ». */
export const formatPeriod = (period: string) => MONTH.format(new Date(`${period}-01T00:00:00Z`));

/** Origine des statistiques d'un format : « 568 176 combats · Smogon, novembre 2026 ». */
export const formatSource = (format: { battles: number; period: string | null }) =>
  `${format.battles.toLocaleString("fr-FR")} combats · Smogon${
    format.period ? `, ${formatPeriod(format.period)}` : ""
  }`;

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

/** Formats mis en avant, faute de savoir ce que joue le visiteur : ils couvrent double et simple. */
const FEATURED = 4;

/** Formats de la dernière génération les plus récents, puis les plus joués. */
export function featuredFormats<
  T extends { id: string; generationId: number; battles: number; period: string | null },
>(formats: T[]): T[] {
  const generation = Math.max(...formats.map((format) => format.generationId));
  const current = formats.filter((format) => format.generationId === generation);
  const latest = current
    .map((format) => format.period ?? "")
    .sort()
    .at(-1);
  return current
    .filter((format) => (format.period ?? "") === latest)
    .sort((a, b) => b.battles - a.battles)
    .slice(0, FEATURED);
}
