import { Skeleton } from "@pokedata/ui/components/skeleton";

import { Column, type ListLayout } from "@/components/columns-panel";

export function ColumnSkeleton({ layout }: { layout: ListLayout }) {
  return (
    <Column layout={layout}>
      <div aria-busy="true" className="flex flex-col gap-3 p-3">
        <span className="sr-only">Chargement de la liste</span>
        {Array.from({ length: 10 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-full" />
        ))}
      </div>
    </Column>
  );
}
