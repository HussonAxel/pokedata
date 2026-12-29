import {
  KIND_NAMES,
  buildCost,
  buildNew,
  buildProblem,
  buyPlot,
  canPay,
  demolish,
  demolishProblem,
  demolishRefund,
  domainLevel,
  editPaths,
  forecast,
  isStructure,
  moveBuilding,
  placedById,
  placedName,
  productionKind,
  STRUCTURES,
  structureKind,
  type AlertTarget,
  type BuildingId,
  type BuildingKind,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Gains,
  type StructureId,
  type ResourceId,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@pokedata/ui/components/dialog";
import { cn } from "@pokedata/ui/lib/utils";
import { ChartNoAxesCombined, ChevronLeft, Hammer, Sprout, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import { useMediaQuery } from "@/lib/hooks/use-media-query";

import { BuildPalette, toolFor, type BuildCategory } from "./build-palette";
import { BuildingPanel } from "./building-panel";
import { DaycarePanel } from "./daycare-panel";
import { DomainMap, type DomainMapHandle } from "./domain-map";
import { FarmingPanel, FarmingDetail } from "./farming-panel";
import { CostList, ResourceStrip } from "./foyer-ui";
import { OverviewPanel, WeatherIcon } from "./overview-panel";
import type { DomainCallbacks, Tool } from "./scene/domain-scene";
import { StockOutlookDialog } from "./stock-outlook";
import { CenterPanel, StructurePanel } from "./structure-panel";
import type { Apply } from "./use-foyer-game";

const EXPLORE: Tool = { id: "explore" };
const hour = new Intl.DateTimeFormat("fr-FR", { hour: "numeric" });

/** Le temps qu'il fait et celui qui vient, dans l'en-tête de la page. */
export function WeatherLine({ state }: { state: GameState }) {
  const [now, ...later] = forecast(state.lastTick, 6);
  const next = later.find((slot) => slot.weather.id !== now!.weather.id);
  return (
    <span title={now!.weather.effect} className="inline-flex items-center gap-1.5">
      <WeatherIcon id={now!.weather.id} time={state.lastTick} className="size-6" />
      {now!.weather.name}
      {next && `, puis ${next.weather.name.toLowerCase()} à ${hour.format(next.from)}`}
    </span>
  );
}

/**
 * Le domaine : la réserve en haut, la carte au centre, un panneau à côté. Le panneau montre
 * la vie du foyer, ou la construction choisie ; sur un petit écran, celle-ci s'ouvre en
 * fenêtre et la vie du foyer suit sous la carte.
 */
export function DomainView({
  state,
  dex,
  plan,
  rates,
  apply,
  mapRef,
  monOpen,
  onSelectMon,
  onOpenRoster,
}: {
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
  rates: Gains;
  apply: Apply;
  mapRef: RefObject<DomainMapHandle | null>;
  monOpen: boolean;
  onSelectMon: (uid: number) => void;
  onOpenRoster: () => void;
}) {
  const wide = useMediaQuery("(min-width: 64rem)");
  const [building, setBuilding] = useState<string | null>(null);
  const [category, setCategory] = useState<BuildCategory | null>(null);
  const [paletteHeight, setPaletteHeight] = useState(0);
  const mapStage = useRef<HTMLDivElement>(null);
  const buildingMode = category !== null;
  useEffect(() => {
    if (!wide && buildingMode) mapStage.current?.scrollIntoView({ block: "center" });
  }, [buildingMode, wide]);
  const [tool, setTool] = useState<Tool>(EXPLORE);
  const [doomed, setDoomed] = useState<string | null>(null);
  const [farming, setFarming] = useState(false);
  const [resource, setResource] = useState<ResourceId | null>(null);
  const [full, setFull] = useState(false);
  // Une construction démolie ne reste pas ouverte.
  const selected = building && placedById(state, building) ? building : null;

  const openPalette = useCallback((next: BuildCategory) => {
    setFarming(false);
    setCategory(next);
    setTool(toolFor(next));
    setBuilding(null);
  }, []);
  const closePalette = useCallback(() => {
    setCategory(null);
    setTool(EXPLORE);
  }, []);

  // Échap revient d'un cran : l'outil, puis la palette, puis le panneau.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector('[role="dialog"]')
      )
        return;
      if (tool.id === "place" || tool.id === "demolish") setTool({ id: "move" });
      else if (category) closePalette();
      else if (building) setBuilding(null);
      else setFarming(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tool, category, closePalette, building]);

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  // Toute la page passe en plein écran, pour que les fenêtres restent au-dessus de la carte.
  const toggleFull = () => {
    setFull(!full);
    if (full) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    } else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  const wreck = (id: string) => {
    const name = placedName(state, id);
    if (apply(demolish(state, id), `${name} : démoli.`)) setDoomed(null);
  };
  /** Un décor s'enlève d'un clic ; le reste demande confirmation. */
  const askDemolish = (id: string) => {
    const problem = demolishProblem(state, id);
    const kind = structureKind(state, id);
    if (problem) apply({ ok: false, error: problem });
    else if (kind && STRUCTURES[kind].category === "decor") wreck(id);
    else setDoomed(id);
  };

  const callbacks: DomainCallbacks = {
    onSelectBuilding: (id) => {
      setBuilding(id);
      if (id) setFarming(!!state.gardens[id] || state.cisterns[id] !== undefined);
    },
    onSelectMon,
    onMoveBuilding: (id, x, y) => apply(moveBuilding(state, id, x, y)),
    onPlaceBuilding: (kind: BuildingKind, x, y) => {
      if (kind === "center" || kind === "daycare") return;
      const result = buildNew(state, kind, x, y);
      const decor = isStructure(kind) && STRUCTURES[kind].category === "decor";
      if (!apply(result, decor ? undefined : `${KIND_NAMES[kind]} : construit !`)) return;
      if (result.ok && (kind === "garden" || kind === "cistern")) {
        closePalette();
        setFarming(true);
        setBuilding(result.id);
        return;
      }
      // On pose souvent plusieurs décors à la suite : l'outil reste en main tant qu'on peut payer.
      const again =
        decor &&
        result.ok &&
        !buildProblem(result.state, kind) &&
        canPay(result.state, buildCost(result.state, kind as BuildingId | StructureId));
      if (!again) setTool({ id: "move" });
    },
    onBuyPlot: (index) => {
      const result = buyPlot(state, index);
      apply(
        result,
        result.ok
          ? `Parcelle achetée : le domaine passe au niveau ${domainLevel(result.state)}.`
          : undefined,
      );
    },
    onEditPaths: (tiles, mode) => apply(editPaths(state, tiles, mode)),
    onDemolish: askDemolish,
  };

  const reveal = useCallback(
    (id: string) => {
      closePalette();
      setBuilding(id);
      mapRef.current?.reveal(id);
    },
    [closePalette, mapRef],
  );

  const open = (target: AlertTarget) => {
    if (target.kind === "roster") onOpenRoster();
    else if (target.kind === "building") {
      setFarming(!!state.gardens[target.id] || state.cisterns[target.id] !== undefined);
      reveal(target.id);
    } else if (target.kind === "build") {
      openPalette(target.category === "storage" ? "production" : target.category);
    }
  };

  const detail: ReactNode = useMemo(() => {
    if (!selected)
      return farming ? (
        <FarmingPanel
          apply={apply}
          state={state}
          dex={dex}
          onOpen={reveal}
          onBuild={() => openPalette("farming")}
          onForecast={() => setResource("water")}
        />
      ) : null;
    if (state.gardens[selected] || state.cisterns[selected] !== undefined)
      return (
        <FarmingDetail
          key={selected}
          id={selected}
          state={state}
          dex={dex}
          apply={apply}
          onOpen={reveal}
          onSelectMon={onSelectMon}
          onDemolish={setDoomed}
        />
      );
    if (selected === "center") {
      return <CenterPanel state={state} dex={dex} plan={plan} onSelectMon={onSelectMon} />;
    }
    if (selected === "daycare") return <DaycarePanel state={state} dex={dex} apply={apply} />;
    return productionKind(state, selected) ? (
      <BuildingPanel
        id={selected}
        state={state}
        dex={dex}
        apply={apply}
        onSelectMon={onSelectMon}
        onDemolish={setDoomed}
      />
    ) : (
      <StructurePanel
        id={selected}
        state={state}
        dex={dex}
        plan={plan}
        apply={apply}
        onSelectMon={onSelectMon}
        onDemolish={setDoomed}
      />
    );
  }, [selected, state, dex, plan, apply, onSelectMon, farming, openPalette, reveal]);

  const dismiss = () => {
    setBuilding(null);
    setFarming(false);
  };
  const panelTitle = selected ? placedName(state, selected) : farming ? "Cultures" : "Vie du foyer";
  const back = selected && farming && (
    <Button variant="ghost" size="sm" className="mb-2 self-start" onClick={() => setBuilding(null)}>
      <ChevronLeft aria-hidden="true" data-icon="inline-start" />
      Toutes les cultures
    </Button>
  );
  const overview = (
    <OverviewPanel state={state} dex={dex} plan={plan} rates={rates} apply={apply} onOpen={open} />
  );

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-3",
        full && "fixed inset-0 z-40 overflow-y-auto bg-background p-3",
      )}
    >
      <ResourceStrip state={state} rates={rates} onForecast={setResource} />
      {resource && (
        <StockOutlookDialog
          state={state}
          dex={dex}
          apply={apply}
          initial={resource}
          onClose={() => setResource(null)}
        />
      )}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div ref={mapStage} className="relative h-[min(60svh,34rem)] min-h-0 lg:h-auto">
          <DomainMap
            ref={mapRef}
            state={state}
            dex={dex}
            plan={plan}
            tool={tool}
            covered={category ? paletteHeight : 0}
            irrigation={farming}
            selected={selected}
            callbacks={callbacks}
            full={full}
            onToggleFull={toggleFull}
          >
            {category ? (
              <BuildPalette
                state={state}
                category={category}
                tool={tool}
                onCategory={openPalette}
                onTool={setTool}
                onClose={closePalette}
                onHeight={setPaletteHeight}
              />
            ) : (
              <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center gap-2">
                <Button onClick={() => openPalette("home")}>
                  <Hammer aria-hidden="true" data-icon="inline-start" />
                  Construire
                </Button>
                <Button
                  variant={farming ? "default" : "outline"}
                  aria-pressed={farming}
                  onClick={() => {
                    setBuilding(null);
                    setFarming(!farming || !!selected);
                  }}
                >
                  <Sprout aria-hidden="true" data-icon="inline-start" />
                  Cultures
                </Button>
                <Button
                  variant="outline"
                  aria-label="Prévisions"
                  title="Prévisions"
                  onClick={() => setResource("water")}
                >
                  <ChartNoAxesCombined aria-hidden="true" data-icon="inline-start" />
                  <span className="max-sm:sr-only">Prévisions</span>
                </Button>
              </div>
            )}
          </DomainMap>
        </div>
        <aside
          key={panelTitle}
          aria-label={panelTitle}
          className="relative min-h-0 overflow-y-auto rounded-3xl bg-card p-5"
        >
          {wide && detail ? (
            <>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Revenir à la vie du foyer"
                className="absolute top-3 right-3"
                onClick={dismiss}
              >
                <X aria-hidden="true" />
              </Button>
              {back}
              {detail}
            </>
          ) : (
            overview
          )}
        </aside>
      </div>

      <Dialog
        open={!wide && !!detail && !monOpen && !resource && !doomed}
        onOpenChange={(isOpen) => {
          if (!isOpen) dismiss();
        }}
      >
        <DialogContent className="overflow-y-auto">
          <DialogTitle className="sr-only">{panelTitle}</DialogTitle>
          {back}
          {detail}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!doomed}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDoomed(null);
        }}
      >
        <DialogContent>
          {doomed && placedById(state, doomed) && (
            <>
              <DialogHeader>
                <DialogTitle>Démolir : {placedName(state, doomed)} ?</DialogTitle>
                <DialogDescription>
                  Ses niveaux seront perdus. Ses habitants et ses travailleurs restent au foyer.
                  {state.gardens[doomed]?.crop && " La culture en cours sera perdue."}
                  {state.cisterns[doomed] ? " L’eau de cette citerne sera perdue." : ""}
                  {state.mons.some((mon) => mon.home === doomed) &&
                    " Les lits réservés ici repasseront en attribution automatique."}
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                Tu récupères
                <CostList cost={demolishRefund(state, placedById(state, doomed)!.kind)} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDoomed(null)}>
                  Garder
                </Button>
                <Button variant="destructive" onClick={() => wreck(doomed)}>
                  Démolir
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
