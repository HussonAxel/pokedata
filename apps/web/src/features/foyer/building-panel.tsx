import {
  BUILDINGS,
  workerEfficiency,
  isDay,
  productionRate,
  RESOURCES,
  slotsForLevel,
  upgrade,
  upgradeCost,
  assign,
  canPay,
  isAway,
  guardianAura,
  SYNERGY_RANGE,
  isSynergyActive,
  levelOf,
  placedName,
  productionKind,
  synergiesFor,
  type Dex,
  type GameState,
  type ActionResult,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";

import { TypeBadge } from "@/features/pokedex/type-badge";

import { CostList, EfficiencyPill, MonSprite, StaminaBar } from "./foyer-ui";

const STAT_LABELS = {
  hp: "PV",
  attack: "Attaque",
  defense: "Défense",
  spAttack: "Atq. Spé",
  spDefense: "Déf. Spé",
  speed: "Vitesse",
} as const;

export { STAT_LABELS };

const perMinute = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Détail d'un bâtiment : travailleurs, postes libres, candidats triés par efficacité. */
export function BuildingPanel({
  id,
  state,
  dex,
  apply,
  onSelectMon,
}: {
  /** Bâtiment placé (identifiant d'instance). */
  id: string;
  state: GameState;
  dex: Dex;
  apply: (result: ActionResult, success?: string) => boolean;
  onSelectMon: (uid: number) => void;
}) {
  const kind = productionKind(state, id) ?? "orchard";
  const building = BUILDINGS[kind];
  const level = levelOf(state, id);
  const day = isDay(state.lastTick) ? 1 : 0;
  const workers = state.mons.filter((mon) => mon.job === id);
  const slots = slotsForLevel(level);
  const cost = upgradeCost(level);
  const candidates = state.mons
    .filter((mon) => !mon.job && !isAway(state, mon.uid))
    .map((mon) => ({ mon, species: dex.get(mon.speciesId)! }))
    .filter(({ species }) => species)
    .sort(
      (a, b) =>
        workerEfficiency(b.species, building, b.mon, day) -
        workerEfficiency(a.species, building, a.mon, day),
    )
    .slice(0, 8);

  const synergies = synergiesFor(kind).map((synergy) => ({
    synergy,
    active: isSynergyActive(state, dex, synergy, id),
  }));

  return (
    <section className="flex flex-col gap-4" aria-labelledby="building-title">
      <header className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3 pr-8">
          <h2 id="building-title" className="font-heading text-2xl font-medium">
            {placedName(state, id)}
          </h2>
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            niv. {level} · {workers.length}/{slots}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {building.types.map((type) => (
            <TypeBadge key={type} identifier={type} />
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Produit {perMinute.format(productionRate(state, dex, id) * 60)}{" "}
          {RESOURCES[building.produces].name.toLowerCase()}/min. Stats utilisées :{" "}
          {STAT_LABELS[building.stats[0]]} (60 %) et {STAT_LABELS[building.stats[1]]} (40 %).
          {building.consumes && " Consomme 2 minerai par lingot."}
        </p>
        {guardianAura(state, dex, id) > 0 && (
          <p className="rounded-lg bg-success/10 px-2 py-1 text-sm text-success">
            Aura de gardien : +{Math.round(guardianAura(state, dex, id) * 100)} % de production.
          </p>
        )}
      </header>

      {synergies.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="label-mono text-muted-foreground">
            Synergies · à {SYNERGY_RANGE} tuiles au plus
          </h3>
          <ul className="flex flex-col gap-1">
            {synergies.map(({ synergy, active }) => (
              <li
                key={synergy.id}
                className={cn(
                  "flex flex-col rounded-lg px-2 py-1.5 text-sm",
                  active ? "bg-success/10" : "border border-dashed text-muted-foreground",
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{synergy.name}</span>
                  <span className={cn("font-mono text-xs", active && "text-success")}>
                    +{Math.round(synergy.bonus * 100)} %{active ? "" : " · inactive"}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">{synergy.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <h3 className="label-mono text-muted-foreground">Au travail</h3>
        {workers.length === 0 && (
          <p className="text-sm text-muted-foreground">Personne ne travaille ici.</p>
        )}
        {workers.map((mon) => {
          const species = dex.get(mon.speciesId);
          if (!species) return null;
          return (
            <button
              key={mon.uid}
              type="button"
              onClick={() => onSelectMon(mon.uid)}
              className="flex items-center gap-2 rounded-lg bg-muted px-2 py-1 text-left hover:bg-accent"
            >
              <MonSprite
                speciesId={species.id}
                shiny={mon.shiny}
                className={cn("size-10", mon.resting && "opacity-50")}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-baseline gap-2">
                  <span className="truncate text-sm font-medium">{species.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {mon.resting ? "en pause" : `niv. ${mon.level}`}
                  </span>
                </span>
                <StaminaBar mon={mon} />
              </span>
              <EfficiencyPill value={workerEfficiency(species, building, mon, day)} />
            </button>
          );
        })}
      </div>

      {workers.length < slots && (
        <div className="flex flex-col gap-1.5">
          <h3 className="label-mono text-muted-foreground">
            Affecter ({slots - workers.length} poste{slots - workers.length > 1 ? "s" : ""} libre
            {slots - workers.length > 1 ? "s" : ""})
          </h3>
          {candidates.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Aucun Pokémon libre. Pars en expédition pour en capturer d'autres.
            </p>
          )}
          {candidates.map(({ mon, species }) => (
            <button
              key={mon.uid}
              type="button"
              onClick={() =>
                apply(
                  assign(state, mon.uid, id),
                  `${species.name} travaille à : ${placedName(state, id)}.`,
                )
              }
              className="flex items-center gap-2 rounded-lg border border-dashed px-2 py-1 text-left hover:border-primary"
            >
              <MonSprite speciesId={species.id} shiny={mon.shiny} className="size-10" />
              <span className="min-w-0 flex-1 truncate text-sm">{species.name}</span>
              <span className="font-mono text-xs text-muted-foreground">niv. {mon.level}</span>
              <EfficiencyPill value={workerEfficiency(species, building, mon, day)} />
            </button>
          ))}
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <CostList cost={cost} state={state} />
        <Button
          size="sm"
          variant="outline"
          disabled={!canPay(state, cost)}
          onClick={() =>
            apply(
              upgrade(state, id),
              `${placedName(state, id)} passe au niveau ${level + 1} : un poste de plus.`,
            )
          }
        >
          Agrandir
        </Button>
      </footer>
    </section>
  );
}
