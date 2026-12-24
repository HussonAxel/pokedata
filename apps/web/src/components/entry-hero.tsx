import { cn } from "@pokedata/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

import { FactList } from "@/components/fact-list";
import { Habitat } from "@/components/habitat";

/**
 * Grand en-tête d'une page : une illustration dans le paysage de son type, et l'essentiel sur un
 * panneau blanc posé devant. Sur mobile, le panneau passe sous l'illustration.
 */
export function EntryHero({
  artwork,
  settings,
  type,
  className,
  children,
}: {
  /** Absente pour une forme sans image : le panneau garde sa place. */
  artwork?: ReactNode;
  /** Réglages de la page (génération, jeu…), dans un coin du paysage. */
  settings?: ReactNode;
  /** Identifiant du type principal : donne le paysage et ses couleurs. */
  type?: string;
  className?: string;
  /** Contenu du panneau : nom, types, faits, actions. */
  children: ReactNode;
}) {
  return (
    <div className={cn("relative grid @3xl:p-5", className)}>
      <Habitat
        type={type}
        className="col-start-1 row-start-1 h-40 rounded-3xl @3xl:absolute @3xl:inset-0 @3xl:col-auto @3xl:row-auto @3xl:h-full"
      />
      <div className="relative col-start-1 row-start-1 grid min-w-0 @3xl:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] @3xl:gap-5">
        <div className="relative z-10 min-w-0 rounded-3xl bg-card p-4 elevated @max-3xl:order-last @max-3xl:mx-2 @3xl:p-7 @3xl:flex @3xl:flex-col @3xl:justify-center">
          {children}
        </div>
        <div className="relative flex h-32 min-w-0 items-end justify-end pr-4 @3xl:h-auto @3xl:min-h-72 @3xl:justify-center @3xl:pr-0">
          {settings ? (
            <div className="absolute top-3 left-3 z-10 flex flex-col items-start gap-1.5 @3xl:top-0 @3xl:right-0 @3xl:left-auto @3xl:flex-row">
              {settings}
            </div>
          ) : null}
          {artwork}
        </div>
      </div>
    </div>
  );
}

/** Mesures d'une fiche, sur une ligne qui passe à la suivante quand la place manque. */
export function EntryHeroFacts({ className, ...props }: ComponentProps<"dl">) {
  return <FactList className={cn("flex flex-wrap gap-x-6 gap-y-3", className)} {...props} />;
}
