import { cn } from "@pokedata/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

/**
 * En-tête d'une page de contenu : titre serif, note discrète, métadonnées.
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
        "font-heading text-4xl font-medium tracking-tight text-balance wrap-anywhere @2xl:text-5xl",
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

/** Ligne de métadonnées en mono capitales. */
export function PageMeta({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("label-mono text-muted-foreground", className)} {...props} />;
}
