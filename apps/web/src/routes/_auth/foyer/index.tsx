import {
  REGIONS,
  createDex,
  placedName,
  productionKind,
  isDay,
  netRates,
  type Dex,
  type GameState,
} from "@pokedata/game";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Dialog, DialogContent, DialogTitle } from "@pokedata/ui/components/dialog";

import { PageContainer } from "@/components/page-container";
import { PageEyebrow, PageHeader, PageMeta, PageTitle } from "@/components/page-header";
import { BuildingPanel } from "@/features/foyer/building-panel";
import { DaycarePanel } from "@/features/foyer/daycare-panel";
import { DomainMap } from "@/features/foyer/domain-map";
import { ResourceBar, WeekBanner } from "@/features/foyer/foyer-ui";
import { MonBox } from "@/features/foyer/mon-box";
import { MonDialog, type MonTarget } from "@/features/foyer/mon-dialog";
import { foyerAccessOptions, foyerDexOptions, foyerSaveOptions } from "@/features/foyer/queries";
import { MissionsView } from "@/features/foyer/missions-view";
import { RitualsView } from "@/features/foyer/rituals-view";
import { useFoyerGame } from "@/features/foyer/use-foyer-game";
import { ExpeditionsView } from "@/features/foyer/expeditions";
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
          <PageEyebrow>foyer</PageEyebrow>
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
  { id: "dex", label: "Pokédex" },
  { id: "expeditions", label: "Expéditions" },
  { id: "missions", label: "Missions" },
  { id: "legends", label: "Légendaires" },
  { id: "workshop", label: "Atelier" },
] as const;
type Tab = (typeof TABS)[number]["id"];

function Game({ dex, saved }: { dex: Dex; saved: GameState | null }) {
  const { state, apply } = useFoyerGame(dex, saved);
  const [tab, setTab] = useState<Tab>("domain");
  /** Bâtiment placé ouvert en fenêtre (identifiant d'instance). */
  const [building, setBuilding] = useState<string | null>(null);
  const [monTarget, setMonTarget] = useState<MonTarget | null>(null);
  const rates = netRates(state, dex);

  return (
    <PageContainer className="max-w-7xl gap-5">
      <PageHeader>
        <PageEyebrow>foyer ( prototype )</PageEyebrow>
        <PageTitle>Le domaine</PageTitle>
        <PageMeta>
          Pokédex <span className="font-mono tabular-nums">{state.caught.length}</span> / {dex.size}
          {" · "}
          {isDay(state.lastTick) ? "il fait jour" : "il fait nuit"}
          {state.mons.some((mon) => mon.shiny) &&
            ` · ${state.mons.filter((mon) => mon.shiny).length} chromatique(s)`}
          {state.run && ` · expédition à ${REGIONS[state.run.region - 1]}`}
        </PageMeta>
      </PageHeader>

      <WeekBanner state={state} dex={dex} />

      <ResourceBar state={state} rates={rates} />

      <div role="tablist" aria-label="Sections du foyer" className="flex gap-1 border-b">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`foyer-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`foyer-panel-${id}`}
            onClick={() => setTab(id)}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground aria-selected:border-primary aria-selected:text-foreground"
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`foyer-panel-${tab}`} aria-labelledby={`foyer-tab-${tab}`}>
        {tab === "domain" && (
          <div className="flex min-w-0 flex-col gap-5">
            <DomainMap
              state={state}
              apply={apply}
              selected={building}
              onSelectBuilding={(id) => id !== "center" && setBuilding(id)}
              onSelectMon={(uid) => setMonTarget({ uid })}
            />
            <p className="text-sm text-muted-foreground">
              Clique sur un bâtiment pour le gérer, ou sur un Pokémon pour voir sa fiche.
            </p>
            <MonBox state={state} dex={dex} onSelectMon={(uid) => setMonTarget({ uid })} />
          </div>
        )}
        {tab === "dex" && (
          <DexView
            state={state}
            dex={dex}
            onSelectSpecies={(speciesId) => setMonTarget({ speciesId })}
          />
        )}
        {tab === "expeditions" && <ExpeditionsView state={state} dex={dex} apply={apply} />}
        {tab === "missions" && <MissionsView state={state} dex={dex} apply={apply} />}
        {tab === "legends" && <RitualsView state={state} dex={dex} apply={apply} />}
        {tab === "workshop" && <WorkshopView state={state} apply={apply} />}
      </div>

      {/* Le bâtiment s'ouvre en fenêtre par-dessus la carte, qui garde toute la largeur. */}
      <Dialog open={!!building} onOpenChange={(open) => !open && setBuilding(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogTitle className="sr-only">
            {building ? placedName(state, building) : ""}
          </DialogTitle>
          {building === "daycare" ? (
            <DaycarePanel state={state} dex={dex} apply={apply} />
          ) : building && productionKind(state, building) ? (
            <BuildingPanel
              id={building}
              state={state}
              dex={dex}
              apply={apply}
              onSelectMon={(uid) => setMonTarget({ uid })}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <MonDialog
        target={monTarget}
        state={state}
        dex={dex}
        apply={apply}
        onClose={() => setMonTarget(null)}
      />
    </PageContainer>
  );
}
