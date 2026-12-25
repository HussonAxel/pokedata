/** Régions dont les formes ont leur propre ligne dans les listes : Raichu d'Alola. */
const REGIONAL_FORMS = new Set(["alola", "galar", "hisui", "paldea"]);

/** Suffixe de forme d'une variété (`galar` pour `slowbro-galar`), vide pour la variété par défaut. */
export function formSuffix(variety: {
  identifier: string;
  isDefault: boolean;
  speciesIdentifier: string;
}) {
  const prefix = `${variety.speciesIdentifier}-`;

  return !variety.isDefault && variety.identifier.startsWith(prefix)
    ? variety.identifier.slice(prefix.length)
    : "";
}

export function isRegionalForm(suffix: string) {
  return REGIONAL_FORMS.has(suffix);
}

/** Une variété d'une espèce de la lignée. */
export type FamilyCandidate = {
  speciesId: number;
  pokemonId: number;
  identifier: string;
  isDefault: boolean;
};

/** Une façon d'évoluer, d'une variété à une autre : Miaouss de Galar → Berserkatt. */
export type EvolutionLink = { fromPokemonId: number | null; toPokemonId: number | null };

/** Dominants que leur identifiant ne rattache pas à leur forme : celui d'Ossatueur est d'Alola. */
const BASE_VARIETIES: Record<string, string> = { "marowak-totem": "marowak-alola" };

const segments = (identifier: string) => identifier.split("-");

/**
 * Lignée d'évolution d'une variété, dans l'ordre des stades, d'après les liens entre variétés
 * de la source. Chaque forme suit sa propre branche : Persian pour Miaouss, Berserkatt pour
 * Miaouss de Galar. Une évolution qui dépend du lieu garde ses deux issues (Osselait → Ossatueur
 * et Ossatueur d'Alola).
 *
 * Méga-Évolutions, Gigamax et formes spéciales n'évoluent pas elles-mêmes : leur lignée est celle
 * de la variété dont elles sont proches, rendue dans `base`.
 */
export function resolveEvolutionFamily<T extends FamilyCandidate, L extends EvolutionLink>(
  candidates: T[],
  links: L[],
  current: Pick<FamilyCandidate, "pokemonId" | "speciesId" | "identifier">,
) {
  const varieties = new Map(candidates.map((entry) => [entry.pokemonId, entry]));
  // Une variété absente de la génération consultée coupe la lignée (Pichu en première).
  const known = links.flatMap((link) => {
    const { fromPokemonId: from, toPokemonId: to } = link;
    return from !== null && to !== null && varieties.has(from) && varieties.has(to)
      ? [{ link, from, to }]
      : [];
  });
  const linked = new Set(known.flatMap(({ from, to }) => [from, to]));

  const base = baseVariety(candidates, linked, current);
  if (!base) return { base: null, stages: [] };

  const parentOf = (id: number) => known.find(({ to }) => to === id)?.from;
  let root = base.pokemonId;
  for (let parent = parentOf(root); parent !== undefined; parent = parentOf(root)) root = parent;

  const stages: (T & { evolvesFromPokemonId: number | null; links: L[] })[] = [];
  const visit = (id: number, parent: number | null) => {
    const variety = varieties.get(id);
    if (!variety || stages.some((stage) => stage.pokemonId === id)) return;
    stages.push({
      ...variety,
      evolvesFromPokemonId: parent,
      links: known.flatMap(({ link, from, to }) => (from === parent && to === id ? [link] : [])),
    });
    // Ordre des candidats, donc du Pokédex : Aquali avant Voltali.
    for (const { pokemonId } of candidates) {
      if (known.some(({ from, to }) => from === id && to === pokemonId)) visit(pokemonId, id);
    }
  };
  visit(root, null);

  return { base, stages };
}

/** Variété dont on suit la lignée : la variété consultée, ou la plus proche qui en a une. */
function baseVariety<T extends FamilyCandidate>(
  candidates: T[],
  linked: Set<number>,
  current: Pick<FamilyCandidate, "pokemonId" | "speciesId" | "identifier">,
) {
  const sameSpecies = candidates.filter((entry) => entry.speciesId === current.speciesId);
  const own = sameSpecies.find((entry) => entry.pokemonId === current.pokemonId);
  if (linked.has(current.pokemonId)) return own;

  const evolving = sameSpecies.filter((entry) => linked.has(entry.pokemonId));
  const words = segments(BASE_VARIETIES[current.identifier] ?? current.identifier);
  const likeness = (entry: T) =>
    segments(entry.identifier).filter((word) => words.includes(word)).length;

  // À égalité, la variété par défaut : Méga-Dracaufeu X suit Dracaufeu.
  const [closest] = [...evolving].sort(
    (a, b) => likeness(b) - likeness(a) || Number(b.isDefault) - Number(a.isDefault),
  );
  return closest ?? own;
}

type GenerationCondition = {
  generationId: number;
  versionGroupId: number | null;
  triggerId: number | null;
  regionId: number | null;
  location: string | null;
  minimumBeauty: number | null;
};

/** Générations dont un jeu a des Concours, seuls à mesurer la Beauté (Barpau). */
const CONTEST_GENERATIONS = new Set([3, 4, 6, 8]);

/** Déclencheurs propres à un jeu : tours d'Isolarmure, styles de Légendes : Arceus. */
const GAME_TRIGGERS = new Set([6, 7, 11, 12]);

/**
 * Légendes : Arceus remplace les échanges et les objets tenus par des objets à utiliser. Aucun
 * autre jeu ne le permet, pas même Légendes : Z-A.
 */
const LEGENDS_ARCEUS = 24;

/** Bonheur à atteindre pour évoluer. La source ne garde que la valeur récente. */
export const evolutionHappiness = (generationId: number) => (generationId < 8 ? 220 : 160);

/**
 * Conditions valables à la génération consultée. Un lieu n'existe que dans les jeux
 * de sa génération (Forêt Vestigion : 4e et Diamant Étincelant). Les autres conditions
 * restent valables ensuite, sauf si une génération plus récente redéfinit le même
 * déclencheur au même endroit (Nymphali : affection en 6e, bonheur en 8e).
 *
 * Quand la génération n'en a aucune à elle, les plus récentes d'avant servent de repère.
 *
 * `onlyInArceus` signale une méthode de Légendes : Arceus à côté de celles des autres jeux.
 */
export function conditionsForGeneration<T extends GenerationCondition>(
  conditions: T[],
  generationId: number,
) {
  const past = conditions.filter((entry) => entry.generationId <= generationId);
  const general = past.filter((entry) => entry.location === null);
  const valid = past.filter((entry) => {
    if (entry.location !== null) return entry.generationId === generationId;
    if (entry.minimumBeauty !== null && !CONTEST_GENERATIONS.has(generationId)) return false;
    if (GAME_TRIGGERS.has(entry.triggerId ?? 0) && entry.generationId < generationId) return false;
    return !general.some(
      (other) =>
        other.triggerId === entry.triggerId &&
        other.regionId === entry.regionId &&
        other.generationId > entry.generationId,
    );
  });
  const elsewhere = valid.filter((entry) => entry.versionGroupId !== LEGENDS_ARCEUS);
  const latest = Math.max(...past.map((entry) => entry.generationId));
  const kept = !valid.length
    ? past.filter((entry) => entry.generationId === latest)
    : elsewhere.length
      ? valid.filter(
          (entry) => entry.versionGroupId !== LEGENDS_ARCEUS || entry.generationId === generationId,
        )
      : valid;

  return kept.map((entry) => ({
    ...entry,
    onlyInArceus: elsewhere.length > 0 && entry.versionGroupId === LEGENDS_ARCEUS,
  }));
}

type LocatedLink = EvolutionLink & {
  evolvedSpeciesId: number;
  region: string | null;
  requiredFormId: number | null;
  requiredForm: string | null;
  triggerItem: string | null;
};

/**
 * Précise ce qui départage deux issues : la région à éviter pour obtenir la forme ordinaire
 * (Osselait devient Ossatueur hors d'Alola), et la forme de départ quand elle décide du
 * résultat (Cheniti Cape Sable) ou de l'objet (Théffroi Forme Authentique).
 */
export function describeLinks<L extends LocatedLink>(links: L[]) {
  return links.map((link) => {
    const siblings = links.filter(
      (other) =>
        other.fromPokemonId === link.fromPokemonId &&
        other.evolvedSpeciesId === link.evolvedSpeciesId,
    );
    const outcomes = new Set(siblings.map((entry) => `${entry.toPokemonId}:${entry.triggerItem}`));
    const forms = new Set(siblings.map((entry) => entry.requiredFormId));
    const elsewhere = siblings.find(
      (other) => other.region !== null && other.toPokemonId !== link.toPokemonId,
    );

    return {
      ...link,
      outsideRegion: link.region === null ? (elsewhere?.region ?? null) : null,
      requiredForm: outcomes.size > 1 && forms.size > 1 ? link.requiredForm : null,
    };
  });
}
