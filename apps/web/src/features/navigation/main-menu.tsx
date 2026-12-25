import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuEntry,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuTrigger,
} from "@pokedata/ui/components/navigation-menu";
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";

import { sectionPages, sections } from "@/features/navigation/pages";
import type { ShellState } from "@/features/navigation/use-shell-state";

/** Un lien se dit « actif » dès que l'adresse commence comme la sienne : on compare exactement. */
const EXACT = { exact: true, includeSearch: false } as const;

/**
 * Menu principal, à partir de `lg` : les sections, et au survol les pages de chacune. On atteint
 * ainsi toute page du site depuis n'importe quelle fiche.
 */
export function MainMenu({ state }: { state: ShellState }) {
  const [open, setOpen] = useState<string | null>(null);
  /** Section qu'on vient d'ouvrir d'un clic : son panneau attend que le pointeur l'ait quittée. */
  const justOpened = useRef<string | null>(null);

  return (
    <NavigationMenu
      aria-label="Menu principal"
      className="hidden lg:block"
      value={open}
      onValueChange={(value: string | null, { reason }) => {
        if (reason === "trigger-hover" && value !== null && value === justOpened.current) return;
        setOpen(value);
      }}
    >
      {sections.map((section) => {
        const current = section.title === state.section?.title ? ("true" as const) : undefined;
        const pages = sectionPages(section.title);
        const link = <Link to={section.path} activeOptions={EXACT} data-cuelume-navigate="" />;

        if (pages.length < 2) {
          return (
            <NavigationMenuItem key={section.path} value={section.path}>
              <NavigationMenuEntry aria-current={current} render={link}>
                {section.title}
              </NavigationMenuEntry>
            </NavigationMenuItem>
          );
        }

        return (
          <NavigationMenuItem key={section.path} value={section.path}>
            <NavigationMenuTrigger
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
            </NavigationMenuTrigger>
            <NavigationMenuContent>
              <ul className="grid w-160 grid-cols-2 gap-1 p-2">
                {pages.map((page) => (
                  <li key={page.path}>
                    <NavigationMenuLink
                      aria-current={page.path === state.page?.path ? "page" : undefined}
                      render={
                        <Link to={page.path} activeOptions={EXACT} data-cuelume-navigate="" />
                      }
                    >
                      <span className="font-semibold">{page.label}</span>
                      <span className="text-sm text-muted-foreground">{page.description}</span>
                    </NavigationMenuLink>
                  </li>
                ))}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
        );
      })}
    </NavigationMenu>
  );
}
