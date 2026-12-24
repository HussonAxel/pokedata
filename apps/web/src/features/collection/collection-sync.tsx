import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { toast } from "sonner";

import {
  gameOfKey,
  readGuestCollection,
  writeGuestCollection,
} from "@/features/collection/guest-collection";
import { memberKey } from "@/features/member/queries";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

/** À la connexion, les captures cochées sans compte rejoignent celles du compte. */
export function CollectionSync() {
  const queryClient = useQueryClient();
  const { data: session } = authClient.useSession();
  const { mutateAsync } = useMutation(orpc.member.collection.set.mutationOptions());
  const userId = session?.user.id;

  const merge = useEffectEvent(async () => {
    const guest = Object.entries(readGuestCollection()).filter(([, ids]) => ids.length);
    if (!guest.length) return;
    try {
      await Promise.all(
        guest.map(([key, pokemonIds]) =>
          mutateAsync({ game: gameOfKey(key), pokemonIds, value: true }),
        ),
      );
    } catch {
      // Rien n'est effacé : la prochaine visite réessaiera.
      return;
    }
    writeGuestCollection(null);
    await queryClient.invalidateQueries({ queryKey: memberKey });
    toast.success("Votre collection a rejoint votre compte.");
  });

  useEffect(() => {
    if (userId) void merge();
  }, [userId]);

  return null;
}
