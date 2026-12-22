import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@pokedata/ui/components/breadcrumb";
import { cn } from "@pokedata/ui/lib/utils";
import { Link } from "@tanstack/react-router";

import { ThemeToggle } from "@/features/navigation/theme-toggle";
import { UserMenu } from "@/features/navigation/user-menu";
import { PlayedGameMenu } from "@/features/played-game/played-game-menu";
import { SearchPalette } from "@/features/search/search-palette";
import { SoundToggle } from "@/features/sound/sound-toggle";
import type { ShellState } from "@/features/navigation/use-shell-state";

/** Barre givrée flottante, détachée du panneau à colonnes (docs/design.md). */
export function SiteHeader({ state }: { state: ShellState }) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 rounded-xl bg-card px-4 ring-1 ring-border backdrop-blur-xl">
      <div className="flex min-w-0 items-center gap-4">
        <Logo short={state.section !== undefined} />
        <Crumbs state={state} />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <SearchPalette />
        <PlayedGameMenu />
        <UserMenu />
        <SoundToggle />
        <ThemeToggle />
      </div>
    </header>
  );
}

/** `short` : sur petit écran, l'initiale suffit et laisse la place au fil d'Ariane. */
function Logo({ short }: { short: boolean }) {
  return (
    <Link
      to="/"
      aria-label="Pokedata, accueil"
      className="flex shrink-0 items-center gap-1.5 font-dot text-xl leading-none font-black tracking-wider uppercase sm:text-2xl"
    >
      <span>
        P<span className={cn(short && "max-sm:hidden")}>okedata</span>
      </span>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />
    </Link>
  );
}

/**
 * Le chemin parcouru. Une seule colonne de navigation est affichée : le fil
 * permet de remonter d'un niveau, le logo de revenir à l'accueil.
 */
function Crumbs({ state }: { state: ShellState }) {
  if (!state.section) return null;

  return (
    <Breadcrumb aria-label="Fil d'Ariane" className="min-w-0 overflow-hidden">
      <BreadcrumbList className="min-w-0 flex-nowrap">
        {/* Sur petit écran, seul le dernier niveau reste : la section cède la place à la page. */}
        <BreadcrumbSeparator className={cn(state.page && "max-sm:hidden")}>/</BreadcrumbSeparator>
        <BreadcrumbItem className={cn("min-w-0", state.page ? "shrink-0 max-sm:hidden" : "")}>
          <BreadcrumbLink
            className="min-w-0"
            render={<Link to={state.section.path} preload={false} />}
          >
            <span className="block truncate">{state.section.title}</span>
          </BreadcrumbLink>
        </BreadcrumbItem>
        {state.page ? (
          <>
            <BreadcrumbSeparator>/</BreadcrumbSeparator>
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbLink className="min-w-0" render={<Link to={state.page.path} />}>
                <span className="block truncate">{state.page.title}</span>
              </BreadcrumbLink>
            </BreadcrumbItem>
          </>
        ) : null}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
