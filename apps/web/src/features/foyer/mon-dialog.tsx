import {
  BASE_LEVEL,
  BOND_SPEED,
  BUILDINGS,
  BUILDING_IDS,
  CROPS,
  gardeningBonus,
  FOYER_ABILITIES,
  PET_MOOD,
  REGIONS,
  STAT_KEYS,
  STRUCTURES,
  abilityOf,
  assign,
  bestWorkerBuilding,
  bondLevel,
  bondName,
  boxMon,
  comfortOf,
  driveOf,
  evolutionCost,
  evolutionsOf,
  evolve,
  favoriteHome,
  favoriteLeisure,
  freeBeds,
  inviteMon,
  isAway,
  isDay,
  isFull,
  moodOf,
  natureOf,
  petDelay,
  petMon,
  placedName,
  productionKind,
  productionPlaced,
  restSeconds,
  typeAffinity,
  unassign,
  workSeconds,
  workerEfficiency,
  xpForLevel,
  type BuildingId,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Mon,
  type Species,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pokedata/ui/components/dialog";
import { Progress } from "@pokedata/ui/components/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@pokedata/ui/components/tabs";
import { cn } from "@pokedata/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { HandHeart, Heart, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { illustrationUrl } from "@/features/pokedex/sprites";
import { TypeBadge } from "@/features/pokedex/type-badge";

import { STAT_LABELS } from "./building-panel";
import {
  EfficiencyPill,
  Gauge,
  MonSprite,
  PanelSection,
  StaminaBar,
  formatBonus,
  formatMinutes,
} from "./foyer-ui";
import { HousingPanel } from "./housing-panel";
import { foyerAbilityNamesOptions } from "./queries";
import type { Apply } from "./use-foyer-game";

export type MonTarget = { uid: number } | { speciesId: number };

interface DetailProps {
  species: Species;
  state: GameState;
  dex: Dex;
  apply: Apply;
}

/** Fiche d'un Pokémon : sa vie au foyer, son travail, ce qu'il sait faire. */
export function MonDialog({
  target,
  state,
  dex,
  plan,
  apply,
  onPet,
  onClose,
}: {
  target: MonTarget | null;
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
  apply: Apply;
  /** Un Pokémon vient d'être caressé : la carte lui dessine un cœur. */
  onPet: (uid: number) => void;
  onClose: () => void;
}) {
  const mon = target && "uid" in target ? state.mons.find((m) => m.uid === target.uid) : undefined;
  const speciesId = mon?.speciesId ?? (target && "speciesId" in target ? target.speciesId : null);
  const species = speciesId ? dex.get(speciesId) : undefined;
  const shared = species && { species, state, dex, apply };

  return (
    <Dialog open={!!species} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="overflow-y-auto">
        {shared && (
          <>
            <MonHeader {...shared} mon={mon} />
            {mon ? (
              <Tabs key={mon.uid} defaultValue={mon.boxed ? "work" : "life"}>
                <TabsList>
                  <TabsTrigger value="life">
                    <span className="sm:hidden">Vie</span>
                    <span className="max-sm:hidden">Bien-être</span>
                  </TabsTrigger>
                  {!mon.boxed && !isAway(state, mon.uid) && (
                    <TabsTrigger value="home">
                      <span className="sm:hidden">Lit</span>
                      <span className="max-sm:hidden">Logement</span>
                    </TabsTrigger>
                  )}
                  <TabsTrigger value="work">Travail</TabsTrigger>
                  <TabsTrigger value="self">Profil</TabsTrigger>
                </TabsList>
                <TabsContent value="life">
                  <LifeTab {...shared} mon={mon} plan={plan} onPet={onPet} />
                </TabsContent>
                {!mon.boxed && !isAway(state, mon.uid) && (
                  <TabsContent value="home">
                    <HousingPanel {...shared} mon={mon} plan={plan} />
                  </TabsContent>
                )}
                <TabsContent value="work">
                  <WorkTab {...shared} mon={mon} />
                </TabsContent>
                <TabsContent value="self">
                  <SelfTab {...shared} mon={mon} />
                </TabsContent>
              </Tabs>
            ) : (
              <>
                <SelfTab {...shared} />
                <WorkTab {...shared} />
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function MonHeader({ species, state, mon }: DetailProps & { mon?: Mon }) {
  const gained = mon ? mon.xp - xpForLevel(mon.level) : 0;
  const needed = mon ? xpForLevel(mon.level + 1) - xpForLevel(mon.level) : 1;
  return (
    <header className="flex items-center gap-4 pr-8">
      <img
        src={illustrationUrl(species.id, "hero", mon?.shiny)}
        alt=""
        width={112}
        height={112}
        className="size-28 shrink-0 object-contain"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <DialogDescription>
          N° {String(species.id).padStart(4, "0")} · {REGIONS[species.generation - 1]}
          {species.legendary && " · légendaire"}
        </DialogDescription>
        <div className="flex items-center gap-2">
          <DialogTitle>{species.name}</DialogTitle>
          {mon?.shiny && <Sparkles aria-label="Chromatique" className="size-5" />}
        </div>
        <div className="flex gap-1">
          {species.types.map((type) => (
            <TypeBadge key={type} identifier={type} />
          ))}
        </div>
        {mon ? (
          <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
            <span className="shrink-0">Niveau {mon.level}</span>
            <Progress aria-label="Expérience" value={gained} max={needed} size="sm" />
            <span className="shrink-0">
              {gained}/{needed} XP
            </span>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {state.caught.includes(species.id) ? "Déjà capturé" : "Pas encore capturé"} · taux de
            capture <span className="tabular-nums">{species.captureRate}</span>/255
          </p>
        )}
      </div>
    </header>
  );
}

/** Une information courte : son nom, sa valeur, une précision. */
function Fact({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl bg-muted/60 px-3.5 py-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="flex flex-col">
        <span className="font-medium">{value}</span>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}

/** Humeur, besoins un par un, complicité et goûts. */
function LifeTab({
  species,
  mon,
  state,
  dex,
  plan,
  apply,
  onPet,
}: DetailProps & { mon: Mon; plan: ColonyPlan; onPet: (uid: number) => void }) {
  const away = isAway(state, mon.uid);
  const boarding = state.daycare.parents.includes(mon.uid);
  if (mon.boxed && !boarding) {
    const free = freeBeds(state);
    return (
      <div className="flex flex-col items-start gap-3">
        <p>
          {species.name} attend dans le PC. Il ne mange pas et ne travaille pas ; il peut partir en
          expédition.
        </p>
        <Button
          disabled={free <= 0}
          onClick={() => apply(inviteMon(state, mon.uid), `${species.name} s'installe au foyer.`)}
        >
          Faire venir au foyer
        </Button>
        {free <= 0 && (
          <p className="text-muted-foreground">
            Il n'y a plus de lit libre : construis un abri, ou agrandis-en un.
          </p>
        )}
      </div>
    );
  }
  if (away && !boarding) {
    return <p>{species.name} est en expédition. Son humeur ne bouge pas jusqu'au retour.</p>;
  }

  const comfort = comfortOf(state, dex, mon, plan);
  const mood = moodOf(mon.mood);
  const delay = petDelay(state, mon);
  const trend = comfort.total - mon.mood;
  const level = bondLevel(mon.bond);
  const lodging = plan.lodging.get(mon.uid);
  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <p className="text-3xl leading-tight display">
            {mood.name} <span className="tabular-nums">{Math.round(mon.mood)}</span>
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={delay > 0}
            onClick={() => {
              if (
                apply(petMon(state, mon.uid), `${species.name} est ravi : +${PET_MOOD} d'humeur.`)
              )
                onPet(mon.uid);
            }}
          >
            <HandHeart aria-hidden="true" data-icon="inline-start" />
            {delay > 0 ? `Dans ${formatMinutes(delay / 60_000)}` : "Caresser"}
          </Button>
        </div>
        <p className="text-muted-foreground">
          {Math.abs(trend) < 2
            ? "Son humeur est stable."
            : trend > 0
              ? `Son humeur monte vers ${Math.round(comfort.total)}.`
              : `Son humeur baisse vers ${Math.round(comfort.total)}.`}{" "}
          Il travaille à {Math.round(driveOf(mon) * 100)} % de sa vitesse.
        </p>
      </section>

      <PanelSection title="Confort" aside={`${Math.round(comfort.total)}/100`}>
        <div className="flex flex-col gap-3">
          {comfort.needs.map((need) => (
            <Gauge
              key={need.id}
              label={need.name}
              value={need.value}
              max={need.max}
              note={need.hint}
            />
          ))}
        </div>
        {comfort.modifiers.length > 0 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {comfort.modifiers.map((modifier) => (
              <li key={modifier.name} className="tabular-nums">
                {modifier.name}{" "}
                <span className={cn(modifier.value < 0 && "text-destructive")}>
                  {modifier.value > 0 ? `+${modifier.value}` : `−${-modifier.value}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </PanelSection>

      <PanelSection title="Complicité" aside={bondName(mon.bond)}>
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="flex gap-1">
            {[1, 2, 3, 4].map((step) => (
              <Heart
                key={step}
                className={cn(
                  "size-5",
                  step <= level ? "fill-primary text-primary" : "text-muted-foreground/50",
                )}
              />
            ))}
          </span>
          <span className="text-muted-foreground tabular-nums">
            {level > 0
              ? `${formatBonus(level * BOND_SPEED)} de vitesse`
              : "Elle grandit quand il est heureux ou caressé."}
          </span>
        </div>
      </PanelSection>

      <PanelSection title="Ses goûts">
        <dl className="grid gap-2 sm:grid-cols-2">
          <Fact
            label="Abri préféré"
            value={STRUCTURES[favoriteHome(species)].name}
            note={
              lodging?.id
                ? `${mon.home ? "Lit réservé" : "Lit automatique"} · ${placedName(state, lodging.id)}`
                : "Dort dehors"
            }
          />
          <Fact label="Loisir préféré" value={STRUCTURES[favoriteLeisure(mon)].name} />
        </dl>
      </PanelSection>

      {!boarding && (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          onClick={() => apply(boxMon(state, mon.uid), `${species.name} se repose dans le PC.`)}
        >
          Ranger dans le PC
        </Button>
      )}
    </div>
  );
}

/** Poste occupé, endurance et rendement dans chaque bâtiment. */
function WorkTab({ species, state, mon, apply }: DetailProps & { mon?: Mon }) {
  const day = isDay(state.lastTick) ? 1 : 0;
  // Sans individu (fiche du Pokédex), on montre l'espèce au naturel.
  const worker = mon ?? { level: BASE_LEVEL, nature: "hardy", abilitySlot: 0 };
  const drive = mon ? driveOf(mon) : 1;
  const rate = (id: BuildingId) => workerEfficiency(species, BUILDINGS[id], worker, day) * drive;
  const jobs = BUILDING_IDS.map((id) => ({ id, value: rate(id) })).sort(
    (a, b) => b.value - a.value,
  );
  const away = mon ? isAway(state, mon.uid) : false;
  const current = mon?.job ? productionKind(state, mon.job) : undefined;
  /** Premier exemplaire de ce bâtiment qui a encore un poste libre. */
  const openSpot = (kind: BuildingId) =>
    productionPlaced(state).find((placed) => placed.kind === kind && !isFull(state, placed.id))?.id;

  return (
    <div className="flex flex-col gap-5">
      {mon && !away && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p>
              {mon.job ? (
                <>
                  Au poste : <strong>{placedName(state, mon.job)}</strong>
                </>
              ) : (
                "Sans poste."
              )}
            </p>
            {mon.job && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => apply(unassign(state, mon.uid), `${species.name} quitte son poste.`)}
              >
                Retirer
              </Button>
            )}
          </div>
          <StaminaBar mon={mon} />
          <p className="text-muted-foreground">
            {mon.resting ? "En pause. " : ""}Il travaille{" "}
            {formatMinutes(workSeconds(species, mon) / 60)} d'affilée, puis se repose{" "}
            {formatMinutes(restSeconds(species, mon) / 60)}.
          </p>
        </section>
      )}
      {mon && Object.keys(state.gardens).length > 0 && (
        <PanelSection title="Potagers">
          <ul className="flex flex-col divide-y">
            {Object.entries(state.gardens).map(([id, bed]) => (
              <li key={id} className="flex items-center justify-between gap-2 py-2">
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium">{placedName(state, id)}</span>
                  <span className="text-xs text-muted-foreground">
                    {bed.crop
                      ? `${CROPS[bed.crop].name} · ${formatBonus(gardeningBonus(state, bed.crop, mon, species))} de croissance`
                      : "À semer"}
                  </span>
                </span>
                {mon.job === id ? (
                  <span className="text-xs">Son poste</span>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={away || isFull(state, id)}
                    onClick={() =>
                      apply(assign(state, mon.uid, id), `${species.name} devient jardinier.`)
                    }
                  >
                    {isFull(state, id) ? "Occupé" : "Affecter"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
      <PanelSection title="Rendement par bâtiment">
        <ul className="flex flex-col divide-y">
          {jobs.map(({ id, value }) => {
            const building = BUILDINGS[id];
            const affinity = typeAffinity(species, building);
            const spot = openSpot(id);
            return (
              <li key={id} className="flex items-center gap-3 py-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">{building.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {affinity === 1
                      ? "Son type y est chez lui"
                      : affinity === 0.8
                        ? "Son second type aide"
                        : "Pas son type"}{" "}
                    · {STAT_LABELS[building.stats[0]]}, {STAT_LABELS[building.stats[1]]}
                  </span>
                </span>
                <EfficiencyPill value={value} />
                {mon &&
                  (current === id ? (
                    <span className="w-20 text-center text-xs text-muted-foreground">
                      Son poste
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={away || !spot}
                      title={spot ? undefined : "Aucun poste libre"}
                      onClick={() =>
                        spot &&
                        apply(
                          assign(state, mon.uid, spot),
                          `${species.name} travaille à : ${placedName(state, spot)}.`,
                        )
                      }
                    >
                      Affecter
                    </Button>
                  ))}
              </li>
            );
          })}
        </ul>
      </PanelSection>
    </div>
  );
}

/** Nature, talent, stats et évolutions. */
function SelfTab({ species, state, dex, mon, apply }: DetailProps & { mon?: Mon }) {
  const { data: abilityNames = {} } = useQuery(foyerAbilityNamesOptions());
  const day = isDay(state.lastTick) ? 1 : 0;
  const worker = mon ?? { level: BASE_LEVEL, nature: "hardy", abilitySlot: 0 };
  const nature = mon ? natureOf(mon) : null;
  const ability = mon ? abilityOf(mon, species) : null;
  const total = STAT_KEYS.reduce((sum, key) => sum + species.stats[key], 0);
  const evolutions = evolutionsOf(dex, species.id);
  const previous = species.evolvesFrom ? dex.get(species.evolvesFrom) : undefined;
  return (
    <div className="flex flex-col gap-5">
      {mon && (
        <dl className="grid gap-2 sm:grid-cols-2">
          <Fact
            label="Nature"
            value={nature?.name}
            note={
              nature?.plus && nature.minus
                ? `+10 % ${STAT_LABELS[nature.plus]}, −10 % ${STAT_LABELS[nature.minus]}`
                : "Neutre"
            }
          />
          <Fact
            label={mon.abilitySlot === 2 ? "Talent caché" : "Talent"}
            value={ability ? (abilityNames[ability] ?? ability) : "Aucun"}
            note={
              (ability && FOYER_ABILITIES[ability]?.description) ||
              "Sans effet au foyer ; il compte en combat."
            }
          />
        </dl>
      )}
      <PanelSection title="Stats de base" aside={`Total ${total}`}>
        <dl className="grid grid-cols-[8.5rem_2.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
          {STAT_KEYS.map((key) => (
            <div key={key} className="contents">
              <dt>
                {STAT_LABELS[key]}
                {nature?.plus === key && <span className="text-success"> +10 %</span>}
                {nature?.minus === key && <span className="text-destructive"> −10 %</span>}
              </dt>
              <dd className="text-right tabular-nums">{species.stats[key]}</dd>
              <dd aria-hidden="true">
                <Progress value={Math.min(180, species.stats[key])} max={180} />
              </dd>
            </div>
          ))}
        </dl>
      </PanelSection>
      {(evolutions.length > 0 || previous) && (
        <PanelSection
          title="Évolutions"
          aside={previous ? `Évolue de ${previous.name}` : undefined}
        >
          <ul className="flex flex-col divide-y">
            {evolutions.map((evolution) => {
              const target = bestWorkerBuilding(evolution, worker, day);
              const cost = evolutionCost(dex, evolution.id);
              return (
                <li key={evolution.id} className="flex flex-wrap items-center gap-3 py-2">
                  <MonSprite speciesId={evolution.id} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">{evolution.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      Doué pour : {target.building.name}
                    </span>
                  </span>
                  <EfficiencyPill value={target.value} />
                  {mon && (
                    <Button
                      size="sm"
                      disabled={state.resources.candy < cost}
                      onClick={() =>
                        apply(
                          evolve(state, dex, mon.uid, evolution.id),
                          `${species.name} évolue en ${evolution.name} !`,
                        )
                      }
                    >
                      Évoluer · {cost} bonbon{cost > 1 ? "s" : ""}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </PanelSection>
      )}
    </div>
  );
}
