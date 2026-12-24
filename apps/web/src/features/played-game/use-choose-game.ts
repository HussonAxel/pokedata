import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { useCallback } from "react";

import { defaultGeneration, writePlayedGame } from "@/features/played-game/played-game";

/** Change « ma partie » (`null` : aucune), et remet la page ouverte à l'époque du jeu choisi. */
export function useChooseGame() {
  const router = useRouter();
  const navigate = useNavigate();
  const { gen } = useSearch({ strict: false });

  return useCallback(
    async (id: number | null) => {
      writePlayedGame(id);
      // La page ouverte suit le choix si elle dépend d'une génération.
      if (gen !== undefined) {
        await navigate({
          to: ".",
          search: (previous) => ({ ...previous, gen: defaultGeneration(), jeu: undefined }),
          replace: true,
          resetScroll: false,
        });
      }
      await router.invalidate();
    },
    [gen, navigate, router],
  );
}
