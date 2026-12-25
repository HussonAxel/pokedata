import { cn } from "@pokedata/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { staticPages, type StaticPage } from "@/features/navigation/pages";

/** Le Pokédex d'abord, puis ce qu'on consulte autour. */
const TILES = [
  "/pokedex",
  "/encyclopedie/attaques",
  "/encyclopedie/talents",
  "/encyclopedie/objets",
  "/encyclopedie/lieux",
  "/encyclopedie/types",
  "/pokedex/recherche",
] as const satisfies StaticPage["path"][];

/** Sous le titre d'une petite entrée qui ne se compte pas. */
const SHORT_NOTES: Partial<Record<StaticPage["path"], string>> = {
  "/encyclopedie/lieux": "Jeu par jeu",
  "/pokedex/recherche": "Croiser les critères",
};

/**
 * Entrées du catalogue sur l'accueil : une grande pour le Pokédex, qu'on vient presque toujours
 * chercher, et six petites pour le reste.
 */
export function CatalogueTiles({
  counts,
}: {
  /** Nombre d'entrées de chaque page, quand il se compte. */
  counts: Partial<Record<StaticPage["path"], number>>;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 @3xl/page:grid-cols-5 @3xl/page:gap-4">
      {TILES.map((path, index) => {
        const page = staticPages.find((entry) => entry.path === path)!;
        const main = index === 0;
        const count = counts[path]?.toLocaleString("fr-FR");
        return (
          <li key={path} className={cn(main && "col-span-2 @3xl/page:row-span-2")}>
            <Link
              to={path}
              data-cuelume-navigate=""
              className={cn(
                "group flex h-full flex-col justify-between gap-4 rounded-3xl bg-card p-5 elevated outline-none focus-visible:ring-2 focus-visible:ring-ring",
                main && "@3xl/page:p-7",
              )}
            >
              <span
                className={cn(
                  "flex items-start justify-between gap-3 leading-tight display group-hover:underline",
                  main ? "text-2xl @3xl/page:text-3xl" : "text-lg",
                )}
              >
                {page.title}
                {main ? (
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="mt-1 size-6 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                ) : null}
              </span>
              {main ? (
                <span className="flex items-baseline gap-2 text-muted-foreground">
                  <span className="text-5xl leading-none text-foreground display tabular-nums @3xl/page:text-7xl">
                    {count}
                  </span>
                  espèces
                </span>
              ) : (
                <span className="text-sm text-muted-foreground tabular-nums">
                  {count ?? SHORT_NOTES[path]}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
