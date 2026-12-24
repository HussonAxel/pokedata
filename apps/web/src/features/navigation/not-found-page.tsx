import { Button } from "@pokedata/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@pokedata/ui/components/empty";
import { Link, useSearch } from "@tanstack/react-router";

import { LATEST_GENERATION } from "@/features/pokedex/search";

/**
 * Adresse inconnue, ou fiche absente. À une génération passée, la fiche a de bonnes
 * chances d'exister plus tard (Raichu d'Alola en génération 3) : on propose d'y aller.
 */
export function NotFoundPage() {
  const { gen } = useSearch({ strict: false });
  const isPastGeneration = gen !== undefined && gen < LATEST_GENERATION;

  return (
    <Empty id="contenu" className="h-full">
      <EmptyHeader>
        <EmptyTitle>
          <h1>{isPastGeneration ? `Introuvable en génération ${gen}` : "Page introuvable"}</h1>
        </EmptyTitle>
        <EmptyDescription>
          {isPastGeneration
            ? "Cette fiche n’existe pas à cette génération : elle est peut-être apparue plus tard."
            : "Rien ne correspond à cette adresse. Le lien est peut-être incomplet ou périmé."}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {isPastGeneration ? (
          <Button
            nativeButton={false}
            render={
              <Link to="." search={(previous) => ({ ...previous, gen: LATEST_GENERATION })} />
            }
          >
            Voir en génération {LATEST_GENERATION}
          </Button>
        ) : (
          <Button nativeButton={false} render={<Link to="/recherche" />}>
            Rechercher
          </Button>
        )}
        <Button variant="outline" nativeButton={false} render={<Link to="/" />}>
          Retour à l’accueil
        </Button>
      </EmptyContent>
    </Empty>
  );
}
