import type { AppRouterOutputs } from "@pokedata/api/routers/index";
import { createContext, use, useMemo, useState, type ReactNode } from "react";

export type PokemonDetail = NonNullable<AppRouterOutputs["pokedex"]["detail"]>;

type PokemonDetailContextValue = {
  pokemon: PokemonDetail;
  gen: number;
  /** Jeux (groupes de versions) de la génération où le Pokémon apprend des attaques. */
  games: number[];
  /** Jeu choisi parmi `games`, ou `null` pour tous les jeux de la génération. */
  game: number | null;
  /** Affichage de la variante chromatique dans l'en-tête et ses rappels. */
  shiny: boolean;
  setShiny: (shiny: boolean) => void;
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
}: Omit<PokemonDetailContextValue, "games" | "game" | "shiny" | "setShiny"> & {
  game: number | undefined;
  children: ReactNode;
}) {
  const [shiny, setShiny] = useState(false);

  const { games, game } = useMemo(() => {
    const sortedGames = [...new Set(pokemon.moves.map((move) => move.versionGroupId))].sort(
      (a, b) => a - b,
    );
    // Jeu absent de cette génération (lien ancien, changement de génération) : tous les jeux.
    const selectedGame =
      requestedGame !== undefined && sortedGames.includes(requestedGame) ? requestedGame : null;
    return { games: sortedGames, game: selectedGame };
  }, [pokemon, requestedGame]);

  // Un changement d'onglet ne doit pas reconstruire les tableaux pendant le défilement.
  const value = useMemo(
    () => ({ pokemon, gen, games, game, shiny, setShiny }),
    [pokemon, gen, games, game, shiny],
  );

  return <PokemonDetailContext value={value}>{children}</PokemonDetailContext>;
}

export function usePokemonDetail() {
  const context = use(PokemonDetailContext);
  if (!context) throw new Error("usePokemonDetail s'utilise sous un <PokemonDetailProvider>.");
  return context;
}
