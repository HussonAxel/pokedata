import {
  ENCOUNTER_METHODS,
  SEASONS,
  evolutionMethod,
  growthRateName,
  typeIdentifier,
} from "./labels";
import { createNameMatcher, slugify } from "./names";
import type { CustomDexSource, SourcePokemon, SourceStats } from "./source";

/** Une entrée du catalogue PokéAPI, avec ses noms anglais (pour rapprocher) et français. */
export type CatalogName = { id: number; identifier: string; en: string; fr: string | null };

export type CatalogNames = {
  species: CatalogName[];
  moves: CatalogName[];
  abilities: CatalogName[];
  items: CatalogName[];
  locations: CatalogName[];
  eggGroups: CatalogName[];
};

/** Variété non par défaut du catalogue : `zigzagoon-galar`, `charizard-mega-x`. */
export type CatalogVariety = {
  id: number;
  identifier: string;
  speciesId: number;
  types: string[];
  /** PV, Attaque, Défense, Attaque spéciale, Défense spéciale, Vitesse. */
  stats: number[];
};

export type Catalog = CatalogNames & { varieties: CatalogVariety[] };

/** Ce qu'une liste ou un lien affiche d'un Pokémon. */
export type PokemonRef = {
  identifier: string;
  /** Nom de l'espèce. */
  name: string;
  /** Nom complet de la forme : « Zigzaton de Galar », « Méga-Dracaufeu X ». */
  fullName: string;
  /** Forme régionale, Méga, forme de puissance ; absent pour la forme de base. */
  formLabel: string | null;
  /** Numéro national, pour le lien vers le Pokédex du site. */
  nationalId: number | null;
  /** Identifiant PokéAPI du sprite : celui de la variété reconnue, sinon de l'espèce. */
  spriteId: number | null;
  types: string[];
};

export type MoveRow = {
  name: string;
  /** Identifiant PokéAPI, quand l'attaque existe dans les jeux officiels. */
  identifier: string | null;
  type: string;
  category: "status" | "physical" | "special";
  power: number | null;
  accuracy: number | null;
  pp: number;
};

export type EncounterRow = {
  location: { identifier: string; name: string };
  area: string | null;
  season: string | null;
  method: string;
  minLevel: number;
  maxLevel: number;
  rate: number;
};

type Entry = {
  source: SourcePokemon;
  ref: PokemonRef;
  englishName: string;
  /** Identifiant PokéAPI de l'espèce, pour le lien vers le Pokédex national. */
  speciesIdentifier: string | null;
};

type LocationModel = {
  identifier: string;
  name: string;
  areas: {
    label: string | null;
    seasons: {
      season: string | null;
      groups: {
        method: string;
        rows: { pokemon: PokemonRef; minLevel: number; maxLevel: number; rate: number }[];
      }[];
    }[];
  }[];
};

export type DexModel = ReturnType<typeof buildDexModel>;

const STAT_ORDER: [keyof SourceStats, string][] = [
  ["hp", "hp"],
  ["attack", "attack"],
  ["defense", "defense"],
  ["specialAttack", "special-attack"],
  ["specialDefense", "special-defense"],
  ["speed", "speed"],
];

const formKey = (species: number, form: number) => `${species}:${form}`;

/** Identifiant unique dans un ensemble : `route-19`, puis `route-19-2`… */
function uniqueIdentifier(taken: Set<string>, base: string) {
  let identifier = base || "inconnu";
  for (let n = 2; taken.has(identifier); n += 1) identifier = `${base}-${n}`;
  taken.add(identifier);
  return identifier;
}

/** Les noms de lieux se répètent d'une région à l'autre (« Route 19 ») : on préfère Unys. */
function createLocationMatcher(locations: CatalogName[]) {
  const byName = new Map<string, CatalogName[]>();
  for (const location of locations) {
    const key = slugify(location.en);
    byName.set(key, [...(byName.get(key) ?? []), location]);
  }
  return (name: string) => {
    const candidates = byName.get(slugify(name)) ?? [];
    return candidates.find((entry) => entry.identifier.includes("unova")) ?? candidates[0];
  };
}

const REGIONS: Record<string, string> = {
  alola: "d’Alola",
  galar: "de Galar",
  hisui: "de Hisui",
  paldea: "de Paldea",
};

const SOURCE_STATS: (keyof SourceStats)[] = [
  "hp",
  "attack",
  "defense",
  "specialAttack",
  "specialDefense",
  "speed",
];

/**
 * Variété du catalogue qui correspond à une forme de la ROM : mêmes statistiques
 * et mêmes types, sinon mêmes types seulement, à condition qu'une seule variété
 * de l'espèce convienne. Les formes cosmétiques (Pikachu à casquette) restent
 * ainsi sans nom plutôt que d'en recevoir un au hasard.
 */
function matchVariety(source: SourcePokemon, candidates: CatalogVariety[], taken: Set<number>) {
  const types = source.types.map(typeIdentifier).join("/");
  const stats = SOURCE_STATS.map((key) => source.stats[key]).join("/");
  const free = candidates.filter(
    (variety) => !taken.has(variety.id) && variety.types.join("/") === types,
  );
  const exact = free.filter((variety) => variety.stats.join("/") === stats);
  const found = exact.length === 1 ? exact[0] : free.length === 1 ? free[0] : undefined;
  if (found) taken.add(found.id);
  return found;
}

/** Libellé court et nom complet d'une forme, d'après son suffixe PokéAPI ou sa nature. */
function describeForm(
  name: string,
  source: SourcePokemon,
  suffix: string | null,
  donorName: string | undefined,
): { formLabel: string | null; fullName: string } {
  if (source.kind === "base") return { formLabel: null, fullName: name };
  if (source.kind === "power") {
    const donor = donorName ?? "?";
    return { formLabel: `Puissance de ${donor}`, fullName: `${name} (puissance de ${donor})` };
  }
  if (suffix) {
    const [first = "", ...rest] = suffix.split("-");
    const region = REGIONS[first];
    if (region) {
      const detail = rest.length ? ` (${rest.join(" ")})` : "";
      return { formLabel: `${region}${detail}`, fullName: `${name} ${region}${detail}` };
    }
    if (first === "mega") {
      const letter = rest.length ? ` ${rest.join(" ").toUpperCase()}` : "";
      return { formLabel: `Méga${letter}`, fullName: `Méga-${name}${letter}` };
    }
    if (first === "gmax") return { formLabel: "Gigamax", fullName: `${name} Gigamax` };
    const label = suffix.replaceAll("-", " ");
    return { formLabel: label, fullName: `${name} (${label})` };
  }
  if (source.formName === "Mega") return { formLabel: "Méga", fullName: `Méga-${name}` };
  const formLabel = source.formName ?? `Forme ${source.form}`;
  return { formLabel, fullName: `${name} (${formLabel})` };
}

/**
 * Modèle de lecture d'un Pokédex modifié : les données de la ROM, avec les noms
 * français du catalogue et les index inverses (lieux d'un Pokémon, ascendants
 * d'une évolution). Construit une fois par import, puis gardé en mémoire.
 */
export function buildDexModel(source: CustomDexSource, catalog: Catalog) {
  const asEntries = (rows: CatalogName[]) => rows.map((row) => ({ name: row.en, value: row }));
  const matchSpecies = createNameMatcher(asEntries(catalog.species));
  const matchMove = createNameMatcher(asEntries(catalog.moves));
  const matchAbility = createNameMatcher(asEntries(catalog.abilities));
  const matchItem = createNameMatcher(asEntries(catalog.items));
  const matchLocation = createLocationMatcher(catalog.locations);
  const eggGroups = new Map(catalog.eggGroups.map((row) => [row.id, row]));

  const moves = new Map<number, MoveRow>();
  for (const move of source.moves) {
    const match = matchMove(move.name);
    moves.set(move.id, {
      name: match?.fr ?? move.name,
      identifier: match?.identifier ?? null,
      type: typeIdentifier(move.type),
      category: move.category,
      // Puissance variable (Riposte, Balayage…) : le jeu stocke 1.
      power: move.power !== null && move.power > 1 ? move.power : null,
      accuracy: move.accuracy,
      pp: move.pp,
    });
  }
  const moveRow = (id: number) => moves.get(id);

  const abilities = new Map(
    source.abilities.map((ability) => {
      const match = matchAbility(ability.name);
      return [
        ability.id,
        {
          name: match?.fr ?? ability.name,
          identifier: match?.identifier ?? null,
          // Le texte du jeu n'est utile que si le talent est inconnu du catalogue.
          description: match ? null : ability.description,
        },
      ];
    }),
  );

  const items = new Map(
    source.items.map((item) => [item.id, matchItem(item.name)?.fr ?? item.name]),
  );
  const itemName = (id: number) => items.get(id) ?? `Objet ${id}`;

  // Formes de base d'abord : les formes et formes de puissance en reprennent le nom.
  const entries: Entry[] = [];
  const bySpeciesForm = new Map<string, Entry>();
  const taken = new Set<string>();
  const bases = new Map<number, Entry>();
  for (const pokemon of source.pokemon.filter((row) => row.kind === "base")) {
    const match = matchSpecies(pokemon.name);
    const entry: Entry = {
      source: pokemon,
      englishName: pokemon.name,
      speciesIdentifier: match?.identifier ?? null,
      ref: {
        identifier: uniqueIdentifier(taken, match?.identifier ?? slugify(pokemon.name)),
        name: match?.fr ?? pokemon.name,
        fullName: match?.fr ?? pokemon.name,
        formLabel: null,
        nationalId: match?.id ?? null,
        spriteId: match?.id ?? null,
        types: pokemon.types.map(typeIdentifier),
      },
    };
    bases.set(pokemon.species, entry);
  }
  const varietiesBySpecies = new Map<number, CatalogVariety[]>();
  for (const variety of catalog.varieties) {
    varietiesBySpecies.set(variety.speciesId, [
      ...(varietiesBySpecies.get(variety.speciesId) ?? []),
      variety,
    ]);
  }
  const takenVarieties = new Set<number>();
  for (const pokemon of source.pokemon) {
    const base = bases.get(pokemon.species);
    if (!base) continue;
    let entry = base;
    if (pokemon.kind !== "base") {
      const donor = pokemon.powerOf === undefined ? undefined : bases.get(pokemon.powerOf);
      const variety =
        pokemon.kind === "form" && base.ref.nationalId !== null
          ? matchVariety(pokemon, varietiesBySpecies.get(base.ref.nationalId) ?? [], takenVarieties)
          : undefined;
      const varietySuffix =
        variety &&
        base.speciesIdentifier &&
        variety.identifier.startsWith(`${base.speciesIdentifier}-`)
          ? variety.identifier.slice(base.speciesIdentifier.length + 1)
          : null;
      const suffix =
        pokemon.kind === "power"
          ? `puissance-${donor?.ref.identifier ?? pokemon.powerOf}`
          : (varietySuffix ?? `forme-${pokemon.form}`);
      entry = {
        source: pokemon,
        englishName: pokemon.name,
        speciesIdentifier: base.speciesIdentifier,
        ref: {
          identifier: uniqueIdentifier(taken, `${base.ref.identifier}-${suffix}`),
          name: base.ref.name,
          ...describeForm(base.ref.name, pokemon, varietySuffix, donor?.ref.name),
          nationalId: base.ref.nationalId,
          spriteId: variety?.id ?? base.ref.spriteId,
          types: pokemon.types.map(typeIdentifier),
        },
      };
    }
    entries.push(entry);
    bySpeciesForm.set(formKey(pokemon.species, pokemon.form), entry);
  }
  const byIdentifier = new Map(entries.map((entry) => [entry.ref.identifier, entry]));
  /** Une forme sans fiche propre (Zarbi, saisons de Vivaldaim) se rabat sur l'espèce. */
  const resolve = (species: number, form: number) =>
    bySpeciesForm.get(formKey(species, form)) ?? bySpeciesForm.get(formKey(species, 0));

  const evolutionNames = {
    item: itemName,
    move: (id: number) => moveRow(id)?.name ?? `Attaque ${id}`,
    species: (id: number) => resolve(id, 0)?.ref.name ?? `Espèce ${id}`,
  };
  const evolvesFrom = new Map<Entry, { pokemon: PokemonRef; method: string }[]>();
  for (const entry of entries) {
    if (entry.source.kind === "power") continue;
    for (const evolution of entry.source.evolutions) {
      const target = resolve(evolution.target, evolution.targetForm);
      if (!target) continue;
      evolvesFrom.set(target, [
        ...(evolvesFrom.get(target) ?? []),
        {
          pokemon: entry.ref,
          method: evolutionMethod(evolution.methodId, evolution.param, evolutionNames),
        },
      ]);
    }
  }

  const powerForms = new Map<number, Entry[]>();
  for (const entry of entries) {
    if (entry.source.kind !== "power") continue;
    powerForms.set(entry.source.species, [...(powerForms.get(entry.source.species) ?? []), entry]);
  }

  // Lieux : les emplacements d'un même Pokémon sont additionnés dans chaque mode de rencontre.
  const takenLocations = new Set<string>();
  const encounters = new Map<Entry, EncounterRow[]>();
  const locations: LocationModel[] = source.locations.map((location) => {
    const match = matchLocation(location.name);
    const ref = {
      identifier: uniqueIdentifier(takenLocations, slugify(location.name)),
      name: match?.fr ?? location.name,
    };
    const areas = location.tables.map((table, index) => {
      const area = location.tables.length > 1 ? `Zone ${index + 1}` : null;
      return {
        label: area,
        seasons: table.seasons.map(({ season, groups }) => ({
          season: season ? (SEASONS[season] ?? season) : null,
          groups: groups.map((group) => {
            const method = ENCOUNTER_METHODS[group.method] ?? group.method;
            const merged = new Map<Entry, { minLevel: number; maxLevel: number; rate: number }>();
            for (const slot of group.slots) {
              const entry = resolve(slot.species, slot.form);
              if (!entry) continue;
              const previous = merged.get(entry);
              merged.set(entry, {
                minLevel: Math.min(previous?.minLevel ?? slot.minLevel, slot.minLevel),
                maxLevel: Math.max(previous?.maxLevel ?? slot.maxLevel, slot.maxLevel),
                rate: (previous?.rate ?? 0) + slot.rate,
              });
            }
            const rows = [...merged]
              .map(([entry, row]) => ({ entry, ...row }))
              .sort((a, b) => b.rate - a.rate || a.entry.ref.name.localeCompare(b.entry.ref.name));
            for (const { entry, ...row } of rows) {
              encounters.set(entry, [
                ...(encounters.get(entry) ?? []),
                {
                  location: ref,
                  area,
                  season: season ? (SEASONS[season] ?? season) : null,
                  method,
                  ...row,
                },
              ]);
            }
            return {
              method,
              rows: rows.map(({ entry, ...row }) => ({ pokemon: entry.ref, ...row })),
            };
          }),
        })),
      };
    });
    return { ...ref, areas };
  });
  const locationByIdentifier = new Map(
    locations.map((location) => [location.identifier, location]),
  );

  function detail(identifier: string) {
    const entry = byIdentifier.get(identifier);
    if (!entry) return null;
    const pokemon = entry.source;
    const base = bases.get(pokemon.species);
    const donor = pokemon.powerOf === undefined ? undefined : bases.get(pokemon.powerOf);

    const abilityRows = pokemon.abilities
      .map((id, slot) => {
        const ability = abilities.get(id);
        return ability && id ? { ...ability, hidden: slot === 2 } : null;
      })
      .filter((row) => row !== null)
      // Un talent répété (Poussacha : Engrais, Engrais, Protéen) ne s'affiche qu'une fois.
      .filter(
        (row, index, rows) =>
          rows.findIndex((other) => other.name === row.name && other.hidden === row.hidden) ===
          index,
      );

    const gender = pokemon.gender;
    const held = [
      ["Commun (50 %)", pokemon.heldItems.common],
      ["Rare (5 %)", pokemon.heldItems.rare],
      ["Très rare (1 %)", pokemon.heldItems.veryRare],
    ] as const;

    return {
      ...entry.ref,
      englishName: entry.englishName,
      kind: pokemon.kind,
      speciesIdentifier: entry.speciesIdentifier,
      stats: STAT_ORDER.map(([key, identifier]) => ({ identifier, value: pokemon.stats[key] })),
      statTotal: STAT_ORDER.reduce((sum, [key]) => sum + pokemon.stats[key], 0),
      abilities: abilityRows,
      facts: {
        catchRate: pokemon.catchRate,
        baseExp: pokemon.baseExp,
        femaleRate:
          typeof gender === "number"
            ? gender
            : gender === "female"
              ? 100
              : gender === "male"
                ? 0
                : null,
        hatchCycles: pokemon.hatchCycles,
        baseFriendship: pokemon.baseFriendship,
        growthRate: growthRateName(pokemon.growthRate),
        height: pokemon.height,
        weight: pokemon.weight,
        eggGroups: pokemon.eggGroups.map((id) => ({
          identifier: eggGroups.get(id)?.identifier ?? null,
          name: eggGroups.get(id)?.fr ?? `Groupe ${id}`,
        })),
        evYield: STAT_ORDER.filter(([key]) => pokemon.evYield[key] > 0).map(
          ([key, identifier]) => ({
            identifier,
            value: pokemon.evYield[key],
          }),
        ),
        heldItems: held
          .filter(([, id]) => id > 0)
          .map(([rarity, id]) => ({ rarity, name: itemName(id) })),
      },
      levelMoves: pokemon.levelMoves.flatMap(([level, id]) => {
        const move = moveRow(id);
        return move ? [{ level, move }] : [];
      }),
      machines: pokemon.machines.flatMap((index) => {
        const machine = source.machines[index];
        const move = machine && moveRow(machine.move);
        // CT et CS en français : TM01 → CT01, HM01 → CS01.
        const label = machine?.label.replace(/^TM/, "CT").replace(/^HM/, "CS");
        return label && move ? [{ label, move }] : [];
      }),
      eggMoves: (base?.source.eggMoves ?? []).flatMap((id) => {
        const move = moveRow(id);
        return move ? [move] : [];
      }),
      evolvesFrom: evolvesFrom.get(entry) ?? [],
      evolvesTo: pokemon.evolutions.flatMap((evolution) => {
        const target = resolve(evolution.target, evolution.targetForm);
        return target
          ? [
              {
                pokemon: target.ref,
                method: evolutionMethod(evolution.methodId, evolution.param, evolutionNames),
              },
            ]
          : [];
      }),
      forms: entries
        .filter(
          (other) =>
            other.source.species === pokemon.species &&
            other.source.kind !== "power" &&
            other !== entry,
        )
        .map((other) => other.ref),
      powerForms: (powerForms.get(pokemon.species) ?? [])
        .filter((other) => other !== entry)
        .map((other) => other.ref),
      powerOf: donor?.ref ?? null,
      baseForm: pokemon.kind === "base" ? null : (base?.ref ?? null),
      encounters: encounters.get(entry) ?? [],
    };
  }

  return {
    slug: source.meta.slug,
    title: source.meta.title,
    generatedAt: source.meta.generatedAt,
    counts: {
      species: bases.size,
      forms: entries.filter((entry) => entry.source.kind === "form").length,
      powerForms: entries.filter((entry) => entry.source.kind === "power").length,
      locations: locations.length,
    },
    /** Liste du Pokédex : espèces et formes, sans les formes de puissance (elles sont sur la fiche de leur espèce). */
    index: entries.filter((entry) => entry.source.kind !== "power").map((entry) => entry.ref),
    detail,
    locations: locations.map((location) => ({
      identifier: location.identifier,
      name: location.name,
      speciesCount: new Set(
        location.areas.flatMap((area) =>
          area.seasons.flatMap((season) =>
            season.groups.flatMap((group) => group.rows.map((row) => row.pokemon.identifier)),
          ),
        ),
      ).size,
    })),
    location: (identifier: string) => locationByIdentifier.get(identifier) ?? null,
  };
}
