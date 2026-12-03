import type { AppRouterOutputs } from "@pokedata/api/routers/index";
import { createContext, use, type ReactNode } from "react";

export type PokemonDetail = NonNullable<AppRouterOutputs["pokedex"]["detail"]>;

type PokemonDetailContextValue = {
  pokemon: PokemonDetail;
  gen: number;
  /** Jeux (groupes de versions) de la génération où le Pokémon apprend des attaques. */
  games: number[];
  /** Jeu choisi parmi `games`, ou `null` pour tous les jeux de la génération. */
  game: number | null;
};

const PokemonDetailContext = createContext<PokemonDetailContextValue | null>(null);

/**
 * Fiche ouverte et génération consultée, partagées par toutes les sections :
 * chacune lit ce dont elle a besoin au lieu de tout recevoir en props.
 */
export function PokemonDetailProvider({
  pokemon,
  gen,
  game: requestedGame,
  children,
}: Omit<PokemonDetailContextValue, "games" | "game"> & {
  game: number | undefined;
  children: ReactNode;
}) {
  const games = [...new Set(pokemon.moves.map((move) => move.versionGroupId))].sort(
    (a, b) => a - b,
  );
  // Jeu absent de cette génération (lien ancien, changement de génération) : tous les jeux.
  const game = requestedGame !== undefined && games.includes(requestedGame) ? requestedGame : null;

  return (
    <PokemonDetailContext value={{ pokemon, gen, games, game }}>{children}</PokemonDetailContext>
  );
}

export function usePokemonDetail() {
  const context = use(PokemonDetailContext);
  if (!context) throw new Error("usePokemonDetail s'utilise sous un <PokemonDetailProvider>.");
  return context;
}
