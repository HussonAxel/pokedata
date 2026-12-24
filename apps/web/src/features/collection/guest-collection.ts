/**
 * Collection d'un visiteur sans compte, gardée par son navigateur. À la connexion, elle rejoint
 * celle du compte (voir `CollectionSync`).
 */
const STORAGE_KEY = "pokedata:collection";

/** Pokémon capturés par partie : identifiant du jeu, ou `national`. */
export type GuestCollection = Record<string, number[]>;

const NATIONAL = "national";
const EMPTY: GuestCollection = {};

export const collectionKey = (game: number | null) => (game === null ? NATIONAL : String(game));

export const gameOfKey = (key: string) => (key === NATIONAL ? null : Number(key));

/** Contenu du stockage : le visiteur peut l'avoir modifié, tout ce qui est inattendu est ignoré. */
export function parseGuestCollection(raw: string | null): GuestCollection {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return EMPTY;
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, ids]) =>
        (key === NATIONAL || Number.isInteger(Number(key))) && Array.isArray(ids)
          ? [[key, ids.filter((id): id is number => Number.isInteger(id) && id > 0)]]
          : [],
      ),
    );
  } catch {
    return EMPTY;
  }
}

/** Ids après avoir coché ou décoché `changed`, sans doublon. */
export function withCaught(ids: readonly number[], changed: readonly number[], value: boolean) {
  const next = new Set(ids);
  for (const id of changed) {
    if (value) next.add(id);
    else next.delete(id);
  }
  return [...next];
}

/** Même règle que le serveur : capturer dans une partie compte aussi pour le Pokédex national. */
export function changeGuestCollection(
  collection: GuestCollection,
  game: number | null,
  pokemonIds: readonly number[],
  value: boolean,
): GuestCollection {
  const key = collectionKey(game);
  const next = { ...collection, [key]: withCaught(collection[key] ?? [], pokemonIds, value) };
  if (value && game !== null) {
    next[NATIONAL] = withCaught(collection[NATIONAL] ?? [], pokemonIds, true);
  }
  return next;
}

const listeners = new Set<() => void>();
let lastRaw: string | null = null;
let lastValue: GuestCollection = EMPTY;

/** Même objet tant que le stockage n'a pas changé : exigé par `useSyncExternalStore`. */
export function readGuestCollection(): GuestCollection {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastValue = parseGuestCollection(raw);
  }
  return lastValue;
}

export const emptyGuestCollection = () => EMPTY;

export function writeGuestCollection(collection: GuestCollection | null) {
  if (collection === null) localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, JSON.stringify(collection));
  for (const listener of listeners) listener();
}

export function subscribeGuestCollection(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
