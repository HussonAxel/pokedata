import { Button } from "@pokedata/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react";
import { Suspense, type ComponentProps } from "react";

import {
  ITEMS_COLUMNS,
  listStartsOpen,
  type ItemsColumnId,
} from "@/features/navigation/items-columns";
import { useShellLayout } from "@/features/navigation/shell-layout";

/** La liste garde ses filtres ; ce qui ne concerne que la fiche n'y revient pas. */
const listLink = (to: string) => ({
  to,
  search: (previous: object) => ({ ...previous, onglet: undefined, jeu: undefined }),
});

/**
 * Au-dessus d'une fiche : revenir à la liste, l'ouvrir à côté (à partir de `xl`), et passer à la
 * fiche voisine quand la liste a un ordre.
 */
export function DetailToolbar({ column }: { column: ItemsColumnId }) {
  const {
    state,
    actions: { setListOpen },
  } = useShellLayout();
  const entry = ITEMS_COLUMNS[column];
  const Pager = "Pager" in entry ? entry.Pager : undefined;
  const open = state.listOpen ?? listStartsOpen(column);
  const label = open ? "Fermer la liste" : "Ouvrir la liste à côté";

  return (
    <div className="flex min-h-11 items-center justify-between gap-2 px-3 pb-1 sm:px-5">
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={
            <Link
              // L'adresse vient d'un tableau : ses paramètres sont ceux de la fiche ouverte.
              {...(listLink(entry.to) as ComponentProps<typeof Link>)}
            />
          }
        >
          <ArrowLeftIcon data-icon="inline-start" />
          <span className={Pager ? "@max-lg:sr-only" : undefined}>{entry.label}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="hidden xl:inline-flex"
          aria-label={label}
          title={label}
          aria-expanded={open}
          aria-controls="items-list"
          data-cuelume-tap={open ? "close" : "open"}
          onClick={() => setListOpen(!open)}
        >
          {open ? <PanelLeftCloseIcon /> : <PanelLeftOpenIcon />}
        </Button>
      </div>
      {Pager ? (
        <Suspense fallback={null}>
          <Pager />
        </Suspense>
      ) : null}
    </div>
  );
}
