import { pokemon, pokemonName, species } from "@pokedata/db/schema/catalog";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { formSuffix, isRegionalForm } from "./evolution-family";

/**
 * Génération par défaut du catalogue. À dériver de `select max(id) from generation`
 * le jour où le sélecteur de version sera exposé dans l'interface.
 */
export const LATEST_GENERATION = 9;

export const locale = z.enum(["fr", "en"]).default("fr");
export const generationId = z
  .number()
  .int()
  .min(1)
  .max(LATEST_GENERATION)
  .default(LATEST_GENERATION);

/**
 * Identifiant du catalogue, souvent repris d'une adresse (`/pokedex/garchomp`). Mal formé,
 * il ne désigne rien : il devient vide, donc introuvable, sans faire échouer la page.
 */
export const identifier = z
  .string()
  .max(80)
  .regex(/^[a-z0-9-]+$/)
  .catch("");

/** Entrée des listes du catalogue : langue et génération consultées. */
export const scopeInput = z.object({ locale, generationId });

/** Entrée des fiches : l'identifiant PokéAPI en plus de la portée. */
export const detailInput = scopeInput.extend({ identifier });

/**
 * Colonnes d'une variété affichée dans une liste de Pokémon (talent, type, attaque). La
 * requête joint `species` et `pokemonName` avec `pokemonNameIn`.
 */
export const pokemonEntryColumns = {
  id: pokemon.id,
  identifier: pokemon.identifier,
  dexNumber: species.id,
  name: pokemonName.name,
};

/** Condition de jointure du nom complet d'une variété : « Raichu d’Alola ». */
export const pokemonNameIn = (language: "fr" | "en") =>
  and(eq(pokemonName.pokemonId, pokemon.id), eq(pokemonName.language, language));

/** Colonnes attendues par `withoutRedundantForms`, en plus de celles de l'entrée. */
export const formColumns = {
  isDefault: pokemon.isDefault,
  speciesIdentifier: species.identifier,
};

/**
 * Retire les formes qui n'apprennent rien au lecteur d'une liste : une forme n'y a sa
 * ligne que si elle est régionale, ou si la variété par défaut de son espèce n'y est
 * pas (Motisma Lavage pour Hydrocanon, mais pas les treize couleurs de Météno).
 */
export function withoutRedundantForms<
  T extends { identifier: string; isDefault: boolean; speciesIdentifier: string },
>(rows: T[]) {
  const listedByDefault = new Set(
    rows.flatMap((row) => (row.isDefault ? [row.speciesIdentifier] : [])),
  );
  return rows
    .filter(
      (row) =>
        row.isDefault ||
        !listedByDefault.has(row.speciesIdentifier) ||
        isRegionalForm(formSuffix(row)),
    )
    .map(({ isDefault: _isDefault, speciesIdentifier: _speciesIdentifier, ...row }) => row);
}
