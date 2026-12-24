import { Button } from "@pokedata/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@pokedata/ui/components/dialog";
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react";
import { Suspense, useState } from "react";

import { ColumnSkeleton } from "@/features/navigation/column-skeleton";
import { ITEMS_COLUMNS, type ItemsColumnId } from "@/features/navigation/items-columns";
import { useShellLayout } from "@/features/navigation/shell-layout";

/**
 * Au-dessus d'une fiche : masquer la liste à côté (à partir de `xl`) ou, en
 * dessous, choisir un autre élément de la liste dans une fenêtre.
 */
export function DetailToolbar({ column }: { column: ItemsColumnId }) {
  const {
    state: { listHidden },
    actions: { toggleList },
  } = useShellLayout();
  const [pickerOpen, setPickerOpen] = useState(false);
  const entry = ITEMS_COLUMNS[column];
  const { Column, label, pickLabel } = entry;
  // Avec un pager, les boutons de liste se réduisent à leur icône pour lui laisser la place.
  const Pager = "Pager" in entry ? entry.Pager : undefined;
  const listLabel = listHidden ? "Afficher la liste" : "Masquer la liste";

  return (
    <div className="flex min-h-12 items-center justify-between gap-2 border-b border-dashed px-3 py-1 @lg:min-h-14.25 @lg:px-5">
      <Button
        variant="ghost"
        size={Pager ? "icon-sm" : "sm"}
        className="hidden xl:inline-flex"
        aria-label={Pager ? listLabel : undefined}
        title={Pager ? listLabel : undefined}
        aria-expanded={!listHidden}
        aria-controls="items-list"
        data-cuelume-tap={listHidden ? "open" : "close"}
        onClick={toggleList}
      >
        {listHidden ? (
          <PanelLeftOpenIcon data-icon="inline-start" />
        ) : (
          <PanelLeftCloseIcon data-icon="inline-start" />
        )}
        {Pager ? null : listLabel}
      </Button>
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogTrigger
          render={
            <Button
              variant="secondary"
              size={Pager ? "icon-sm" : "sm"}
              className="xl:hidden"
              aria-label={Pager ? pickLabel : undefined}
              title={Pager ? pickLabel : undefined}
            />
          }
        >
          <PanelLeftOpenIcon data-icon={Pager ? undefined : "inline-start"} />
          {Pager ? null : pickLabel}
        </DialogTrigger>
        <DialogContent className="h-[80svh]">
          <DialogHeader>
            <DialogTitle>{pickLabel}</DialogTitle>
            <DialogDescription>Recherchez dans la liste : {label}.</DialogDescription>
          </DialogHeader>
          <Suspense fallback={<ColumnSkeleton />}>
            <Column
              mobile
              className="w-full flex-1 border-r-0 xl:basis-auto"
              onSelect={() => setPickerOpen(false)}
            />
          </Suspense>
        </DialogContent>
      </Dialog>
      {Pager ? (
        <Suspense fallback={null}>
          <Pager />
        </Suspense>
      ) : (
        <span className="label-mono text-muted-foreground">{label}</span>
      )}
    </div>
  );
}
