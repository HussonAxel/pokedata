import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef } from "react";

import type { ShellState } from "@/features/navigation/use-shell-state";
import { SPRING_LAYOUT } from "@/lib/ease";

const EXACT = { exact: true, includeSearch: false } as const;

/**
 * Pages de la section ouverte, au bas de la barre du site ; la rangée défile quand la place manque.
 * Soulignées et non en pilule : on ne les confond ni avec le menu, ni avec un filtre.
 */
export function SectionTabs({ state }: { state: ShellState }) {
  const current = useRef<HTMLAnchorElement>(null);
  const underlineId = useId();
  const reduce = useReducedMotion();
  const path = state.page?.path;

  // Sur mobile, l'onglet ouvert peut être hors de l'écran.
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);

  return (
    <motion.nav
      layoutRoot
      layoutScroll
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
            data-sound="tap"
            className="relative flex h-11 shrink-0 items-center pb-0.5 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:font-semibold aria-[current=page]:text-foreground pointer-coarse:h-11"
          >
            {page.label}
            {active && (
              <motion.span
                aria-hidden="true"
                layoutId={reduce ? undefined : underlineId}
                transition={SPRING_LAYOUT}
                className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground"
              />
            )}
          </Link>
        );
      })}
    </motion.nav>
  );
}
