import {
  BUILDING_IDS,
  BUILDINGS,
  FOOTPRINTS,
  buildCost,
  buildNew,
  buyPlot,
  canPay,
  copiesOf,
  domainLevel,
  maxCopies,
  moveBuilding,
  type ActionResult,
  type BuildingId,
  type BuildingKind,
  type GameState,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";
import { Hammer, LocateFixed, Maximize, Minimize, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { CostList } from "./foyer-ui";
import type { DomainMode, DomainScene } from "./domain-scene";

type Apply = (result: ActionResult, success?: string) => boolean;

/**
 * Le domaine : canvas Phaser plus sa barre d'outils. Phaser touche à `window` dès son
 * import : il est chargé dans l'effet, donc jamais pendant le rendu serveur.
 *
 * Le plein écran passe toute la page en plein écran et étale la carte par-dessus : les
 * fenêtres (bâtiment, fiche Pokémon) restent ainsi visibles au-dessus d'elle.
 */
export function DomainMap({
  state,
  apply,
  selected,
  onSelectBuilding,
  onSelectMon,
}: {
  state: GameState;
  apply: Apply;
  selected: string | null;
  onSelectBuilding: (id: string) => void;
  onSelectMon: (uid: number) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<DomainScene | null>(null);
  const gameRef = useRef<import("phaser").Game | null>(null);
  const [mode, setMode] = useState<DomainMode>("explore");
  const [placing, setPlacing] = useState<BuildingId | null>(null);
  const [full, setFull] = useState(false);

  // Les callbacks lisent toujours la partie à jour, sans recréer la scène.
  const latest = useRef({ state, apply, onSelectBuilding, onSelectMon });
  latest.current = { state, apply, onSelectBuilding, onSelectMon };
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  useEffect(() => {
    let destroyed = false;
    void (async () => {
      const [Phaser, { DomainScene }] = await Promise.all([
        import("phaser"),
        import("./domain-scene"),
      ]);
      if (destroyed || !hostRef.current) return;
      const scene = new DomainScene({
        onSelectBuilding: (id) => latest.current.onSelectBuilding(id),
        onSelectMon: (uid) => latest.current.onSelectMon(uid),
        onMoveBuilding: (id, x, y) =>
          latest.current.apply(moveBuilding(latest.current.state, id, x, y)),
        onPlaceBuilding: (kind: BuildingKind, x, y) => {
          if (kind === "center" || kind === "daycare") return;
          const built = buildNew(latest.current.state, kind, x, y);
          if (latest.current.apply(built, `${BUILDINGS[kind].name} construit !`)) {
            setPlacing(null);
          }
        },
        onBuyPlot: (index) => {
          const result = buyPlot(latest.current.state, index);
          if (result.ok) {
            latest.current.apply(
              result,
              `Parcelle achetée : le domaine passe au niveau ${domainLevel(result.state)}.`,
            );
          } else latest.current.apply(result);
        },
      });
      sceneRef.current = scene;
      gameRef.current = new Phaser.Game({
        type: Phaser.AUTO,
        parent: hostRef.current,
        backgroundColor: "#6fae5c",
        pixelArt: true,
        roundPixels: true,
        scale: { mode: Phaser.Scale.RESIZE, width: 800, height: 600 },
        scene,
        banner: false,
      });
      scene.sync(latest.current.state);
      scene.highlight(selectedRef.current);
    })();
    return () => {
      destroyed = true;
      sceneRef.current = null;
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.sync(state);
  }, [state]);

  useEffect(() => {
    sceneRef.current?.highlight(selected);
  }, [selected]);

  useEffect(() => {
    sceneRef.current?.setMode(mode);
    if (mode === "explore") setPlacing(null);
  }, [mode]);

  useEffect(() => {
    sceneRef.current?.startPlacing(placing);
  }, [placing]);

  // Le canvas change de taille : Phaser doit le savoir.
  useEffect(() => {
    const id = window.setTimeout(() => gameRef.current?.scale.refresh(), 50);
    return () => window.clearTimeout(id);
  }, [full, mode]);

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (full) {
      setFull(false);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    } else {
      setFull(true);
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    }
  }, [full]);

  const level = domainLevel(state);
  const copies = maxCopies(state);

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden border bg-muted",
        full
          ? "fixed inset-0 z-40 rounded-none"
          : "relative h-[min(75svh,52rem)] w-full rounded-xl",
      )}
    >
      <div className="flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
        <Button
          size="sm"
          variant={mode === "build" ? "default" : "outline"}
          onClick={() => setMode(mode === "build" ? "explore" : "build")}
        >
          <Hammer aria-hidden="true" />
          {mode === "build" ? "Terminer" : "Construire"}
        </Button>
        <span className="text-xs text-muted-foreground">
          Domaine niv. {level} · {state.domain.plots.length} parcelles
        </span>
        <span className="ml-auto flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Zoom arrière"
            onClick={() => sceneRef.current?.zoomBy(0.8)}
          >
            <ZoomOut aria-hidden="true" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Zoom avant"
            onClick={() => sceneRef.current?.zoomBy(1.25)}
          >
            <ZoomIn aria-hidden="true" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Recentrer sur le domaine"
            onClick={() => sceneRef.current?.recenter()}
          >
            <LocateFixed aria-hidden="true" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={full ? "Quitter le plein écran" : "Plein écran"}
            onClick={toggleFullscreen}
          >
            {full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          </Button>
        </span>
      </div>

      <div
        ref={hostRef}
        role="img"
        aria-label="Carte du domaine : glisse pour te déplacer, molette ou pincement pour zoomer"
        className="min-h-0 flex-1 touch-none"
      />

      {mode === "build" && (
        <div className="flex flex-col gap-2 border-t bg-card px-3 py-2">
          <p className="text-xs text-muted-foreground">
            {placing
              ? `Clique sur la carte pour poser : ${BUILDINGS[placing].name} (contour vert : l'emplacement est libre).`
              : `Glisse un bâtiment pour le déplacer, clique une parcelle voilée pour l'acheter. Niveau ${level} : jusqu'à ${copies} exemplaire${copies > 1 ? "s" : ""} de chaque bâtiment, un de plus tous les deux niveaux.`}
          </p>
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {BUILDING_IDS.map((kind) => {
              const owned = copiesOf(state, kind);
              const cost = buildCost(state, kind);
              const allowed = owned < copies;
              const { w, h } = FOOTPRINTS[kind];
              return (
                <li key={kind} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={placing === kind}
                    disabled={!allowed || !canPay(state, cost)}
                    onClick={() => setPlacing(placing === kind ? null : kind)}
                    className="flex w-44 flex-col gap-1 rounded-lg border bg-background px-2 py-1.5 text-left text-sm outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-medium">{BUILDINGS[kind].name}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {owned}/{copies}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {w}×{h} tuiles
                    </span>
                    {allowed ? (
                      <CostList cost={cost} state={state} />
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Plus de place à ce niveau
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
