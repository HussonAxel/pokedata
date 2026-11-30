import {
  BUILDINGS,
  efficiency,
  productionRate,
  RESOURCES,
  slotsForLevel,
  upgrade,
  upgradeCost,
  assign,
  canPay,
  isAway,
  type BuildingId,
  type Dex,
  type GameState,
  type ActionResult,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";

import { TypeBadge } from "@/features/pokedex/type-badge";

import { CostList, EfficiencyPill, MonSprite } from "./foyer-ui";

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
  id: BuildingId;
  state: GameState;
  dex: Dex;
  apply: (result: ActionResult, success?: string) => boolean;
  onSelectMon: (uid: number) => void;
}) {
  const building = BUILDINGS[id];
  const level = state.buildings[id];
  const workers = state.mons.filter((mon) => mon.job === id);
  const slots = slotsForLevel(level);
  const cost = upgradeCost(level);
  const candidates = state.mons
    .filter((mon) => !mon.job && !isAway(state, mon.uid))
    .map((mon) => ({ mon, species: dex.get(mon.speciesId)! }))
    .filter(({ species }) => species)
    .sort(
      (a, b) =>
        efficiency(b.species, building, b.mon.level) - efficiency(a.species, building, a.mon.level),
    )
    .slice(0, 8);

  return (
    <section className="flex flex-col gap-4" aria-labelledby="building-title">
      <header className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="building-title" className="font-heading text-2xl font-medium">
            {building.name}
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
      </header>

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
              <MonSprite speciesId={species.id} className="size-10" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{species.name}</span>
              <span className="font-mono text-xs text-muted-foreground">niv. {mon.level}</span>
              <EfficiencyPill value={efficiency(species, building, mon.level)} />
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
                apply(assign(state, mon.uid, id), `${species.name} travaille à : ${building.name}.`)
              }
              className="flex items-center gap-2 rounded-lg border border-dashed px-2 py-1 text-left hover:border-primary"
            >
              <MonSprite speciesId={species.id} className="size-10" />
              <span className="min-w-0 flex-1 truncate text-sm">{species.name}</span>
              <span className="font-mono text-xs text-muted-foreground">niv. {mon.level}</span>
              <EfficiencyPill value={efficiency(species, building, mon.level)} />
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
              `${building.name} passe au niveau ${level + 1} : un poste de plus.`,
            )
          }
        >
          Agrandir
        </Button>
      </footer>
    </section>
  );
}
