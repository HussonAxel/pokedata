import type { ColonyPlan, Dex, GameState } from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { LocateFixed, Maximize, Minimize, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from "react";

import type { DomainCallbacks, DomainScene, Tool } from "./scene/domain-scene";

/** Ce que l'interface peut demander à la carte. */
export interface DomainMapHandle {
  reveal: (id: string) => void;
  cheer: (uid: number) => void;
}

/**
 * La carte du domaine : un canvas Phaser et ses commandes de vue. Phaser touche à `window`
 * dès son import : il est chargé dans l'effet, donc jamais pendant le rendu serveur.
 * Les panneaux posés sur la carte passent par `children`.
 */
export function DomainMap({
  ref,
  state,
  dex,
  plan,
  tool,
  covered,
  irrigation,
  selected,
  callbacks,
  full,
  onToggleFull,
  children,
}: {
  ref?: Ref<DomainMapHandle>;
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
  tool: Tool;
  /** Hauteur de carte cachée par un panneau posé en bas, en pixels. */
  covered: number;
  irrigation: boolean;
  selected: string | null;
  callbacks: DomainCallbacks;
  full: boolean;
  onToggleFull: () => void;
  children?: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<DomainScene | null>(null);
  // La scène lit toujours la partie et les callbacks à jour, sans être recréée.
  const latest = useRef({ state, dex, plan, tool, selected, callbacks, irrigation, covered });
  latest.current = { state, dex, plan, tool, selected, callbacks, irrigation, covered };

  useImperativeHandle(ref, () => ({
    reveal: (id) => sceneRef.current?.reveal(id),
    cheer: (uid) => sceneRef.current?.cheer(uid),
  }));

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let destroyed = false;
    let game: import("phaser").Game | undefined;
    let observer: ResizeObserver | undefined;
    void (async () => {
      const [Phaser, { DomainScene }, { WeatherScene }] = await Promise.all([
        import("phaser"),
        import("./scene/domain-scene"),
        import("./scene/weather-scene"),
      ]);
      if (destroyed) return;
      // Le canvas a la définition réelle de l'écran : net aussi sur un écran dense.
      const density = Math.min(2, window.devicePixelRatio || 1);
      const scene = new DomainScene(
        {
          onSelectBuilding: (id) => latest.current.callbacks.onSelectBuilding(id),
          onSelectMon: (uid) => latest.current.callbacks.onSelectMon(uid),
          onMoveBuilding: (id, x, y) => latest.current.callbacks.onMoveBuilding(id, x, y),
          onPlaceBuilding: (kind, x, y) => latest.current.callbacks.onPlaceBuilding(kind, x, y),
          onBuyPlot: (index) => latest.current.callbacks.onBuyPlot(index),
          onEditPaths: (tiles, mode) => latest.current.callbacks.onEditPaths(tiles, mode),
          onDemolish: (id) => latest.current.callbacks.onDemolish(id),
        },
        density,
      );
      sceneRef.current = scene;
      const size = () => ({
        width: Math.max(1, Math.round(host.clientWidth * density)),
        height: Math.max(1, Math.round(host.clientHeight * density)),
      });
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: host,
        backgroundColor: "#5c9e54",
        scale: { mode: Phaser.Scale.NONE, zoom: 1 / density, ...size() },
        audio: { noAudio: true },
        scene: [scene, new WeatherScene(density)],
        banner: false,
      });
      observer = new ResizeObserver(() => {
        const { width, height } = size();
        game?.scale.resize(width, height);
      });
      observer.observe(host);
      const { state, dex, plan, tool, selected } = latest.current;
      scene.cover(latest.current.covered);
      scene.showIrrigation(latest.current.irrigation);
      scene.setTool(tool);
      scene.highlight(selected);
      scene.sync({ state, dex, plan });
    })();
    return () => {
      destroyed = true;
      sceneRef.current = null;
      observer?.disconnect();
      game?.destroy(true);
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.sync({ state, dex, plan });
  }, [state, dex, plan]);
  useEffect(() => {
    sceneRef.current?.highlight(selected);
  }, [selected]);
  useEffect(() => {
    sceneRef.current?.setTool(tool);
  }, [tool]);
  useEffect(() => {
    sceneRef.current?.showIrrigation(irrigation);
  }, [irrigation]);
  useEffect(() => {
    sceneRef.current?.cover(covered);
  }, [covered]);

  return (
    <div className="relative size-full overflow-hidden rounded-3xl bg-muted">
      <div
        ref={hostRef}
        role="img"
        aria-label="Carte du domaine : glisse pour te déplacer, molette ou pincement pour zoomer"
        className="absolute inset-0 touch-none"
      />
      <div className="absolute top-3 right-3 flex flex-col gap-1.5">
        <Button
          size="icon-sm"
          variant="outline"
          aria-label="Zoom avant"
          onClick={() => sceneRef.current?.zoomBy(1.25)}
        >
          <ZoomIn aria-hidden="true" />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label="Zoom arrière"
          onClick={() => sceneRef.current?.zoomBy(0.8)}
        >
          <ZoomOut aria-hidden="true" />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label="Recentrer sur le domaine"
          onClick={() => sceneRef.current?.recenter()}
        >
          <LocateFixed aria-hidden="true" />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={full ? "Quitter le plein écran" : "Plein écran"}
          onClick={onToggleFull}
        >
          {full ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
        </Button>
      </div>
      {children}
    </div>
  );
}
