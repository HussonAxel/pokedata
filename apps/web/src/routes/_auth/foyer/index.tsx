import {
  REGIONS,
  colonyPlan,
  createDex,
  netRates,
  rankOf,
  type Dex,
  type GameState,
} from "@pokedata/game";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@pokedata/ui/components/tabs";
import { cn } from "@pokedata/ui/lib/utils";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState } from "react";

import { PageContainer } from "@/components/page-container";
import { PageHeader, PageMeta, PageTitle } from "@/components/page-header";
import type { DomainMapHandle } from "@/features/foyer/domain-map";
import { DomainView, WeatherLine } from "@/features/foyer/domain-view";
import { ExpeditionsView } from "@/features/foyer/expeditions";
import { MissionsView } from "@/features/foyer/missions-view";
import { MonDialog, type MonTarget } from "@/features/foyer/mon-dialog";
import { foyerAccessOptions, foyerDexOptions, foyerSaveOptions } from "@/features/foyer/queries";
import { RitualsView } from "@/features/foyer/rituals-view";
import { RosterView } from "@/features/foyer/roster-view";
import { useFoyerGame } from "@/features/foyer/use-foyer-game";
import { DexView, WorkshopView } from "@/features/foyer/views";

export const Route = createFileRoute("/_auth/foyer/")({
  staticData: { immersive: true },
  loader: async ({ context }) => {
    const { allowed } = await context.queryClient.ensureQueryData(foyerAccessOptions());
    if (!allowed) return;
    await Promise.all([
      context.queryClient.ensureQueryData(foyerDexOptions()),
      context.queryClient.ensureQueryData(foyerSaveOptions()),
    ]);
  },
  head: () => ({ meta: [{ title: "Foyer · Pokedata" }, { name: "robots", content: "noindex" }] }),
  // Le jeu vit dans le navigateur (horloge, Phaser) : inutile de le rendre côté serveur.
  ssr: "data-only",
  component: Page,
});

function Page() {
  const { data: access } = useSuspenseQuery(foyerAccessOptions());
  if (!access.allowed) {
    return (
      <PageContainer className="max-w-2xl">
        <PageHeader>
          <PageTitle>Accès réservé</PageTitle>
          <PageMeta>
            Le Foyer est un jeu privé. Ton compte n'est pas dans la liste des joueurs.
          </PageMeta>
        </PageHeader>
      </PageContainer>
    );
  }
  return <Loaded />;
}

function Loaded() {
  const { data: species } = useSuspenseQuery(foyerDexOptions());
  const { data: saved } = useSuspenseQuery(foyerSaveOptions());
  const dex = useMemo(() => createDex(species), [species]);
  return <Game dex={dex} saved={saved.state} />;
}

const TABS = [
  { id: "domain", label: "Domaine" },
  { id: "roster", label: "Pokémon" },
  { id: "expeditions", label: "Expéditions" },
  { id: "missions", label: "Missions" },
  { id: "legends", label: "Légendaires" },
  { id: "workshop", label: "Atelier" },
  { id: "dex", label: "Pokédex" },
] as const;
type Tab = (typeof TABS)[number]["id"];

function Game({ dex, saved }: { dex: Dex; saved: GameState | null }) {
  const { state, apply } = useFoyerGame(dex, saved);
  const [tab, setTab] = useState<Tab>("domain");
  const [monTarget, setMonTarget] = useState<MonTarget | null>(null);
  const mapRef = useRef<DomainMapHandle>(null);
  const plan = useMemo(() => colonyPlan(state, dex), [state, dex]);
  const rates = useMemo(() => netRates(state, dex), [state, dex]);
  const selectMon = useCallback((uid: number) => setMonTarget({ uid }), []);

  return (
    <PageContainer
      className={cn(
        "max-w-440",
        // Le domaine remplit l'écran, comme une table de jeu ; le reste défile en page.
        tab === "domain" && "lg:h-[calc(100svh-4rem)]",
      )}
    >
      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as Tab)}
        className={cn(tab === "domain" && "min-h-0 flex-1")}
      >
        <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-4">
            <h1 className="text-2xl leading-tight display">{rankOf(state).name}</h1>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-muted-foreground tabular-nums">
              <WeatherLine state={state} />
              {state.run && tab !== "expeditions" && (
                <span>Expédition à {REGIONS[state.run.region - 1]}</span>
              )}
            </p>
          </div>
          <div className="min-w-0 max-sm:w-full">
            <TabsList aria-label="Sections du foyer">
              {TABS.map(({ id, label }) => (
                <TabsTrigger key={id} value={id}>
                  {label}
                  {id === "dex" && (
                    <span className="text-xs tabular-nums opacity-70">{state.caught.length}</span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </header>
        <TabsContent value="domain" className="flex min-h-0 flex-1 flex-col">
          <DomainView
            state={state}
            dex={dex}
            plan={plan}
            rates={rates}
            apply={apply}
            mapRef={mapRef}
            monOpen={!!monTarget}
            onSelectMon={selectMon}
            onOpenRoster={() => setTab("roster")}
          />
        </TabsContent>
        <TabsContent value="roster">
          <RosterView state={state} dex={dex} plan={plan} apply={apply} onSelectMon={selectMon} />
        </TabsContent>
        <TabsContent value="expeditions">
          <ExpeditionsView state={state} dex={dex} apply={apply} />
        </TabsContent>
        <TabsContent value="missions">
          <MissionsView state={state} dex={dex} apply={apply} />
        </TabsContent>
        <TabsContent value="legends">
          <RitualsView state={state} dex={dex} apply={apply} />
        </TabsContent>
        <TabsContent value="workshop">
          <WorkshopView state={state} apply={apply} />
        </TabsContent>
        <TabsContent value="dex">
          <DexView
            state={state}
            dex={dex}
            onSelectSpecies={(speciesId) => setMonTarget({ speciesId })}
          />
        </TabsContent>
      </Tabs>

      <MonDialog
        target={monTarget}
        state={state}
        dex={dex}
        plan={plan}
        apply={apply}
        onPet={(uid) => mapRef.current?.cheer(uid)}
        onClose={() => setMonTarget(null)}
      />
    </PageContainer>
  );
}
