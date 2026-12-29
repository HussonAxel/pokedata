import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import { useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";

import {
  changeGuestCollection,
  collectionKey,
  emptyGuestCollection,
  readGuestCollection,
  subscribeGuestCollection,
  withCaught,
  writeGuestCollection,
} from "@/features/collection/guest-collection";
import { memberKey } from "@/features/member/queries";
import { sounds } from "@/features/sound/sounds";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

const MUTATION_KEY = ["collection", "set"];

const collectionOptions = (game: number | null) =>
  orpc.member.collection.get.queryOptions({ input: { game } });

/**
 * Pokémon capturés dans une partie (`null` : Pokédex national), et de quoi les cocher. La
 * collection vit dans le compte, ou dans le navigateur d'un visiteur sans compte.
 */
export function useCollection(game: number | null) {
  const queryClient = useQueryClient();
  const hydrated = useHydrated();
  const { data: session, isPending } = authClient.useSession();
  const member = hydrated && Boolean(session);

  const { data: saved } = useQuery({ ...collectionOptions(game), enabled: member });
  const guest = useSyncExternalStore(
    subscribeGuestCollection,
    readGuestCollection,
    emptyGuestCollection,
  );

  const mutation = useMutation({
    ...orpc.member.collection.set.mutationOptions(),
    mutationKey: MUTATION_KEY,
    // Les cases répondent tout de suite ; l'enregistrement suit.
    onMutate: async ({ game: target, pokemonIds, value }) => {
      const { queryKey } = collectionOptions(target);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (ids) => withCaught(ids ?? [], pokemonIds, value));
      return { previous };
    },
    onError: (_error, { game: target }, result) => {
      queryClient.setQueryData(collectionOptions(target).queryKey, result?.previous);
      sounds.error();
      toast.error("La collection n’a pas pu être enregistrée. Réessayez dans un instant.");
    },
    // Plusieurs cases cochées de suite : seul le dernier envoi relit le serveur.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: MUTATION_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: memberKey });
      }
    },
  });

  const ids = member ? saved : guest[collectionKey(game)];
  const caught = useMemo<ReadonlySet<number>>(() => new Set(ids), [ids]);

  return {
    caught,
    /** Faux tant qu'on ne sait pas encore ce qui est capturé : ne rien affirmer avant. */
    ready: hydrated && !isPending && (!member || saved !== undefined),
    member,
    setCaught: (pokemonIds: number[], value: boolean) => {
      if (!pokemonIds.length) return;
      if (member) mutation.mutate({ game, pokemonIds, value });
      // Relu au moment d'écrire : deux changements de suite ne s'effacent pas.
      else {
        writeGuestCollection(changeGuestCollection(readGuestCollection(), game, pokemonIds, value));
      }
    },
  };
}
