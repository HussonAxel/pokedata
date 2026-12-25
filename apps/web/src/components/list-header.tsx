import type { ReactNode } from "react";

import { PageHeader, PageTitle } from "@/components/page-header";

/** En-tête d'une page de liste : son titre, ce qu'on y trouve, et la liste défile en dessous. */
export function ListHeader({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="@container mx-auto flex w-full max-w-7xl shrink-0 flex-wrap items-end justify-between gap-x-6 gap-y-3 px-4 pt-1 pb-2 sm:px-6 sm:pt-2 sm:pb-3">
      <PageHeader className="gap-1">
        <PageTitle className="text-2xl @2xl:text-4xl">{title}</PageTitle>
        <p className="text-sm text-pretty text-muted-foreground max-sm:sr-only">{children}</p>
      </PageHeader>
      {action}
    </div>
  );
}
