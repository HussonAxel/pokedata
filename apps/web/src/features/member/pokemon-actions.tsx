import { Button } from "@pokedata/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useHydrated, useLocation } from "@tanstack/react-router";
import { CircleCheckIcon, HeartIcon } from "lucide-react";
import type { ReactNode } from "react";

import { memberKey, pokemonStatusOptions } from "@/features/member/queries";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

/**
 * Favori et capturé, depuis la fiche d'un Pokémon. Sans session, les boutons
 * mènent à la connexion, qui ramène ensuite sur la fiche.
 */
export function PokemonMemberActions({ pokemonId, name }: { pokemonId: number; name: string }) {
  const { data: session, isPending } = authClient.useSession();
  const href = useLocation({ select: (location) => location.href });

  // La session n'est connue du client qu'après l'hydratation : rien avant.
  const hydrated = useHydrated();

  if (!hydrated || isPending) return null;

  if (!session) {
    return (
      <div className="flex shrink-0 gap-2">
        <Button
          variant="outline"
          title={`Se connecter pour suivre ${name}`}
          nativeButton={false}
          render={<Link to="/login" search={{ redirect: href }} />}
        >
          <HeartIcon data-icon="inline-start" />
          <ActionLabel>Se connecter pour suivre {name}</ActionLabel>
        </Button>
      </div>
    );
  }

  return <MemberToggles pokemonId={pokemonId} name={name} />;
}

/** Quand la place manque, l'icône suffit ; le texte reste lu par les lecteurs d'écran. */
function ActionLabel({ children }: { children: ReactNode }) {
  return <span className="@max-lg:sr-only">{children}</span>;
}

function MemberToggles({ pokemonId, name }: { pokemonId: number; name: string }) {
  const queryClient = useQueryClient();
  const { data: status } = useQuery(pokemonStatusOptions(pokemonId));
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: memberKey });
  const favorite = useMutation(orpc.member.setFavorite.mutationOptions({ onSuccess }));
  const caught = useMutation(orpc.member.setCaught.mutationOptions({ onSuccess }));

  // Pendant l'envoi, le bouton montre déjà l'état demandé.
  const isFavorite = favorite.isPending ? favorite.variables.value : (status?.favorite ?? false);
  const isCaught = caught.isPending ? caught.variables.value : (status?.caught ?? false);
  const favoriteLabel = isFavorite ? "Favori" : `Ajouter ${name} aux favoris`;
  const caughtLabel = isCaught ? "Capturé" : "Marquer comme capturé";

  return (
    <div className="flex shrink-0 gap-2">
      <Button
        variant={isFavorite ? "default" : "outline"}
        aria-pressed={isFavorite}
        title={favoriteLabel}
        data-cuelume-toggle=""
        disabled={!status}
        onClick={() => favorite.mutate({ pokemonId, value: !isFavorite })}
      >
        <HeartIcon data-icon="inline-start" />
        <ActionLabel>{favoriteLabel}</ActionLabel>
      </Button>
      <Button
        variant={isCaught ? "default" : "outline"}
        aria-pressed={isCaught}
        title={caughtLabel}
        data-cuelume-toggle=""
        disabled={!status}
        onClick={() => caught.mutate({ pokemonId, value: !isCaught })}
      >
        <CircleCheckIcon data-icon="inline-start" />
        <ActionLabel>{caughtLabel}</ActionLabel>
      </Button>
    </div>
  );
}
