import { cn } from "@pokedata/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

/**
 * En-tête d'une page de contenu : titre, note discrète, métadonnées.
 *
 * ```tsx
 * <PageHeader>
 *   <PageTitle>
 *     Œil Composé <PageTitleNote>Gen 9</PageTitleNote>
 *   </PageTitle>
 *   <PageMeta>Apparu en génération 3</PageMeta>
 * </PageHeader>
 * ```
 */
export function PageHeader({ className, ...props }: ComponentProps<"header">) {
  return <header className={cn("flex min-w-0 flex-col gap-2", className)} {...props} />;
}

export function PageTitle({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "text-3xl leading-tight text-balance wrap-anywhere display @2xl:text-4xl",
        className,
      )}
      {...props}
    />
  );
}

/** Information principale à côté du titre, entre parenthèses : « Paldea (400) ». */
export function PageTitleNote({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">({children})</span>;
}

/** Ligne de métadonnées, sous le titre. */
export function PageMeta({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("caption text-muted-foreground", className)} {...props} />;
}
