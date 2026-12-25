import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@pokedata/ui/components/breadcrumb";
import { Button } from "@pokedata/ui/components/button";
import { Link, useMatches } from "@tanstack/react-router";
import { ArrowLeftIcon, PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react";
import { Suspense, type ComponentProps } from "react";

import {
  ITEMS_COLUMNS,
  listStartsOpen,
  type ItemsColumnId,
} from "@/features/navigation/items-columns";
import { useShellLayout } from "@/features/navigation/shell-layout";
import type { ShellState } from "@/features/navigation/use-shell-state";

/** La liste garde ses filtres ; ce qui ne concerne que la fiche n'y revient pas. */
const listLink = (to: string) => ({
  to,
  // Sans cela, le lien vers la liste se dirait « page courante » depuis une de ses fiches.
  activeOptions: { exact: true },
  search: (previous: object) => ({ ...previous, onglet: undefined, jeu: undefined }),
});

/** Nom de la fiche ouverte, que chaque route donne avec ses données. */
const useEntryName = () => {
  const data: unknown = useMatches().at(-1)?.loaderData;
  return data && typeof data === "object" && "name" in data && typeof data.name === "string"
    ? data.name
    : undefined;
};

/**
 * Au-dessus d'une fiche : où l'on est dans le site, la liste à ouvrir à côté (à partir de `xl`),
 * et la fiche voisine quand la liste a un ordre.
 */
export function DetailToolbar({
  column,
  section,
}: {
  column: ItemsColumnId;
  section: ShellState["section"];
}) {
  const {
    state,
    actions: { setListOpen },
  } = useShellLayout();
  const name = useEntryName();
  const entry = ITEMS_COLUMNS[column];
  const Pager = "Pager" in entry ? entry.Pager : undefined;
  const open = state.listOpen ?? listStartsOpen(column);
  const label = open ? "Fermer la liste" : "Ouvrir la liste à côté";
  // L'adresse vient d'un tableau : ses paramètres sont ceux de la fiche ouverte.
  const list = <Link {...(listLink(entry.to) as ComponentProps<typeof Link>)} />;

  return (
    <div className="mx-auto flex min-h-12 w-full max-w-7xl items-center justify-between gap-3 px-4 pt-2 sm:px-6">
      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          className="-ml-2 @lg:hidden"
          aria-label={`Revenir à la liste : ${entry.label}`}
          nativeButton={false}
          render={list}
        >
          <ArrowLeftIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-ml-2 hidden xl:inline-flex"
          aria-label={label}
          title={label}
          aria-expanded={open}
          aria-controls="items-list"
          data-cuelume-tap={open ? "close" : "open"}
          onClick={() => setListOpen(!open)}
        >
          {open ? <PanelLeftCloseIcon /> : <PanelLeftOpenIcon />}
        </Button>
        <Breadcrumb aria-label="Fil d’Ariane" className="@max-lg:hidden">
          <BreadcrumbList>
            {section && section.path !== entry.to ? (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink
                    render={<Link to={section.path} activeOptions={{ exact: true }} />}
                  >
                    {section.title}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            ) : null}
            <BreadcrumbItem>
              <BreadcrumbLink render={list}>{entry.label}</BreadcrumbLink>
            </BreadcrumbItem>
            {name ? (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{name}</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            ) : null}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      {Pager ? (
        <Suspense fallback={null}>
          <Pager />
        </Suspense>
      ) : null}
    </div>
  );
}
