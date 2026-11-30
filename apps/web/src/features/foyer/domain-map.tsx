import type { BuildingId, GameState } from "@pokedata/game";
import { useEffect, useRef } from "react";

import type { DomainScene } from "./domain-scene";

/**
 * Canvas Phaser de la carte. Phaser touche à `window` dès son import : il est chargé
 * dans l'effet, donc jamais pendant le rendu serveur.
 */
export function DomainMap({
  state,
  selected,
  onSelectBuilding,
  onSelectMon,
}: {
  state: GameState;
  selected: BuildingId | null;
  onSelectBuilding: (id: BuildingId) => void;
  onSelectMon: (uid: number) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<DomainScene | null>(null);
  const callbacks = useRef({ onSelectBuilding, onSelectMon });
  callbacks.current = { onSelectBuilding, onSelectMon };
  const stateRef = useRef(state);
  stateRef.current = state;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  useEffect(() => {
    let destroyed = false;
    let game: import("phaser").Game | null = null;
    void (async () => {
      const [{ default: Phaser }, { DomainScene, MAP_COLS, MAP_ROWS }] = await Promise.all([
        import("phaser"),
        import("./domain-scene"),
      ]);
      if (destroyed || !hostRef.current) return;
      const scene = new DomainScene({
        onSelectBuilding: (id) => callbacks.current.onSelectBuilding(id),
        onSelectMon: (uid) => callbacks.current.onSelectMon(uid),
      });
      sceneRef.current = scene;
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: hostRef.current,
        backgroundColor: "#6fae5c",
        pixelArt: true,
        roundPixels: true,
        scale: {
          mode: Phaser.Scale.RESIZE,
          width: MAP_COLS * 16,
          height: MAP_ROWS * 16,
        },
        scene,
        banner: false,
      });
      scene.sync(stateRef.current);
      scene.highlight(selectedRef.current);
    })();
    return () => {
      destroyed = true;
      sceneRef.current = null;
      game?.destroy(true);
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.sync(state);
  }, [state]);

  useEffect(() => {
    sceneRef.current?.highlight(selected);
  }, [selected]);

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label="Carte du domaine : chaque bâtiment et les Pokémon qui y travaillent"
      className="aspect-32/23 w-full overflow-hidden rounded-xl border bg-muted"
    />
  );
}
