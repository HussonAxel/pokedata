import type { ReactNode } from "react";

import { Habitat } from "@/components/habitat";
import { PageHeader, PageTitle } from "@/components/page-header";

/** En-tête d'une page de liste : son titre dans un paysage, et la liste défile en dessous. */
export function ListHeader({
  title,
  type,
  action,
  children,
}: {
  title: string;
  /** Type dont le bandeau prend le paysage. */
  type: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl shrink-0 px-3 sm:px-5">
      <Habitat type={type} aside className="@container rounded-3xl px-5 py-4 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <PageHeader className="gap-1 sm:max-w-[60%]">
            <PageTitle className="text-2xl sm:text-4xl">{title}</PageTitle>
            <p className="text-sm text-pretty max-sm:sr-only">{children}</p>
          </PageHeader>
          {action}
        </div>
      </Habitat>
    </div>
  );
}
