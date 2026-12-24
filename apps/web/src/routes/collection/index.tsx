import { Button } from "@pokedata/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Suspense } from "react";

import Loader from "@/components/loader";
import { PageContainer } from "@/components/page-container";
import {
  nationalDexOptions,
  NationalCollection,
  RegionalCollection,
} from "@/features/collection/collection-view";
import { collectionSearchSchema, NATIONAL_DEX } from "@/features/collection/search";
import { GameSelect } from "@/features/played-game/game-select";
import { readPlayedGame, usePlayedGame } from "@/features/played-game/played-game";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";
import { LATEST_GENERATION } from "@/features/pokedex/generation";
import { regionalDexDetailOptions, regionalDexListOptions } from "@/features/pokedex/queries";

type RegionalDex = { identifier: string; name: string; versionGroupIds: number[] };

/** Pokédex à compléter dans une partie, et celui qui est ouvert. */
function openedDex(list: RegionalDex[], game: number | undefined, requested: string | undefined) {
  const regional =
    game === undefined ? [] : list.filter((dex) => dex.versionGroupIds.includes(game));
  const opened =
    requested === NATIONAL_DEX
      ? undefined
      : (regional.find((dex) => dex.identifier === requested) ?? regional[0]);
  return { regional, opened };
}

export const Route = createFileRoute("/collection/")({
  validateSearch: collectionSearchSchema,
  loaderDeps: ({ search }) => ({ dex: search.dex }),
  loader: async ({ context, deps }) => {
    const { entries } = await context.queryClient.ensureQueryData(regionalDexListOptions());
    const { opened } = openedDex(entries, readPlayedGame()?.id, deps.dex);
    if (opened)
      await context.queryClient.ensureQueryData(regionalDexDetailOptions(opened.identifier));
    else await context.queryClient.ensureQueryData(nationalDexOptions());
  },
  head: () => ({ meta: [{ title: "Collection · Pokedata" }] }),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const played = usePlayedGame();
  const { data } = useSuspenseQuery(regionalDexListOptions());
  const { regional, opened } = openedDex(data.entries, played?.id, search.dex);
  const tabs = [
    ...regional.map((dex) => ({ id: dex.identifier, name: dex.name })),
    { id: NATIONAL_DEX, name: "National" },
  ];
  const current = opened?.identifier ?? NATIONAL_DEX;

  const view = {
    search,
    onSearch: (patch: Partial<typeof search>) =>
      void navigate({
        search: (previous) => ({ ...previous, ...patch }),
        replace: true,
        resetScroll: false,
      }),
  };

  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Pokédex à compléter" className="no-scrollbar flex gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <Button
              key={tab.id}
              variant={tab.id === current ? "default" : "ghost"}
              size="sm"
              nativeButton={false}
              aria-current={tab.id === current ? "page" : undefined}
              data-cuelume-select=""
              render={
                <Link
                  to="/collection"
                  search={(previous) => ({ ...previous, dex: tab.id })}
                  resetScroll={false}
                />
              }
            >
              {tab.name}
            </Button>
          ))}
        </nav>
        <GameSelect />
      </div>

      <Suspense key={current} fallback={<Loader />}>
        {opened && played ? (
          <RegionalCollection
            {...view}
            dex={opened.identifier}
            game={played.id}
            gameName={`${VERSION_GROUPS[played.id]?.name ?? "Ma partie"} · ${opened.name}`}
            gen={played.generation}
          />
        ) : (
          <NationalCollection
            {...view}
            game={null}
            gameName="Pokédex national"
            gen={LATEST_GENERATION}
          />
        )}
      </Suspense>
    </PageContainer>
  );
}
