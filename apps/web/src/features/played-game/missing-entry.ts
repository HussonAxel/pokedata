import { notFound, redirect } from "@tanstack/react-router";

import { readPlayedGame } from "@/features/played-game/played-game";
import { LATEST_GENERATION } from "@/features/pokedex/generation";

/**
 * Ce que lève une fiche absente de la génération demandée. Si cette génération vient de la partie
 * du visiteur, la fiche s'ouvre dans les jeux récents : Carchacrok reste consultable quand on joue
 * à Rouge Feu. Une génération choisie autrement garde sa page « introuvable », qui l'explique.
 */
export function missingEntry(generation: number) {
  const played = readPlayedGame();
  if (generation >= LATEST_GENERATION || played?.generation !== generation) return notFound();
  return redirect({
    to: ".",
    search: (previous) => ({ ...previous, gen: LATEST_GENERATION, jeu: undefined }),
    replace: true,
  });
}
