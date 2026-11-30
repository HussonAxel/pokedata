/**
 * Rapprochement des noms anglais d'une ROM avec ceux du catalogue PokéAPI, pour
 * retrouver l'identifiant et le nom français d'une espèce, d'une attaque, d'un
 * talent ou d'un objet.
 */

/**
 * Clé de comparaison : minuscules, sans accent ni ponctuation. Les symboles de
 * genre deviennent une lettre, comme dans les identifiants PokéAPI : la police
 * des jeux de cinquième génération code ♂ et ♀ par ⑭ et ⑮.
 */
export function normalizeName(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[♀⑮]/g, "f")
    .replace(/[♂⑭]/g, "m")
    .replace(/[^a-z0-9]/g, "");
}

/** Anciennes graphies des jeux de cinquième génération, renommées depuis. */
export const LEGACY_NAMES: Record<string, string> = {
  ViceGrip: "Vise Grip",
  "Faint Attack": "Feint Attack",
  "Hi Jump Kick": "High Jump Kick",
  SmellingSalt: "Smelling Salts",
  "Elec. Terrain": "Electric Terrain",
  Stick: "Leek",
  "Pretty Wing": "Pretty Feather",
};

/** `needle` apparaît dans `haystack` lettre après lettre, dans l'ordre. */
function isSubsequence(needle: string, haystack: string) {
  let position = 0;
  for (const letter of haystack) {
    if (letter === needle[position]) position += 1;
    if (position === needle.length) return true;
  }
  return position === needle.length;
}

/** Les noms d'espèces de la ROM sont coupés à dix caractères : « Fletchindr », « BruteBonnt ». */
const TRUNCATED_LENGTH = 8;

/**
 * Crée une fonction qui associe un nom de la ROM à une entrée du catalogue : par
 * égalité de clé d'abord, puis, pour un nom tronqué, au nom complet le plus
 * court qui en contient toutes les lettres dans l'ordre. Une égalité entre deux
 * candidats ne tranche pas : mieux vaut un nom anglais qu'un faux nom français.
 */
export function createNameMatcher<T>(entries: Iterable<{ name: string; value: T }>) {
  const exact = new Map<string, T>();
  const keyed: { key: string; value: T }[] = [];
  for (const { name, value } of entries) {
    const key = normalizeName(name);
    if (!exact.has(key)) exact.set(key, value);
    keyed.push({ key, value });
  }

  return (name: string): T | undefined => {
    const key = normalizeName(LEGACY_NAMES[name] ?? name);
    const hit = exact.get(key);
    if (hit !== undefined || key.length < TRUNCATED_LENGTH) return hit;

    let best: { length: number; value: T } | undefined;
    let tie = false;
    for (const candidate of keyed) {
      if (candidate.key[0] !== key[0] || candidate.key.length <= key.length) continue;
      if (!isSubsequence(key, candidate.key)) continue;
      if (!best || candidate.key.length < best.length) {
        best = { length: candidate.key.length, value: candidate.value };
        tie = false;
      } else if (candidate.key.length === best.length && candidate.value !== best.value) {
        tie = true;
      }
    }
    return tie ? undefined : best?.value;
  };
}

/** Identifiant d'URL dérivé d'un nom : « Route 19 » → `route-19`. */
export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[♀⑮]/g, "-f")
    .replace(/[♂⑭]/g, "-m")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
