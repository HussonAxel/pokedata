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
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { client } from "@/utils/orpc";

import { foyerSaveOptions } from "./queries";

/** Applique le résultat d'une action et annonce sa réussite ; renvoie `false` si elle est refusée. */
export type Apply = (result: ActionResult, success?: string) => boolean;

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
  const queryClient = useQueryClient();
  const [initial] = useState(() => {
    const now = Date.now();
    const base = saved ?? newGame(now, Math.floor(Math.random() * 2 ** 32));
    const result = catchUp(base, dex, now);
    // Le tableau des missions se remplit dès l'arrivée (et après une migration).
    const state = fillBoard(result.state, dex);
    return {
      state,
      gained: saved ? result.gained : {},
      isNew: !saved || state !== result.state || result.seconds >= 60,
    };
  });
  const stateRef = useRef(initial.state);
  const dirtyRef = useRef(initial.isNew);
  const lastSave = useRef(initial.state.lastTick);
  const [state, setState] = useState(initial.state);

  const commit = useCallback((next: GameState, dirty = true) => {
    stateRef.current = next;
    if (dirty) dirtyRef.current = true;
    setState(next);
  }, []);

  /** Applique le résultat d'une action ; un refus s'affiche sans rien changer. */
  const apply = useCallback<Apply>(
    (result, success) => {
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
      // Même sans clic, les récoltes et la fatigue des jardiniers continuent.
      const checkpoint =
        document.visibilityState === "visible" && now - lastSave.current >= 5 * 60_000;
      commit(catchUp(stateRef.current, dex, now).state, checkpoint);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [dex, commit]);

  const save = useCallback(async () => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    lastSave.current = stateRef.current.lastTick;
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
      // Le chargeur garde cette requête en cache. Un retour immédiat doit retrouver les
      // derniers ordres même si l'écriture serveur est encore en cours.
      queryClient.setQueryData(foyerSaveOptions().queryKey, {
        state: stateRef.current,
        updatedAt: new Date(stateRef.current.lastTick),
      });
      void save();
    };
  }, [queryClient, save]);

  return { state, apply, save };
}
