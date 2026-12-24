import { cn } from "@pokedata/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

import { FactList } from "@/components/fact-list";

/**
 * En-tête d'une fiche : illustration, identité, mesures et réglages éventuels.
 * Sur mobile, l'illustration tient à côté du nom et les mesures passent dessous,
 * sans encadrement pour garder la fiche haute dans l'écran. Sur ordinateur, le
 * bandeau se teinte du type principal avec le numéro de Pokédex en filigrane.
 */
export function EntryHero({
  artwork,
  facts,
  actions,
  type,
  watermark,
  className,
  children,
}: {
  /** Absente pour une forme sans image : le nom prend toute la largeur. */
  artwork?: ReactNode;
  /** `EntryHeroFacts`. */
  facts: ReactNode;
  /** Sélecteurs et suivi éventuels, placés à droite sur ordinateur. */
  actions?: ReactNode;
  /** Identifiant du type principal : pose la teinte du bandeau sur ordinateur. */
  type?: string;
  /** Numéro de Pokédex sur quatre chiffres, affiché en filigrane sur ordinateur. */
  watermark?: string;
  className?: string;
  /** Nom, catégorie et types. */
  children: ReactNode;
}) {
  return (
    <div
      data-type={type}
      className={cn(
        "relative flex flex-col gap-4 @lg:flex-row @lg:flex-wrap @lg:items-end @lg:justify-between @lg:gap-6 @lg:overflow-hidden @lg:rounded-2xl @lg:border @lg:p-6 @lg:type-surface @3xl:p-7",
        className,
      )}
    >
      {watermark ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 right-5 hidden font-dot text-8xl leading-none font-black tracking-tight tabular-nums select-none type-watermark @lg:block @3xl:right-7 @3xl:text-9xl"
        >
          {watermark}
        </span>
      ) : null}
      <div
        className={cn(
          "relative grid min-w-0 items-center gap-4 @lg:flex-1 @lg:basis-[26rem] @lg:grid-rows-[1fr_auto] @lg:items-start @lg:gap-x-6 @lg:gap-y-4",
          artwork ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-1",
        )}
      >
        {artwork ? <div className="@lg:row-span-2">{artwork}</div> : null}
        {children}
        <div className="col-span-full @lg:col-auto">{facts}</div>
      </div>
      {actions ? <div className="relative flex min-w-0 shrink-0">{actions}</div> : null}
    </div>
  );
}

/** Mesures d'une fiche, sur une ligne : réparties sur la largeur en mobile, à gauche ensuite. */
export function EntryHeroFacts(props: ComponentProps<"dl">) {
  return (
    <FactList className="flex justify-between gap-x-3 @lg:justify-start @lg:gap-x-6" {...props} />
  );
}
