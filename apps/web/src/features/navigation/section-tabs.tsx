import { Button } from "@pokedata/ui/components/button";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import type { ShellState } from "@/features/navigation/use-shell-state";

/** Pages de la section ouverte, sous le menu ; la rangée défile quand la place manque. */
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
      className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto px-3 pb-2 sm:px-5"
    >
      {state.tabs.map((page) => {
        const active = page.path === path;
        return (
          <Button
            key={page.path}
            variant={active ? "secondary" : "ghost"}
            size="sm"
            nativeButton={false}
            aria-current={active ? "page" : undefined}
            data-cuelume-navigate=""
            render={<Link ref={active ? current : undefined} to={page.path} />}
          >
            {page.path === state.section?.path && page.title === state.section.title
              ? "Vue d’ensemble"
              : page.title}
          </Button>
        );
      })}
    </nav>
  );
}
