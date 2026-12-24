import type { ReactNode } from "react";

import { Habitat } from "@/components/habitat";
import { PageHeader } from "@/components/page-header";

/** En-tête d'une page de contenu sans illustration : son titre dans le paysage d'un type. */
export function EntryBanner({
  type,
  media,
  children,
}: {
  type: string | undefined;
  /** Icône de la page, sur une tuile blanche. */
  media?: ReactNode;
  /** Contenu d'un `PageHeader`. */
  children: ReactNode;
}) {
  return (
    <Habitat
      type={type}
      aside
      className="flex min-h-36 items-center gap-4 rounded-3xl px-5 py-6 sm:gap-5 sm:px-8 sm:py-8"
    >
      {media ? (
        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-card elevated sm:size-20">
          {media}
        </div>
      ) : null}
      <PageHeader className="max-w-xl">{children}</PageHeader>
    </Habitat>
  );
}
