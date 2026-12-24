import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@pokedata/ui/components/dialog";
import { Item, ItemContent, ItemTitle } from "@pokedata/ui/components/item";
import { cn } from "@pokedata/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { MenuIcon, SearchIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { sections, staticPages } from "@/features/navigation/pages";
import { ThemeToggle } from "@/features/navigation/theme-toggle";
import type { ShellState } from "@/features/navigation/use-shell-state";
import { openSearchPalette } from "@/features/search/use-search-shortcut";
import { SoundToggle } from "@/features/sound/sound-toggle";

/** Sections à portée de pouce ; les autres sont dans le menu. */
const BAR_SECTIONS = ["Pokédex", "Stratégie", "Collection"] as const;

const ITEM_CLASS =
  "flex h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-foreground";

/** Barre du bas, sous `lg` : les trois sections principales, la recherche et le menu complet. */
export function MobileNav({ state }: { state: ShellState }) {
  const [first, second, third] = BAR_SECTIONS.map((title) =>
    sections.find((section) => section.title === title)!,
  );
  const link = (section: (typeof sections)[number]) => {
    const active = section.title === state.section?.title;
    return (
      <Link
        to={section.path}
        aria-current={active ? "true" : undefined}
        data-cuelume-navigate=""
        className={ITEM_CLASS}
      >
        <BarIcon active={active}>
          <section.icon className="size-5" />
        </BarIcon>
        {section.title}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Menu principal"
      className="flex shrink-0 items-center gap-1 border-t bg-card px-2 pt-1 pb-safe lg:hidden"
    >
      {link(first!)}
      {link(second!)}
      <button type="button" className={ITEM_CLASS} onClick={openSearchPalette}>
        <span className="grid h-7 w-14 place-items-center rounded-full bg-primary text-primary-foreground">
          <SearchIcon className="size-5" />
        </span>
        Chercher
      </button>
      {link(third!)}
      <SiteMenu />
    </nav>
  );
}

function BarIcon({ active = false, children }: { active?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "grid h-7 w-14 place-items-center rounded-full transition-colors",
        active && "bg-secondary",
      )}
    >
      {children}
    </span>
  );
}

/** Tout le site sur un écran, avec les réglages que l'en-tête mobile n'a pas la place de montrer. */
function SiteMenu() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<button type="button" className={ITEM_CLASS} />}>
        <BarIcon>
          <MenuIcon className="size-5" />
        </BarIcon>
        Menu
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Menu</DialogTitle>
          <DialogDescription className="sr-only">Toutes les pages du site.</DialogDescription>
        </DialogHeader>
        <div className="-mx-2 flex min-h-0 flex-col gap-4 overflow-y-auto px-2">
          {[...sections.map((section) => section.title), "Accueil"].map((title) => (
            <section key={title} aria-label={title} className="flex flex-col gap-1">
              <h3 className="px-3 caption text-muted-foreground">
                {title === "Accueil" ? "Le site" : title}
              </h3>
              <ul className="grid grid-cols-2 gap-x-1">
                {staticPages
                  .filter((page) => page.section === title)
                  .map((page) => (
                    <li key={page.path}>
                      <DialogClose
                        nativeButton={false}
                        render={<Item size="row" render={<Link to={page.path} />} />}
                      >
                        <ItemContent className="min-w-0">
                          <ItemTitle>{page.title}</ItemTitle>
                        </ItemContent>
                      </DialogClose>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
          <div className="flex items-center justify-between gap-3 border-t pt-3">
            <span className="text-muted-foreground">Sons et thème</span>
            <span className="flex gap-2">
              <SoundToggle />
              <ThemeToggle />
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
