import {
  RESOURCES,
  catchUp,
  fillBoard,
  newGame,
  type ActionResult,
  type Dex,
  type GameState,
  type Gains,
  type ResourceId,
} from "@pokedata/game";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { client } from "@/utils/orpc";

const TICK_MS = 1000;
const SAVE_EVERY_MS = 10_000;

function describeGains(gains: Gains) {
  return Object.entries(gains)
    .filter(([, value]) => (value ?? 0) >= 1)
    .map(
      ([id, value]) => `+${Math.floor(value!)} ${RESOURCES[id as ResourceId].name.toLowerCase()}`,
    )
    .join(", ");
}

/**
 * Boucle de jeu côté client : le temps avance chaque seconde, les actions passent par
 * `apply`, et l'état est sauvegardé toutes les 10 secondes s'il a changé. La référence
 * porte l'état canonique ; l'état React n'en est que l'instantané à afficher.
 */
export function useFoyerGame(dex: Dex, saved: GameState | null) {
  const [initial] = useState(() => {
    const now = Date.now();
    const base = saved ?? newGame(now, Math.floor(Math.random() * 2 ** 32));
    const result = catchUp(base, dex, now);
    // Le tableau des missions se remplit dès l'arrivée (et après une migration).
    const state = fillBoard(result.state, dex);
    return {
      state,
      gained: saved ? result.gained : {},
      isNew: !saved || state !== result.state,
    };
  });
  const stateRef = useRef(initial.state);
  const dirtyRef = useRef(initial.isNew);
  const [state, setState] = useState(initial.state);

  const commit = useCallback((next: GameState, dirty = true) => {
    stateRef.current = next;
    if (dirty) dirtyRef.current = true;
    setState(next);
  }, []);

  /** Applique le résultat d'une action ; un refus s'affiche sans rien changer. */
  const apply = useCallback(
    (result: ActionResult, success?: string) => {
      if (!result.ok) {
        toast.error(result.error);
        return false;
      }
      commit(result.state);
      if (success) toast.success(success);
      return true;
    },
    [commit],
  );

  useEffect(() => {
    const away = describeGains(initial.gained);
    if (away) toast(`Pendant ton absence : ${away}.`);
  }, [initial]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      commit(catchUp(stateRef.current, dex, now).state, false);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [dex, commit]);

  const save = useCallback(async () => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    try {
      await client.foyer.save({ state: stateRef.current });
    } catch {
      dirtyRef.current = true;
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(save, SAVE_EVERY_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") void save();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      void save();
    };
  }, [save]);

  return { state, apply, save };
}
