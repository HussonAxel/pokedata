import { cn } from "@pokedata/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

import { FactList } from "@/components/fact-list";

/**
 * En-tête d'une fiche : illustration, identité, puis mesures. Sur mobile, l'illustration
 * tient à côté du nom et les mesures passent dessous, sur toute la largeur ; ensuite, elles
 * s'alignent sur le bas de l'illustration.
 */
export function EntryHero({
  artwork,
  facts,
  className,
  children,
}: {
  /** Absente pour une forme sans image : le nom prend toute la largeur. */
  artwork?: ReactNode;
  /** `EntryHeroFacts`. */
  facts: ReactNode;
  className?: string;
  /** Nom, catégorie et types. */
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 items-center gap-4 @lg:grid-rows-[1fr_auto] @lg:items-start @lg:gap-x-5 @lg:gap-y-3",
        artwork ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-1",
        className,
      )}
    >
      {artwork ? <div className="@lg:row-span-2">{artwork}</div> : null}
      {children}
      <div className="col-span-full @lg:col-auto">{facts}</div>
    </div>
  );
}

/** Mesures d'une fiche, sur une ligne : réparties sur la largeur en mobile, à gauche ensuite. */
export function EntryHeroFacts(props: ComponentProps<"dl">) {
  return (
    <FactList className="flex justify-between gap-x-3 @lg:justify-start @lg:gap-x-6" {...props} />
  );
}
