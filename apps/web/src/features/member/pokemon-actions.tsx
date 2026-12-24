import { Button } from "@pokedata/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useHydrated, useLocation } from "@tanstack/react-router";
import { CircleCheckIcon, CircleIcon, HeartIcon } from "lucide-react";

import { useCollection } from "@/features/collection/use-collection";
import { isFavoriteOptions, memberKey } from "@/features/member/queries";
import { usePlayedGame } from "@/features/played-game/played-game";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

/** Suivi d'un Pokémon depuis sa fiche : capturé dans la partie en cours, et favori. */
export function PokemonMemberActions({
  pokemonId,
  speciesPokemonId,
  name,
}: {
  pokemonId: number;
  /** Variété principale de l'espèce : c'est elle que comptent les Pokédex des jeux. */
  speciesPokemonId: number;
  name: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CaughtToggle pokemonId={pokemonId} speciesPokemonId={speciesPokemonId} />
      <FavoriteToggle pokemonId={pokemonId} name={name} />
    </div>
  );
}

function CaughtToggle({
  pokemonId,
  speciesPokemonId,
}: {
  pokemonId: number;
  speciesPokemonId: number;
}) {
  const played = usePlayedGame();
  const game = played?.id ?? null;
  const { caught, ready, setCaught } = useCollection(game);
  const id = game === null ? pokemonId : speciesPokemonId;
  const isCaught = caught.has(id);
  const gameName =
    game === null ? null : (VERSION_GROUPS[game]?.short ?? VERSION_GROUPS[game]?.name);

  return (
    <Button
      variant={isCaught ? "success" : "outline"}
      aria-pressed={isCaught}
      data-cuelume-toggle=""
      disabled={!ready}
      onClick={() => setCaught([id], !isCaught)}
    >
      {isCaught ? (
        <CircleCheckIcon data-icon="inline-start" />
      ) : (
        <CircleIcon data-icon="inline-start" />
      )}
      {isCaught ? "Capturé" : "À capturer"}
      {gameName ? <span className="opacity-75">· {gameName}</span> : null}
    </Button>
  );
}

/** Les favoris demandent un compte : sans session, le bouton mène à la connexion, puis revient. */
function FavoriteToggle({ pokemonId, name }: { pokemonId: number; name: string }) {
  const { data: session } = authClient.useSession();
  const href = useLocation({ select: (location) => location.href });
  const hydrated = useHydrated();

  // La session n'est connue du client qu'après l'hydratation : même rendu avant.
  if (!hydrated || !session) {
    const label = `Se connecter pour ajouter ${name} aux favoris`;
    return (
      <Button
        variant="outline"
        size="icon"
        aria-label={label}
        title={label}
        nativeButton={false}
        render={<Link to="/login" search={{ redirect: href }} />}
      >
        <HeartIcon />
      </Button>
    );
  }

  return <MemberFavorite pokemonId={pokemonId} name={name} />;
}

function MemberFavorite({ pokemonId, name }: { pokemonId: number; name: string }) {
  const queryClient = useQueryClient();
  const { data: saved } = useQuery(isFavoriteOptions(pokemonId));
  const favorite = useMutation(
    orpc.member.setFavorite.mutationOptions({
      onSuccess: () => queryClient.invalidateQueries({ queryKey: memberKey }),
    }),
  );
  // Pendant l'envoi, le bouton montre déjà l'état demandé.
  const isFavorite = favorite.isPending ? favorite.variables.value : (saved ?? false);
  const label = isFavorite ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`;

  return (
    <Button
      variant={isFavorite ? "default" : "outline"}
      size="icon"
      aria-pressed={isFavorite}
      aria-label={label}
      title={label}
      data-cuelume-toggle=""
      disabled={saved === undefined}
      onClick={() => favorite.mutate({ pokemonId, value: !isFavorite })}
    >
      <HeartIcon />
    </Button>
  );
}
