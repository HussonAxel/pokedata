import { z } from "zod";

const MAX_QUERY_LENGTH = 50;

/**
 * Recherche portée par l'URL (`?q=`), tolérante aux liens écrits à la main : le routeur
 * lit `?q=25` comme un nombre, et un texte trop long est coupé plutôt que refusé.
 * L'espace final est gardé, sans quoi le champ l'effacerait avant le second mot.
 */
export const searchQuerySchema = z
  .union([z.string(), z.number(), z.boolean()])
  .transform((value) => String(value).slice(0, MAX_QUERY_LENGTH))
  .optional()
  .catch(undefined);

/**
 * Forme comparable d'un texte : sans casse, accents ni ponctuation, les mots séparés
 * par une espace. « electrik » trouve « Électrik », « coup d'jus » trouve « Coup d’Jus »,
 * « oeil » trouve « Œil Composé » (une ligature n'est pas un accent).
 */
export function normalizeSearch(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe")
    .replaceAll("æ", "ae")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim();
}

/** Texte comparable d'une entrée : ses noms (français, anglais) et son numéro. */
export function searchText(...parts: (string | null | undefined)[]) {
  return normalizeSearch(parts.filter(Boolean).join(" "));
}

/**
 * Vrai si chaque mot de `needle` figure dans `text`, dans n'importe quel ordre :
 * « raichu alola » trouve « Raichu d’Alola ». Les deux textes sont déjà normalisés ;
 * une recherche vide accepte tout.
 */
export function matchesSearch(text: string, needle: string) {
  return needle.split(" ").every((word) => text.includes(word));
}
