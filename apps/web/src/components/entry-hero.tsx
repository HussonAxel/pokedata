import { cn } from "@pokedata/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

import { FactList } from "@/components/fact-list";

/**
 * Grand en-tête d'une page : à gauche ce qu'on vient lire, à droite l'illustration, sur un même
 * panneau uni. Sur mobile, l'illustration passe au-dessus.
 */
export function EntryHero({
  artwork,
  settings,
  className,
  children,
}: {
  /** Absente pour une forme sans image. */
  artwork?: ReactNode;
  /** Réglages de la page (génération, jeu…), dans le coin du panneau. */
  settings?: ReactNode;
  className?: string;
  /** Nom, types, faits, actions. */
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative grid min-w-0 gap-3 py-2 @3xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] @3xl:gap-6 @3xl:py-5",
        className,
      )}
    >
      {settings ? (
        <div className="absolute top-2 left-0 z-10 flex flex-col items-start gap-1.5 @3xl:top-4 @3xl:right-0 @3xl:left-auto @3xl:flex-row">
          {settings}
        </div>
      ) : null}
      <div
        className={cn(
          "flex items-end justify-end @3xl:order-last @3xl:items-center @3xl:justify-center",
          settings && "min-h-24 @3xl:pt-10",
        )}
      >
        {artwork}
      </div>
      <div className="min-w-0 @3xl:flex @3xl:flex-col @3xl:justify-center">{children}</div>
    </div>
  );
}

/** Mesures d'une fiche, sur une ligne qui passe à la suivante quand la place manque. */
export function EntryHeroFacts({ className, ...props }: ComponentProps<"dl">) {
  return <FactList className={cn("flex flex-wrap gap-x-6 gap-y-3", className)} {...props} />;
}
