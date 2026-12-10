import { ItemContent, ItemTitle } from "@pokedata/ui/components/item";
import { Link } from "@tanstack/react-router";

import { Column, ColumnBody, ColumnItem, ColumnList } from "@/components/columns-panel";
import { sections } from "@/features/navigation/pages";
import type { ShellState } from "@/features/navigation/use-shell-state";

/** Première colonne : les sections du site, en libellés techniques. */
export function SectionColumn({ state }: { state: ShellState }) {
  const active = state.section?.title;

  return (
    <Column className="w-full xl:w-44 xl:shrink-0">
      <ColumnBody>
        <ColumnList selectedIndex={sections.findIndex((entry) => entry.title === active)}>
          <nav aria-label="Sections" className="flex flex-col p-2">
            {sections.map((section) => (
              <ColumnItem
                key={section.path}
                selected={section.title === active}
                render={<Link to={section.path} preload={false} />}
              >
                <ItemContent>
                  <ItemTitle>
                    <span className="label-mono">{section.title}</span>
                  </ItemTitle>
                </ItemContent>
              </ColumnItem>
            ))}
          </nav>
        </ColumnList>
      </ColumnBody>
    </Column>
  );
}

/** Deuxième colonne : les pages de la section courante. */
export function PageColumn({ state }: { state: ShellState }) {
  if (!state.section) return null;

  return (
    <Column mobile={state.level === "pages"} className="w-full xl:w-64 xl:flex-none">
      <ColumnBody>
        {/* La colonne reste en place d'une section à l'autre ; seules ses pages fondent. */}
        <ColumnList
          selectedIndex={state.pages.findIndex((entry) => entry.path === state.page?.path)}
        >
          <nav
            key={state.section.title}
            aria-label={state.section.title}
            className="flex animate-in flex-col p-2 duration-150 fade-in-0 motion-reduce:animate-none"
          >
            {state.pages.map((page) => (
              <ColumnItem
                key={page.path}
                selected={page.path === state.page?.path}
                render={<Link to={page.path} preload="intent" />}
              >
                <ItemContent className="min-w-0">
                  {/* Une ligne par page : les lignes ont une hauteur fixe (indicateur glissant). */}
                  <ItemTitle className="max-w-full">
                    <span className="truncate" title={page.title}>
                      {page.title}
                    </span>
                  </ItemTitle>
                </ItemContent>
              </ColumnItem>
            ))}
          </nav>
        </ColumnList>
      </ColumnBody>
    </Column>
  );
}
