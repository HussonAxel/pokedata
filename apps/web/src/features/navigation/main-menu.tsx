import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuEntry,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuTrigger,
} from "@pokedata/ui/components/navigation-menu";
import { Link } from "@tanstack/react-router";
import { ChevronDownIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useId, useRef, useState } from "react";

import { SharedLayoutBg } from "@/components/motion/shared-layout-bg";
import { sectionPages, sections } from "@/features/navigation/pages";
import type { ShellState } from "@/features/navigation/use-shell-state";
import { SPRING_LAYOUT } from "@/lib/ease";

/** Un lien se dit « actif » dès que l'adresse commence comme la sienne : on compare exactement. */
const EXACT = { exact: true, includeSearch: false } as const;

/**
 * Menu principal, à partir de `lg` : les sections, et au survol les pages de chacune. On atteint
 * ainsi toute page du site depuis n'importe quelle fiche.
 */
export function MainMenu({ state }: { state: ShellState }) {
  const highlightId = useId();
  const underlineId = useId();
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState<string>();
  const [focused, setFocused] = useState<string>();
  const [open, setOpen] = useState<string | null>(null);
  /** Section qu'on vient d'ouvrir d'un clic : son panneau attend que le pointeur l'ait quittée. */
  const justOpened = useRef<string | null>(null);

  return (
    <NavigationMenu
      aria-label="Menu principal"
      className="hidden lg:block"
      value={open}
      onMouseLeave={() => setHovered(undefined)}
      onValueChange={(value: string | null, { reason }) => {
        if (reason === "trigger-hover" && value !== null && value === justOpened.current) return;
        setOpen(value);
      }}
    >
      {sections.map((section) => {
        const current = section.title === state.section?.title ? ("true" as const) : undefined;
        const pages = sectionPages(section.title);
        const link = <Link to={section.path} activeOptions={EXACT} data-sound="tap" />;

        return (
          <NavigationMenuItem
            key={section.path}
            value={section.path}
            onMouseEnter={() => setHovered(section.path)}
            onFocus={() => setFocused(section.path)}
            onBlur={() => setFocused(undefined)}
          >
            {(hovered ?? open ?? focused) === section.path && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-1/2 h-9 -translate-y-1/2 rounded-lg bg-muted"
                layoutId={reduce ? undefined : highlightId}
                // Sans fondu : le fond resterait caché derrière le panneau pendant le trajet.
                layoutCrossfade={false}
                transition={SPRING_LAYOUT}
              />
            )}
            {current && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2.5 bottom-0 h-0.5 bg-foreground xl:inset-x-3.5"
                layoutId={reduce ? undefined : underlineId}
                transition={SPRING_LAYOUT}
              />
            )}
            {pages.length < 2 ? (
              <NavigationMenuEntry aria-current={current} render={link}>
                {section.title}
              </NavigationMenuEntry>
            ) : (
              <>
                <NavigationMenuTrigger
                  className="group/trigger"
                  // Un lien, qui ouvre en plus un panneau : il garde son rôle.
                  role="link"
                  aria-current={current}
                  nativeButton={false}
                  // Un clic (ou Entrée) mène à la page de la section, sans laisser le panneau devant.
                  onClick={(event) => {
                    event.preventBaseUIHandler();
                    justOpened.current = section.path;
                    setOpen(null);
                  }}
                  onPointerLeave={() => {
                    justOpened.current = null;
                  }}
                  render={link}
                >
                  {section.title}
                  <ChevronDownIcon
                    aria-hidden="true"
                    className="size-3.5 opacity-65 transition duration-200 group-data-popup-open/trigger:rotate-180 group-data-popup-open/trigger:opacity-100 motion-reduce:transition-none"
                  />
                </NavigationMenuTrigger>
                <NavigationMenuContent>
                  <SharedLayoutBg
                    items={pages}
                    className="grid w-160 grid-cols-2 gap-1 p-2"
                    highlightClassName="rounded-lg bg-accent"
                    // Le fond de l'entrée descend dans son panneau, et y remonte.
                    layoutId={highlightId}
                  >
                    {(page) => (
                      <NavigationMenuLink
                        aria-current={page.path === state.page?.path ? "page" : undefined}
                        render={<Link to={page.path} activeOptions={EXACT} data-sound="tap" />}
                      >
                        <span className="font-semibold">{page.label}</span>
                        <span className="text-sm text-muted-foreground">{page.description}</span>
                      </NavigationMenuLink>
                    )}
                  </SharedLayoutBg>
                </NavigationMenuContent>
              </>
            )}
          </NavigationMenuItem>
        );
      })}
    </NavigationMenu>
  );
}
