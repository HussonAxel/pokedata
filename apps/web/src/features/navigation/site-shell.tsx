import { useMatches, useRouterState } from "@tanstack/react-router";
import { Suspense, type ReactNode } from "react";

import { CollectionSync } from "@/features/collection/collection-sync";
import { ColumnSkeleton } from "@/features/navigation/column-skeleton";
import { DetailToolbar } from "@/features/navigation/detail-toolbar";
import { ITEMS_COLUMNS, listStartsOpen } from "@/features/navigation/items-columns";
import { MobileNav } from "@/features/navigation/mobile-nav";
import { SectionTabs } from "@/features/navigation/section-tabs";
import { ShellLayoutProvider, useShellLayout } from "@/features/navigation/shell-layout";
import { SiteHeader } from "@/features/navigation/site-header";
import { useShellState, type ShellState } from "@/features/navigation/use-shell-state";

/**
 * Coquille du site : menu et recherche toujours visibles en haut, barre du bas sur mobile, et la
 * page entre les deux. Une liste seule prend toute la largeur ; à côté d'une fiche, elle se range
 * dans un volet qu'on ouvre ou ferme.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  const state = useShellState();

  return (
    <ShellLayoutProvider>
      <div className="flex h-svh flex-col">
        <a
          href="#contenu"
          className="sr-only z-50 rounded-full bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
        >
          Aller au contenu
        </a>
        <SiteHeader state={state} />
        {state.tabs.length ? <SectionTabs state={state} /> : null}
        {state.list ? (
          <ListPage state={state}>{children}</ListPage>
        ) : (
          <div className="flex min-h-0 flex-1">
            <SideList state={state} />
            <ShellContent state={state}>{children}</ShellContent>
          </div>
        )}
        <MobileNav state={state} />
        <CollectionSync />
      </div>
    </ShellLayoutProvider>
  );
}

/** Page d'une liste : son en-tête (la route), puis la liste, qui défile seule. */
function ListPage({ state, children }: { state: ShellState; children: ReactNode }) {
  if (!state.itemsColumn) return null;
  const { Column } = ITEMS_COLUMNS[state.itemsColumn];

  return (
    <main id="contenu" className="flex min-h-0 flex-1 flex-col">
      {children}
      <Suspense fallback={<ColumnSkeleton layout="page" />}>
        <Column layout="page" />
      </Suspense>
    </main>
  );
}

/** Liste à côté d'une fiche, à partir de `xl` : en dessous, la fiche prend toute la place. */
function SideList({ state }: { state: ShellState }) {
  const { listOpen } = useShellLayout().state;
  if (!state.itemsColumn || !(listOpen ?? listStartsOpen(state.itemsColumn))) return null;
  const { Column } = ITEMS_COLUMNS[state.itemsColumn];

  return (
    <Suspense fallback={<ColumnSkeleton layout="side" />}>
      <Column layout="side" />
    </Suspense>
  );
}

function ShellContent({ state, children }: { state: ShellState; children: ReactNode }) {
  // Une navigation est en cours : l'URL a changé, la nouvelle vue n'est pas encore prête.
  const pending = useRouterState({ select: (router) => router.isLoading });
  const pathname = useMatches().at(-1)?.pathname;

  return (
    <div
      data-scroll-restoration-id="content"
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
      // L'ancienne vue reste affichée pendant le chargement ; elle ne s'estompe que si celui-ci
      // dure, pour qu'un clic servi par le cache ne clignote pas.
      className="relative @container min-w-0 flex-1 overflow-y-auto transition-opacity duration-200 data-pending:opacity-60 data-pending:delay-200"
    >
      {state.detail && state.itemsColumn ? <DetailToolbar column={state.itemsColumn} /> : null}
      {/* Clé = chemin : changer de page ou de Pokémon fond en douceur, changer un filtre ne remonte rien. */}
      <div key={pathname} className="animate-in duration-150 fade-in-0 motion-reduce:animate-none">
        {children}
      </div>
    </div>
  );
}
