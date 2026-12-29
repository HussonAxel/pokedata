import {
  BUILDINGS,
  assign,
  autoAssign,
  averageMood,
  bedsOf,
  bedsTaken,
  bestWorkerBuilding,
  boxMon,
  comfortOf,
  driveOf,
  freeBeds,
  gardeningBonus,
  inviteMon,
  isAway,
  isDay,
  isFull,
  placedName,
  productionKind,
  productionPlaced,
  workerEfficiency,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Mon,
  type NeedId,
  type Species,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@pokedata/ui/components/empty";
import { Input } from "@pokedata/ui/components/input";
import { ToggleGroup, ToggleGroupItem } from "@pokedata/ui/components/toggle-group";
import { cn } from "@pokedata/ui/lib/utils";
import {
  Bed,
  Cherry,
  Droplet,
  Flower2,
  Monitor,
  PartyPopper,
  Sparkles,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { useDeferredValue, useState } from "react";

import { TypeBadge } from "@/features/pokedex/type-badge";
import { matchesSearch, normalizeSearch } from "@/lib/text-search";

import { EfficiencyPill, MonSprite, MoodLine } from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

const NEED_ICONS: Readonly<Record<NeedId, LucideIcon>> = {
  food: Cherry,
  water: Droplet,
  bed: Bed,
  leisure: PartyPopper,
  setting: Flower2,
};

type Place = "home" | "box";
type Sort = "mood" | "level" | "name" | "work";
const SORTS: readonly { id: Sort; name: string }[] = [
  { id: "mood", name: "Moral le plus bas" },
  { id: "work", name: "Efficacité" },
  { id: "level", name: "Niveau" },
  { id: "name", name: "Nom" },
];

interface Row {
  mon: Mon;
  species: Species;
  /** Poste où il est, ou celui qui lui irait le mieux, avec son rendement réel. */
  job: string | null;
  ideal: string;
  worth: number;
  away: boolean;
}

/** Cinq besoins en cinq pictogrammes : pleins, ils sont couverts ; en rouge, ils manquent. */
function Needs({
  state,
  dex,
  plan,
  mon,
}: {
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
  mon: Mon;
}) {
  const { needs } = comfortOf(state, dex, mon, plan);
  return (
    <ul className="flex items-center gap-1.5">
      {needs.map((need) => {
        const Icon = NEED_ICONS[need.id];
        const share = need.value / need.max;
        return (
          <li
            key={need.id}
            title={`${need.name} ${Math.round(need.value)}/${need.max}. ${need.hint}`}
          >
            <Icon
              aria-hidden="true"
              className={cn(
                "size-4.5",
                share >= 0.7
                  ? "text-foreground"
                  : share >= 0.4
                    ? "text-chart-2"
                    : "text-destructive",
              )}
            />
            <span className="sr-only">
              {need.name} : {Math.round(need.value)} sur {need.max}.
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Tous les Pokémon : ceux qui vivent au foyer, avec leur moral, leurs besoins et leur
 * poste, et ceux qui attendent dans le PC qu'un lit se libère.
 */
export function RosterView({
  state,
  dex,
  plan,
  apply,
  onSelectMon,
}: {
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
  apply: Apply;
  onSelectMon: (uid: number) => void;
}) {
  const [place, setPlace] = useState<Place>("home");
  const [sort, setSort] = useState<Sort>("mood");
  const [query, setQuery] = useState("");
  const search = useDeferredValue(normalizeSearch(query));
  const day = isDay(state.lastTick) ? 1 : 0;
  const boxed = state.mons.filter((mon) => mon.boxed);
  const housed = state.mons.filter((mon) => !mon.boxed);
  const idle = housed.filter((mon) => !mon.job && !isAway(state, mon.uid)).length;
  const free = freeBeds(state);

  const rows = (place === "box" ? boxed : housed)
    .flatMap((mon): Row[] => {
      const species = dex.get(mon.speciesId);
      if (!species || (search && !matchesSearch(normalizeSearch(species.name), search))) return [];
      const kind = mon.job ? productionKind(state, mon.job) : undefined;
      const garden = mon.job ? state.gardens[mon.job] : undefined;
      const best = bestWorkerBuilding(species, mon, day);
      return [
        {
          mon,
          species,
          job: mon.job,
          ideal: best.building.name,
          worth: garden
            ? 1 + (garden.crop ? gardeningBonus(state, garden.crop, mon, species) : 0)
            : (kind ? workerEfficiency(species, BUILDINGS[kind], mon, day) : best.value) *
              driveOf(mon),
          away: isAway(state, mon.uid),
        },
      ];
    })
    .sort((a, b) => {
      if (sort === "level") return b.mon.level - a.mon.level;
      if (sort === "work") return b.worth - a.worth;
      if (sort === "name") return a.species.name.localeCompare(b.species.name, "fr");
      return a.mon.mood - b.mon.mood;
    });

  /** Meilleur poste encore libre pour ce Pokémon. */
  const bestSpot = ({ mon, species }: Row) =>
    productionPlaced(state)
      .filter((placed) => !isFull(state, placed.id))
      .map((placed) => ({
        id: placed.id,
        value: workerEfficiency(species, BUILDINGS[productionKind(state, placed.id)!], mon, day),
      }))
      .sort((a, b) => b.value - a.value)[0]?.id;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          {[
            { name: "habitants", value: `${bedsTaken(state)}/${bedsOf(state)}` },
            { name: "d'humeur moyenne", value: String(Math.round(averageMood(state))) },
            { name: "sans poste", value: String(idle) },
            { name: "dans le PC", value: String(boxed.length) },
            { name: "chromatiques", value: String(state.mons.filter((mon) => mon.shiny).length) },
          ].map((stat) => (
            <div key={stat.name} className="flex flex-col-reverse">
              <dt className="caption text-muted-foreground">{stat.name}</dt>
              <dd className="text-2xl leading-tight display tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
        <Button
          variant="outline"
          onClick={() =>
            apply(
              autoAssign(state, dex),
              "Bâtiments prioritaires servis en premier. Les jardiniers gardent leur poste.",
            )
          }
        >
          <Wand2 aria-hidden="true" data-icon="inline-start" />
          Répartir au mieux
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup
          aria-label="Où sont les Pokémon"
          variant="outline"
          size="sm"
          value={[place]}
          onValueChange={([next]) => next && setPlace(next as Place)}
        >
          <ToggleGroupItem value="home">
            <Bed aria-hidden="true" data-icon="inline-start" />
            Au foyer
          </ToggleGroupItem>
          <ToggleGroupItem value="box">
            <Monitor aria-hidden="true" data-icon="inline-start" />
            Dans le PC
          </ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          aria-label="Trier par"
          size="sm"
          value={[sort]}
          onValueChange={([next]) => next && setSort(next as Sort)}
        >
          {SORTS.map(({ id, name }) => (
            <ToggleGroupItem key={id} value={id}>
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un Pokémon"
          aria-label="Rechercher un Pokémon"
          className="sm:ml-auto sm:w-64"
        />
      </div>

      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{search ? "Aucun résultat" : "Le PC est vide"}</EmptyTitle>
            <EmptyDescription>
              {search
                ? "Essaie un autre nom."
                : "Quand le foyer manque de lits, les Pokémon capturés attendent ici."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y overflow-hidden rounded-3xl bg-card">
          {rows.map((row) => {
            const { mon, species, job, ideal, worth, away } = row;
            const spot = !job && !mon.boxed && !away ? bestSpot(row) : undefined;
            const lodging = plan.lodging.get(mon.uid);
            return (
              <li
                key={mon.uid}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 content-visibility-auto"
              >
                <button
                  type="button"
                  onClick={() => onSelectMon(mon.uid)}
                  className="flex min-w-52 flex-1 basis-64 items-center gap-3 rounded-2xl text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <MonSprite speciesId={species.id} shiny={mon.shiny} />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="flex items-center gap-1.5 truncate font-medium">
                      {species.name}
                      {mon.shiny && <Sparkles aria-label="chromatique" className="size-4" />}
                      <span className="text-xs text-muted-foreground tabular-nums">
                        niv. {mon.level}
                      </span>
                    </span>
                    <span className="flex gap-1">
                      {species.types.map((type) => (
                        <TypeBadge key={type} identifier={type} />
                      ))}
                    </span>
                  </span>
                </button>
                {!mon.boxed && !away && (
                  <>
                    <MoodLine mood={mon.mood} className="w-32 lg:flex-1" />
                    <Needs state={state} dex={dex} plan={plan} mon={mon} />
                  </>
                )}
                <span className="flex w-56 min-w-0 flex-col text-sm lg:flex-1 lg:pl-6">
                  <span className="flex items-center gap-2">
                    <span className="truncate">
                      {away
                        ? state.daycare.parents.includes(mon.uid)
                          ? "À la Pension"
                          : "En expédition"
                        : job
                          ? placedName(state, job)
                          : `Doué pour : ${ideal}`}
                    </span>
                    <EfficiencyPill value={worth} />
                  </span>
                  {!mon.boxed && !away && (
                    <span className="truncate text-xs text-muted-foreground">
                      {mon.resting && job ? "En pause. " : ""}
                      {lodging?.id
                        ? `${mon.home ? "Lit réservé" : "Lit"} · ${placedName(state, lodging.id)}`
                        : "Dort dehors"}
                    </span>
                  )}
                </span>
                <span className="flex w-52 justify-end gap-2">
                  {mon.boxed ? (
                    <Button
                      size="sm"
                      disabled={free <= 0 || away}
                      title={free > 0 ? undefined : "Il n'y a plus de lit libre"}
                      onClick={() =>
                        apply(inviteMon(state, mon.uid), `${species.name} s'installe au foyer.`)
                      }
                    >
                      Faire venir
                    </Button>
                  ) : (
                    !away && (
                      <>
                        {spot && (
                          <Button
                            size="sm"
                            variant="outline"
                            title={`Meilleur poste libre : ${placedName(state, spot)}`}
                            onClick={() =>
                              apply(
                                assign(state, mon.uid, spot),
                                `${species.name} travaille à : ${placedName(state, spot)}.`,
                              )
                            }
                          >
                            Affecter
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            apply(boxMon(state, mon.uid), `${species.name} se repose dans le PC.`)
                          }
                        >
                          Ranger
                        </Button>
                      </>
                    )
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
