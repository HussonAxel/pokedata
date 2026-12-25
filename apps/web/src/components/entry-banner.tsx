import type { ReactNode } from "react";

import { PageHeader } from "@/components/page-header";

/** En-tête d'une page de contenu sans illustration : son titre, et son icône s'il en a une. */
export function EntryBanner({
  media,
  children,
}: {
  /** Icône de la page, à gauche du titre. */
  media?: ReactNode;
  /** Contenu d'un `PageHeader`. */
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-4 py-3 @2xl/page:gap-6 @2xl/page:py-5">
      {media ? (
        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-card elevated @2xl/page:size-20">
          {media}
        </div>
      ) : null}
      <PageHeader>{children}</PageHeader>
    </div>
  );
}
