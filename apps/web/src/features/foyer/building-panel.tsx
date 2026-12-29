import {
  BUILDINGS,
  FOYER_ABILITIES,
  RESOURCES,
  SYNERGY_RANGE,
  assign,
  buildingStatus,
  canPay,
  demolishProblem,
  driveOf,
  isAway,
  isDay,
  isSynergyActive,
  levelOf,
  missingInput,
  orderOf,
  placedName,
  productionBonuses,
  productionKind,
  productionRate,
  setOrder,
  slotsForLevel,
  synergiesFor,
  unassign,
  upgrade,
  upgradeCostOf,
  workerEfficiency,
  abilityOf,
  type BuildingId,
  type BuildingStatus,
  type Dex,
  type GameState,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { Switch } from "@pokedata/ui/components/switch";
import { ToggleGroup, ToggleGroupItem } from "@pokedata/ui/components/toggle-group";
import { cn } from "@pokedata/ui/lib/utils";
import { ArrowUp, Trash2, X } from "lucide-react";
import type { ReactNode } from "react";

import { TypeBadge } from "@/features/pokedex/type-badge";

import {
  BonusBadge,
  BuildingPicture,
  CostList,
  EfficiencyPill,
  MonSprite,
  PanelSection,
  StaminaBar,
  formatBonus,
} from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

export const STAT_LABELS = {
  hp: "PV",
  attack: "Attaque",
  defense: "Défense",
  spAttack: "Atq. Spé",
  spDefense: "Déf. Spé",
  speed: "Vitesse",
} as const;

const perMinute = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** En-tête commun à tous les panneaux de construction : image, nom, niveau, phrase. */
export function BuildingHeader({
  id,
  state,
  aside,
  children,
}: {
  id: string;
  state: GameState;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const kind = state.domain.placed.find((entry) => entry.id === id)?.kind ?? "center";
  const level = levelOf(state, id);
  return (
    <header className="flex items-start gap-3 pr-10">
      <BuildingPicture kind={kind} level={level} className="size-16" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="text-2xl leading-tight display">{placedName(state, id)}</h2>
        <p className="text-xs text-muted-foreground tabular-nums">{aside}</p>
        {children}
      </div>
    </header>
  );
}

/** Agrandir et démolir, au bas de chaque panneau. */
export function BuildingActions({
  id,
  state,
  apply,
  problem,
  gain,
  onDemolish,
}: {
  id: string;
  state: GameState;
  apply: Apply;
  /** Raison pour laquelle on ne peut pas l'agrandir. */
  problem?: string | null;
  /** Ce qu'apporte le niveau suivant. */
  gain: string;
  onDemolish: (id: string) => void;
}) {
  const cost = upgradeCostOf(state, id);
  const level = levelOf(state, id);
  return (
    <footer className="flex flex-col gap-3 border-t pt-4">
      {problem ? (
        <p className="text-sm text-muted-foreground">{problem}</p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-sm">
              Niveau {level + 1} : {gain}
            </span>
            <CostList cost={cost} state={state} />
          </div>
          <Button
            size="sm"
            disabled={!canPay(state, cost)}
            onClick={() =>
              apply(
                upgrade(state, id),
                `${placedName(state, id)} passe au niveau ${level + 1} : ${gain}.`,
              )
            }
          >
            <ArrowUp aria-hidden="true" data-icon="inline-start" />
            Agrandir
          </Button>
        </div>
      )}
      {!demolishProblem(state, id) && (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => onDemolish(id)}>
          <Trash2 aria-hidden="true" data-icon="inline-start" />
          Démolir
        </Button>
      )}
    </footer>
  );
}

const STATUS_NOTES: Record<BuildingStatus, string> = {
  working: "En marche",
  paused: "À l'arrêt",
  empty: "Personne n'y travaille",
  full: "Réserve pleine : la production attend",
  starved: "Manque de matière première",
  resting: "Toute l'équipe se repose",
};

/** Un bâtiment de production : ce qu'il donne, qui y travaille, et ses consignes. */
export function BuildingPanel({
  id,
  state,
  dex,
  apply,
  onSelectMon,
  onDemolish,
}: {
  /** Bâtiment placé (identifiant d'instance). */
  id: string;
  state: GameState;
  dex: Dex;
  apply: Apply;
  onSelectMon: (uid: number) => void;
  onDemolish: (id: string) => void;
}) {
  const kind: BuildingId = productionKind(state, id) ?? "orchard";
  const building = BUILDINGS[kind];
  const level = levelOf(state, id);
  const day = isDay(state.lastTick) ? 1 : 0;
  const workers = state.mons.filter((mon) => mon.job === id);
  const slots = slotsForLevel(level);
  const order = orderOf(state, id);
  const status = buildingStatus(state, id);
  const missing = missingInput(state, id);
  const bonuses = productionBonuses(state, dex, id);
  const inputs = Object.entries(building.consumes ?? {});
  const worth = (mon: GameState["mons"][number]) => {
    const species = dex.get(mon.speciesId);
    return species ? workerEfficiency(species, building, mon, day) * driveOf(mon) : 0;
  };
  const candidates = state.mons
    .filter((mon) => !mon.job && !mon.boxed && !isAway(state, mon.uid) && dex.has(mon.speciesId))
    .sort((a, b) => worth(b) - worth(a))
    .slice(0, 6);
  const synergies = synergiesFor(kind).map((synergy) => ({
    synergy,
    active: isSynergyActive(state, dex, synergy, id),
  }));

  return (
    <div className="flex flex-col gap-5">
      <BuildingHeader
        id={id}
        state={state}
        aside={`Niveau ${level} · ${workers.length}/${slots} postes`}
      >
        <div className="flex flex-wrap gap-1">
          {building.types.map((type) => (
            <TypeBadge key={type} identifier={type} />
          ))}
        </div>
      </BuildingHeader>

      <section className="flex flex-col gap-2">
        <p className="text-3xl leading-tight display">
          <span className="tabular-nums">
            {perMinute.format(productionRate(state, dex, id) * 60)}
          </span>{" "}
          <span className="text-lg">{RESOURCES[building.produces].name.toLowerCase()}/min</span>
        </p>
        <p
          className={cn(
            "text-sm",
            status === "working" ? "text-muted-foreground" : "text-destructive",
          )}
        >
          {status === "starved" && missing
            ? `Manque de ${RESOURCES[missing].name.toLowerCase()}`
            : STATUS_NOTES[status]}
          .
        </p>
        {inputs.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Pour une unité :{" "}
            {inputs
              .map(
                ([resource, quantity]) =>
                  `${quantity} ${RESOURCES[resource as keyof typeof RESOURCES].name.toLowerCase()}`,
              )
              .join(" et ")}
            .
          </p>
        )}
        {bonuses.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {bonuses.map((bonus) => (
              <BonusBadge key={bonus.name} name={bonus.name} value={bonus.value} />
            ))}
          </div>
        )}
      </section>

      <PanelSection title="Au travail" aside={`${workers.length}/${slots}`}>
        {workers.length === 0 && (
          <p className="text-sm text-muted-foreground">Personne ne travaille ici.</p>
        )}
        <ul className="-mx-2 flex flex-col">
          {workers.map((mon) => {
            const species = dex.get(mon.speciesId);
            if (!species) return null;
            const ability = abilityOf(mon, species);
            const helps = ability ? FOYER_ABILITIES[ability] : undefined;
            return (
              <li key={mon.uid} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectMon(mon.uid)}
                  title={helps?.description}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-2 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <MonSprite
                    speciesId={species.id}
                    shiny={mon.shiny}
                    className={cn("size-10", mon.resting && "opacity-50")}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate text-sm font-medium">{species.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {mon.resting ? "en pause" : `niv. ${mon.level}`}
                      </span>
                    </span>
                    <StaminaBar mon={mon} />
                  </span>
                  <EfficiencyPill value={worth(mon)} />
                </button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Retirer ${species.name} de son poste`}
                  onClick={() => apply(unassign(state, mon.uid))}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      </PanelSection>

      {workers.length < slots && (
        <PanelSection title="Qui affecter ?" aside="les plus efficaces d'abord">
          {candidates.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Tous les habitants ont un poste. Fais venir quelqu'un du PC, ou pars en expédition.
            </p>
          )}
          <ul className="-mx-2 flex flex-col">
            {candidates.map((mon) => {
              const species = dex.get(mon.speciesId)!;
              return (
                <li key={mon.uid}>
                  <button
                    type="button"
                    onClick={() =>
                      apply(
                        assign(state, mon.uid, id),
                        `${species.name} travaille à : ${placedName(state, id)}.`,
                      )
                    }
                    className="flex w-full items-center gap-2 rounded-2xl px-2 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <MonSprite speciesId={species.id} shiny={mon.shiny} className="size-10" />
                    <span className="min-w-0 flex-1 truncate text-sm">{species.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      niv. {mon.level}
                    </span>
                    <EfficiencyPill value={worth(mon)} />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">
            Compte ici : {STAT_LABELS[building.stats[0]]} surtout, puis{" "}
            {STAT_LABELS[building.stats[1]]}.
          </p>
        </PanelSection>
      )}

      <PanelSection title="Consignes">
        <label className="flex items-center justify-between gap-3 text-sm" htmlFor="foyer-order-on">
          En marche
          <Switch
            id="foyer-order-on"
            checked={!order.paused}
            onCheckedChange={(on) => apply(setOrder(state, id, { paused: !on }))}
          />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm">Priorité</span>
          <ToggleGroup
            aria-label="Priorité"
            variant="segment"
            size="sm"
            value={[String(order.priority)]}
            onValueChange={([next]) =>
              next && apply(setOrder(state, id, { priority: Number(next) }))
            }
          >
            <ToggleGroupItem value="0">Basse</ToggleGroupItem>
            <ToggleGroupItem value="1">Normale</ToggleGroupItem>
            <ToggleGroupItem value="2">Haute</ToggleGroupItem>
          </ToggleGroup>
          <span className="text-xs text-muted-foreground">
            Un bâtiment prioritaire se sert en premier, en matières comme en Pokémon.
          </span>
        </div>
        {inputs.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm">Laisser en réserve</span>
            <ToggleGroup
              aria-label="Stock à laisser en réserve"
              variant="segment"
              size="sm"
              value={[String(order.reserve)]}
              onValueChange={([next]) =>
                next && apply(setOrder(state, id, { reserve: Number(next) }))
              }
            >
              {[0, 50, 150, 300].map((reserve) => (
                <ToggleGroupItem key={reserve} value={String(reserve)}>
                  {reserve === 0 ? "Rien" : reserve}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <span className="text-xs text-muted-foreground">
              Il s'arrête avant d'entamer ce stock de matières premières.
            </span>
          </div>
        )}
      </PanelSection>

      {synergies.length > 0 && (
        <PanelSection title="Synergies" aside={`à ${SYNERGY_RANGE} tuiles au plus`}>
          <ul className="flex flex-col gap-2.5">
            {synergies.map(({ synergy, active }) => (
              <li key={synergy.id} className="flex flex-col text-sm">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{synergy.name}</span>
                  <span
                    className={cn(
                      "text-xs tabular-nums",
                      active ? "text-success" : "text-muted-foreground",
                    )}
                  >
                    {formatBonus(synergy.bonus)} · {active ? "active" : "inactive"}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">{synergy.description}</span>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}

      <BuildingActions
        id={id}
        state={state}
        apply={apply}
        gain="un poste de plus, et 15 % de production"
        onDemolish={onDemolish}
      />
    </div>
  );
}
