import { Link } from "@tanstack/react-router";

import { MainMenu } from "@/features/navigation/main-menu";
import { SectionTabs } from "@/features/navigation/section-tabs";
import { ThemeToggle } from "@/features/navigation/theme-toggle";
import type { ShellState } from "@/features/navigation/use-shell-state";
import { UserMenu } from "@/features/navigation/user-menu";
import { PlayedGameMenu } from "@/features/played-game/played-game-menu";
import { SearchPalette } from "@/features/search/search-palette";
import { SoundToggle } from "@/features/sound/sound-toggle";

/**
 * Barre du site : le menu, la recherche et les réglages, et dessous les pages de la section
 * ouverte. Sous `lg`, le menu descend dans `MobileNav`.
 */
export function SiteHeader({ state }: { state: ShellState }) {
  return (
    <header className="shrink-0 border-b bg-card">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:h-16">
        <Logo />
        <MainMenu state={state} />
        <div className="ml-auto flex min-w-0 items-center justify-end gap-2">
          <SearchPalette />
          <PlayedGameMenu />
          <UserMenu />
          <div className="hidden items-center gap-1 lg:flex">
            <SoundToggle />
            <ThemeToggle />
          </div>
        </div>
      </div>
      {state.tabs.length ? <SectionTabs state={state} /> : null}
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
