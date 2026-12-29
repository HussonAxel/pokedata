import {
  STRUCTURES,
  colonyPlan,
  comfortOf,
  homeBeds,
  isStructure,
  levelOf,
  placedName,
  reserveBed,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Mon,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { BedDouble } from "lucide-react";
import { useId, useState } from "react";

import { BuildingPicture, Gauge, PanelSection } from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

/** Une seule répartition d'essai, y compris les voisins dont le lit était automatique. */
export function HousingPanel({
  state,
  mon,
  plan,
  dex,
  apply,
}: {
  state: GameState;
  mon: Mon;
  plan: ColonyPlan;
  dex: Dex;
  apply: Apply;
}) {
  const group = useId();
  const [choice, setChoice] = useState(mon.home);
  const species = dex.get(mon.speciesId)!;
  const homes = state.domain.placed.filter(
    ({ kind }) => isStructure(kind) && STRUCTURES[kind].category === "home",
  );
  const reservations = new Map<string, number>();
  for (const { home } of state.mons) {
    if (home) reservations.set(home, (reservations.get(home) ?? 0) + 1);
  }
  const current = plan.lodging.get(mon.uid)?.id;
  const result = reserveBed(state, mon.uid, choice);
  const changing = result.ok && choice !== mon.home;
  const preview = changing ? colonyPlan(result.state, dex) : plan;
  const destination = preview.lodging.get(mon.uid)?.id;
  const leisure = preview.leisure.get(mon.uid);
  const before = Math.round(comfortOf(state, dex, mon, plan).total);
  const after = Math.round(comfortOf(state, dex, mon, preview).total);
  const moved = plan.residents.filter(
    ({ uid }) => uid !== mon.uid && plan.lodging.get(uid)?.id !== preview.lodging.get(uid)?.id,
  );

  return (
    <div className="flex flex-col gap-2 sm:gap-4">
      <p className="text-sm">
        {current ? (
          <>
            Logement actuel · <strong>{placedName(state, current)}</strong>
          </>
        ) : (
          "Dort dehors."
        )}{" "}
        {homes.length ? (
          <span className="block text-xs text-muted-foreground">
            Le lit reste réservé en expédition.
          </span>
        ) : (
          "Construis un abri pour lui réserver un lit."
        )}
      </p>
      <fieldset className="flex min-w-0 flex-col sm:gap-1">
        <legend className="sr-only">Choisir un logement</legend>
        <label className="flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-sm hover:bg-accent has-checked:bg-accent">
          <input
            type="radio"
            name={group}
            className="size-4 accent-primary"
            checked={choice === null}
            onChange={() => setChoice(null)}
          />
          <BedDouble className="mx-2 size-6 text-muted-foreground" />
          <span className="font-medium">Attribution automatique</span>
        </label>
        {homes.map(({ id, kind }) => {
          if (!isStructure(kind)) return null;
          const reserved = reservations.get(id) ?? 0;
          const level = levelOf(state, id);
          const total = homeBeds(level);
          const full = reserved >= total && id !== mon.home;
          const likes = species.types.some((type) => STRUCTURES[kind].types?.includes(type));
          return (
            <label
              key={id}
              className="flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-1 hover:bg-accent has-checked:bg-accent has-disabled:cursor-default has-disabled:opacity-60 sm:py-1.5"
            >
              <input
                type="radio"
                name={group}
                className="size-4 shrink-0 accent-primary"
                checked={choice === id}
                disabled={full}
                onChange={() => setChoice(id)}
              />
              <BuildingPicture kind={kind} level={level} className="size-9 sm:size-10" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium">{placedName(state, id)}</span>
                <span className="text-xs text-muted-foreground">
                  {likes ? "À son goût" : "Lit standard"} ·{" "}
                  {full ? "Complet" : `${reserved}/${total} réservés`}
                </span>
              </span>
              {mon.home === id && <span className="text-xs font-medium text-success">Son lit</span>}
            </label>
          );
        })}
      </fieldset>
      <PanelSection
        title={changing ? "Confort prévu" : "Dans son logement"}
        aside={changing && `Actuellement ${before}/100`}
      >
        <div aria-live="polite" className="flex flex-col gap-2">
          <Gauge label="Confort" value={after} max={100} />
          <p className="text-sm text-muted-foreground">
            {destination ? placedName(state, destination) : "Dehors"} ·{" "}
            {leisure?.kind ? STRUCTURES[leisure.kind].name : "Sans loisir"} · Cadre +
            {preview.setting.get(mon.uid) ?? 0}
          </p>
          {moved.length > 0 && (
            <p className="text-sm">
              {moved.map(({ speciesId }) => dex.get(speciesId)?.name).join(", ")}{" "}
              {moved.length === 1 ? "changera aussi de lit." : "changeront aussi de lit."}
            </p>
          )}
        </div>
        {changing && (
          <Button
            onClick={() =>
              apply(
                result,
                choice ? `Lit réservé pour ${species.name}.` : "Attribution automatique rétablie.",
              )
            }
          >
            {choice ? "Réserver ce lit" : "Libérer son lit"}
          </Button>
        )}
      </PanelSection>
    </div>
  );
}
