import { Link } from "@tanstack/react-router";
import {
  ArrowUpRightIcon,
  BackpackIcon,
  CircleDotIcon,
  HexagonIcon,
  MapPinnedIcon,
  OrbitIcon,
  ZapIcon,
} from "lucide-react";

import { SharedLayoutBg } from "@/components/motion/shared-layout-bg";
import { staticPages, type StaticPage } from "@/features/navigation/pages";

const TILES = [
  { path: "/pokedex", icon: CircleDotIcon },
  { path: "/encyclopedie/attaques", icon: ZapIcon },
  { path: "/encyclopedie/talents", icon: OrbitIcon },
  { path: "/encyclopedie/objets", icon: BackpackIcon },
  { path: "/encyclopedie/lieux", icon: MapPinnedIcon },
  { path: "/encyclopedie/types", icon: HexagonIcon },
] as const;

export function CatalogueTiles({
  counts,
}: {
  counts: Partial<Record<StaticPage["path"], number>>;
}) {
  return (
    <section aria-labelledby="catalogue-title" className="flex flex-col gap-4">
      <h2 id="catalogue-title" className="flex h-9 items-center text-xl display @2xl/page:text-2xl">
        Parcourir
      </h2>
      <SharedLayoutBg
        items={TILES}
        className="grid grid-cols-2 gap-1 border-y py-2 @2xl/page:grid-cols-3 @2xl/page:gap-x-6"
      >
        {({ path, icon: Icon }) => {
          const page = staticPages.find((entry) => entry.path === path)!;
          const count = counts[path]?.toLocaleString("fr-FR");
          return (
            <Link
              to={path}
              data-cuelume-navigate=""
              className="group flex h-full items-center gap-3 rounded-xl px-2 py-4 outline-none focus-visible:ring-2 focus-visible:ring-ring @2xl/page:px-4 @5xl/page:gap-4 @5xl/page:py-5"
            >
              <Icon aria-hidden="true" strokeWidth={1.7} className="size-5 shrink-0" />
              <span className="flex flex-col gap-x-2 @4xl/page:flex-row @4xl/page:items-baseline">
                <span className="text-sm font-semibold tracking-tight @lg/page:text-base">
                  {page.title}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums @lg/page:text-sm">
                  {count ?? "Par jeu"}
                </span>
              </span>
              <ArrowUpRightIcon
                aria-hidden="true"
                className="ml-auto hidden size-4 text-muted-foreground transition-transform group-hover:text-foreground motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5 @lg/page:block"
              />
            </Link>
          );
        }}
      </SharedLayoutBg>
    </section>
  );
}
