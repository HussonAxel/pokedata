import { orpc } from "@/utils/orpc";

export const foyerAccessOptions = () => orpc.foyer.access.queryOptions();

/** Les 1025 espèces : figées pour la session. */
export const foyerDexOptions = () =>
  orpc.foyer.dex.queryOptions({
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });

/** La sauvegarde n'est lue qu'au chargement : ensuite, c'est le jeu qui fait foi. */
export const foyerSaveOptions = () =>
  orpc.foyer.load.queryOptions({
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  });

/** Noms français des attaques, pour l'écran de combat. */
export const foyerMoveNamesOptions = () =>
  orpc.foyer.moveNames.queryOptions({
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });

/** Noms français des talents. */
export const foyerAbilityNamesOptions = () =>
  orpc.foyer.abilityNames.queryOptions({
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
