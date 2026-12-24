import { z } from "zod";

import { defaultGeneration } from "@/features/played-game/played-game";
import { LATEST_GENERATION } from "@/features/pokedex/generation";
import { searchQuerySchema } from "@/lib/text-search";

export { LATEST_GENERATION };

/**
 * Génération portée par l'URL (`?gen=`) ; absente ou inconnue, c'est celle de « ma partie »,
 * à défaut la plus récente.
 */
export const generationSearchSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(LATEST_GENERATION)
  .default(defaultGeneration)
  .catch(defaultGeneration);

/**
 * Filtres de la liste, partagés par la liste et la fiche : ils vivent dans
 * l'URL, donc une vue se partage et ouvrir une fiche ne réinitialise rien.
 */
export const pokedexSearchSchema = z.object({
  q: searchQuerySchema,
  // Un ou deux types, séparés par une virgule (`fire,flying`) : voir `parseTypes`.
  type: z.string().max(40).optional().catch(undefined),
  gen: generationSearchSchema,
  // Suivi de « ma partie » : seulement les capturés, ou seulement ceux qui manquent.
  suivi: z.enum(["captures", "manquants"]).optional().catch(undefined),
});

export const MAX_TYPES = 2;

export function parseTypes(type: string | undefined) {
  return type ? type.split(",").filter(Boolean).slice(0, MAX_TYPES) : [];
}

/** Ajoute ou retire un type ; au-delà de `MAX_TYPES`, le plus ancien choix est remplacé. */
export function toggleType(type: string | undefined, identifier: string) {
  const current = parseTypes(type);
  const next = current.includes(identifier)
    ? current.filter((entry) => entry !== identifier)
    : [...current, identifier].slice(-MAX_TYPES);

  return next.length > 0 ? next.join(",") : undefined;
}

export type PokedexSearch = z.infer<typeof pokedexSearchSchema>;

/**
 * Parties de la fiche, dans l'ordre de la page. L'identifiant vit dans l'URL (`?onglet=`) : un lien
 * ouvre la fiche directement à la bonne hauteur.
 */
export const POKEMON_TABS = [
  ["apercu", "L’essentiel"],
  ["famille", "Évolutions"],
  ["attaques", "Attaques"],
  ["strategie", "En combat"],
  ["rencontres", "Où le trouver"],
  ["elevage", "Élevage"],
  ["medias", "Images et textes"],
] as const;

export type PokemonTab = (typeof POKEMON_TABS)[number][0];

export const DEFAULT_POKEMON_TAB: PokemonTab = "apercu";

export const pokemonSearchSchema = pokedexSearchSchema.extend({
  // Une partie inconnue ouvre la fiche en haut au lieu de casser le lien.
  onglet: z
    .enum(POKEMON_TABS.map(([id]) => id) as [PokemonTab, ...PokemonTab[]])
    .optional()
    .catch(undefined),
  // Groupe de versions (jeu) consulté dans la génération ; 0 : tous les jeux ; absent :
  // celui de « ma partie » s'il est de cette génération, sinon tous.
  jeu: z.coerce.number().int().nonnegative().optional().catch(undefined),
});
export type PokemonSearch = z.infer<typeof pokemonSearchSchema>;

/** Recherche d'une liste sans génération (Pokédex régionaux, mécaniques), conservée à l'ouverture d'une fiche. */
export const listSearchSchema = z.object({ q: searchQuerySchema });
