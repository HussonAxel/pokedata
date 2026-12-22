import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";

import { LATEST_GENERATION } from "@/features/pokedex/generation";

/** Jeux de la série principale qu'on peut choisir, par génération (ids de `version_group`). */
export const PLAYABLE_GAMES = [
  { generation: 1, games: [1, 2] },
  { generation: 2, games: [3, 4] },
  { generation: 3, games: [5, 6, 7] },
  { generation: 4, games: [8, 9, 10] },
  { generation: 5, games: [11, 14] },
  { generation: 6, games: [15, 16] },
  { generation: 7, games: [17, 18, 19] },
  { generation: 8, games: [20, 23, 24] },
  { generation: 9, games: [25, 30] },
];

const COOKIE = "ma-partie";
const ONE_YEAR = 60 * 60 * 24 * 365;

export type PlayedGame = { id: number; generation: number };

/** Valeur du cookie, écrite par le navigateur : tout ce qui n'est pas un jeu connu est ignoré. */
export function parsePlayedGame(value: string | undefined): PlayedGame | null {
  const id = Number(value);
  const group = PLAYABLE_GAMES.find((entry) => entry.games.includes(id));
  return group ? { id, generation: group.generation } : null;
}

/** Valeur d'un cookie dans un en-tête `Cookie` ou `document.cookie`. */
export const cookieValue = (cookies: string, name: string) =>
  cookies
    .split("; ")
    .find((entry) => entry.startsWith(`${name}=`))
    ?.slice(name.length + 1);

/**
 * Jeu auquel joue le visiteur, s'il l'a choisi. Un cookie plutôt que le stockage du
 * navigateur : le serveur le lit aussi, et la première page arrive déjà à la bonne époque.
 */
export const readPlayedGame = createIsomorphicFn()
  .server(() => parsePlayedGame(getCookie(COOKIE)))
  .client(() => parsePlayedGame(cookieValue(document.cookie, COOKIE)));

export function writePlayedGame(id: number | null) {
  document.cookie = `${COOKIE}=${id ?? ""}; path=/; max-age=${id === null ? 0 : ONE_YEAR}; samesite=lax`;
}

/** Génération affichée quand l'adresse n'en précise aucune. */
export const defaultGeneration = () => readPlayedGame()?.generation ?? LATEST_GENERATION;

/** Jeu choisi, s'il appartient à cette génération. */
export function playedGameIn(generation: number) {
  const played = readPlayedGame();
  return played?.generation === generation ? played.id : undefined;
}
