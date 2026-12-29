import {
  DORM_BEDS,
  LEISURE_RANGE,
  LODGING,
  PACES,
  RESOURCES,
  STOREHOUSE_CAPACITY,
  STRUCTURES,
  capacityOf,
  favoriteLeisure,
  homeBeds,
  leisureSeats,
  levelOf,
  servedBuildings,
  structureKind,
  upgradeProblem,
  upkeepOf,
  placedById,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Mon,
} from "@pokedata/game";

import { TypeBadge } from "@/features/pokedex/type-badge";

import { BuildingActions, BuildingHeader } from "./building-panel";
import { MonSprite, MoodLine, PanelSection } from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

/** Les habitants liés à une construction : ceux qui y dorment, ceux qui s'y détendent. */
function People({
  mons,
  dex,
  empty,
  note,
  onSelectMon,
}: {
  mons: Mon[];
  dex: Dex;
  empty: string;
  note?: (mon: Mon) => string;
  onSelectMon: (uid: number) => void;
}) {
  if (mons.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="-mx-2 flex flex-col">
      {mons.map((mon) => (
        <li key={mon.uid}>
          <button
            type="button"
            onClick={() => onSelectMon(mon.uid)}
            className="flex w-full items-center gap-2 rounded-2xl px-2 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <MonSprite speciesId={mon.speciesId} shiny={mon.shiny} className="size-10" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{dex.get(mon.speciesId)?.name}</span>
              {note && <span className="truncate text-xs text-muted-foreground">{note(mon)}</span>}
            </span>
            <MoodLine mood={mon.mood} className="w-24" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Un abri, un entrepôt, un loisir ou un décor. */
export function StructurePanel({
  id,
  state,
  dex,
  plan,
  apply,
  onSelectMon,
  onDemolish,
}: {
  id: string;
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
  apply: Apply;
  onSelectMon: (uid: number) => void;
  onDemolish: (id: string) => void;
}) {
  const kind = structureKind(state, id);
  const placed = placedById(state, id);
  if (!kind || !placed) return null;
  const structure = STRUCTURES[kind];
  const level = levelOf(state, id);
  const sleepers = plan.residents.filter((mon) => plan.lodging.get(mon.uid)?.id === id);
  const reservedAway = state.mons.filter((mon) => mon.home === id && !plan.lodging.has(mon.uid));
  const occupants = [...sleepers, ...reservedAway];
  const visitors = plan.residents.filter((mon) => plan.leisure.get(mon.uid)?.id === id);
  const upkeep = upkeepOf(state, placed);
  const { category } = structure;

  const aside =
    category === "home"
      ? `Niveau ${level} · ${occupants.length}/${homeBeds(level)} lits`
      : category === "leisure"
        ? `Niveau ${level} · ${visitors.length}/${leisureSeats(level)} places`
        : category === "storage"
          ? `Niveau ${level}`
          : "Décor";
  const gain =
    category === "home"
      ? "deux lits de plus"
      : category === "leisure"
        ? "quatre places de plus"
        : `${STOREHOUSE_CAPACITY} de réserve en plus`;

  return (
    <div className="flex flex-col gap-5">
      <BuildingHeader id={id} state={state} aside={aside}>
        {structure.types && (
          <div className="flex flex-wrap gap-1">
            {structure.types.map((type) => (
              <TypeBadge key={type} identifier={type} />
            ))}
          </div>
        )}
      </BuildingHeader>
      <p className="text-sm text-muted-foreground">{structure.description}</p>

      {category === "home" && (
        <>
          <p className="text-sm">
            Un Pokémon de ces types y dort au mieux : +{LODGING.own.comfort} de confort et des
            pauses 30 % plus courtes. Les autres : +{LODGING.shared.comfort}.
          </p>
          <PanelSection title="Qui dort ici" aside={`${occupants.length}/${homeBeds(level)}`}>
            <People
              mons={occupants}
              dex={dex}
              empty="Personne pour l'instant."
              note={(mon) =>
                mon.home === id
                  ? plan.lodging.has(mon.uid)
                    ? "Lit réservé"
                    : "Lit réservé · en expédition"
                  : plan.lodging.get(mon.uid)?.fit === "own"
                    ? "Abri à son goût"
                    : "Préfère un autre abri"
              }
              onSelectMon={onSelectMon}
            />
            <p className="text-xs text-muted-foreground">
              Réserve un lit depuis l’onglet <span className="sm:hidden">Lit</span>
              <span className="max-sm:hidden">Logement</span> de la fiche d’un habitant.
            </p>
          </PanelSection>
        </>
      )}

      {category === "leisure" && (
        <>
          <p className="text-sm">
            Profite à ceux qui dorment ou travaillent à {LEISURE_RANGE} tuiles au plus.
            {upkeep.length > 0 &&
              ` Consomme ${upkeep
                .map(
                  ([resource, quantity]) =>
                    `${String(quantity).replace(".", ",")} ${RESOURCES[resource].name.toLowerCase()}`,
                )
                .join(" et ")} par minute.`}
          </p>
          {plan.closed.has(id) && (
            <p className="text-sm text-destructive">
              Fermé : il manque {RESOURCES[upkeep[0]![0]].name.toLowerCase()}.
            </p>
          )}
          <PanelSection title="Habitués" aside={`${visitors.length}/${leisureSeats(level)}`}>
            <People
              mons={visitors}
              dex={dex}
              empty="Personne : trop loin, ou déjà occupé ailleurs."
              note={(mon) =>
                favoriteLeisure(mon) === kind ? "Son loisir préféré" : "Aimerait autre chose"
              }
              onSelectMon={onSelectMon}
            />
          </PanelSection>
        </>
      )}

      {category === "storage" && (
        <p className="text-sm">
          La réserve du foyer accueille <strong>{capacityOf(state)}</strong> de chaque ressource.{" "}
          {servedBuildings(state).size > 0
            ? "Les bâtiments reliés à lui par un chemin sont desservis."
            : "Relie-le à tes bâtiments par un chemin : ils produiront 10 % de plus."}
        </p>
      )}

      {structure.beauty && (
        <p className="text-sm">
          +{structure.beauty.points} de cadre jusqu'à {structure.beauty.range} tuiles. Chaque sorte
          de décor compte une fois par endroit : varie les plaisirs.
        </p>
      )}

      <BuildingActions
        id={id}
        state={state}
        apply={apply}
        problem={category === "decor" ? "Un décor ne s'agrandit pas." : upgradeProblem(state, id)}
        gain={gain}
        onDemolish={onDemolish}
      />
    </div>
  );
}

/** Le Centre Pokémon : le dortoir commun, et le rythme du foyer. */
export function CenterPanel({
  state,
  dex,
  plan,
  onSelectMon,
}: {
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
  onSelectMon: (uid: number) => void;
}) {
  const sleepers = plan.residents.filter((mon) => plan.lodging.get(mon.uid)?.fit === "dorm");
  return (
    <div className="flex flex-col gap-5">
      <BuildingHeader
        id="center"
        state={state}
        aside={`Dortoir · ${sleepers.length}/${DORM_BEDS} lits`}
      />
      <p className="text-sm text-muted-foreground">
        Le cœur du foyer. Ceux qui n'ont pas d'abri dorment dans son dortoir : +
        {LODGING.dorm.comfort} de confort, contre +{LODGING.own.comfort} dans un abri à leur goût.
        Un chemin qui part d'ici dessert les bâtiments qu'il touche.
      </p>
      <p className="text-sm">Rythme de travail : {PACES[state.pace].name.toLowerCase()}.</p>
      <PanelSection title="Au dortoir" aside={`${sleepers.length}/${DORM_BEDS}`}>
        <People
          mons={sleepers}
          dex={dex}
          empty="Tout le monde a son abri."
          onSelectMon={onSelectMon}
        />
      </PanelSection>
    </div>
  );
}
