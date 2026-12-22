import { Link } from "@tanstack/react-router";

/** Nom d'un Pokémon qui mène à sa fiche, dans une phrase ou une cellule de tableau. */
export function PokemonNameLink({
  pokemon,
  gen,
}: {
  pokemon: { identifier: string; name: string };
  gen: number;
}) {
  return (
    <Link
      to="/pokedex/$pokemonId"
      params={{ pokemonId: pokemon.identifier }}
      search={{ gen }}
      className="underline-offset-4 hover:underline"
    >
      {pokemon.name}
    </Link>
  );
}
