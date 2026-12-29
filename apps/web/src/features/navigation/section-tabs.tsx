import { Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import type { ShellState } from "@/features/navigation/use-shell-state";

const EXACT = { exact: true, includeSearch: false } as const;

/**
 * Pages de la section ouverte, au bas de la barre du site ; la rangée défile quand la place manque.
 * Soulignées et non en pilule : on ne les confond ni avec le menu, ni avec un filtre.
 */
export function SectionTabs({ state }: { state: ShellState }) {
  const current = useRef<HTMLAnchorElement>(null);
  const path = state.page?.path;

  // Sur mobile, l'onglet ouvert peut être hors de l'écran.
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);

  return (
    <nav
      aria-label={state.section?.title}
      className="mx-auto no-scrollbar flex w-full max-w-7xl gap-5 overflow-x-auto border-t px-4 sm:px-6"
    >
      {state.tabs.map((page) => {
        const active = page.path === path;
        return (
          <Link
            key={page.path}
            ref={active ? current : undefined}
            to={page.path}
            // Le lien se dit « actif » dès que l'adresse commence comme la sienne : on compare exactement.
            activeOptions={EXACT}
            aria-current={active ? "page" : undefined}
            data-cuelume-navigate=""
            className="flex h-11 shrink-0 items-center border-b-2 border-transparent text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:border-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground pointer-coarse:h-11"
          >
            {page.label}
          </Link>
        );
      })}
    </nav>
  );
}
