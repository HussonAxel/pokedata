import { Button } from "@pokedata/ui/components/button";
import { Link } from "@tanstack/react-router";

import { sections } from "@/features/navigation/pages";
import { ThemeToggle } from "@/features/navigation/theme-toggle";
import type { ShellState } from "@/features/navigation/use-shell-state";
import { UserMenu } from "@/features/navigation/user-menu";
import { PlayedGameMenu } from "@/features/played-game/played-game-menu";
import { SearchPalette } from "@/features/search/search-palette";
import { SoundToggle } from "@/features/sound/sound-toggle";

/** Menu, recherche et réglages, toujours visibles. Sous `lg`, le menu descend dans `MobileNav`. */
export function SiteHeader({ state }: { state: ShellState }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 px-3 sm:px-5 lg:h-16">
      <Logo />
      <nav aria-label="Menu principal" className="hidden items-center lg:flex xl:ml-3 xl:gap-1">
        {sections.map((section) => {
          const active = section.title === state.section?.title;
          return (
            <Button
              key={section.path}
              variant={active ? "default" : "ghost"}
              size="sm"
              nativeButton={false}
              aria-current={active ? "true" : undefined}
              data-cuelume-navigate=""
              render={<Link to={section.path} />}
            >
              {section.title}
            </Button>
          );
        })}
      </nav>
      <div className="ml-auto flex min-w-0 items-center justify-end gap-2">
        <SearchPalette />
        <PlayedGameMenu />
        <UserMenu />
        <div className="hidden items-center gap-1 lg:flex">
          <SoundToggle />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <Link
      to="/"
      aria-label="Pokedata, accueil"
      className="flex shrink-0 items-center gap-2 rounded-full text-2xl display outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <img src="/favicon.svg" alt="" width={32} height={32} className="size-8" />
      <span className="max-[22rem]:sr-only">Pokedata</span>
    </Link>
  );
}
