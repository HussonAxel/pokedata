import {
  HAPPY,
  HAPPY_XP,
  NODE_LABELS,
  REGIONS,
  RETREAT_SHARE,
  RUN_COST,
  RUN_LAYERS,
  TEAM_MAX,
  baseStatTotal,
  canPay,
  chooseEventOption,
  enterNode,
  finishRun,
  keepsFullLoot,
  moodOf,
  placedName,
  pendingEvent,
  reachableNodes,
  regionUnlockCost,
  startRun,
  unlockRegion,
  wildPool,
  xpForLevel,
  RESOURCES,
  type Cost,
  type Dex,
  type GameState,
  type NodeKind,
  type ResourceId,
  type Run,
  type RunEvent,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { Progress } from "@pokedata/ui/components/progress";
import { cn } from "@pokedata/ui/lib/utils";
import { useState } from "react";
import { toast } from "sonner";

import { TypeBadge } from "@/features/pokedex/type-badge";

import { foyerAsset } from "./assets";
import { EncounterPanel, FinishedBattlePanel, type FinishedBattle } from "./battle-screen";
import { CostList, MonSprite, ResourceIcon, formatAmount } from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

/** Un objet du décor pour chaque type de salle. */
const NODE_SPRITES: Record<NodeKind, string> = {
  wild: foyerAsset("decor/tall-grass.webp"),
  elite: foyerAsset("decor/punching-bag.webp"),
  gather: foyerAsset("decor/excavation-tools.webp"),
  camp: foyerAsset("decor/campfire.webp"),
  treasure: foyerAsset("decor/wooden-crate.webp"),
  event: foyerAsset("decor/mailbox.webp"),
  boss: foyerAsset("decor/mysterious-statue.webp"),
};

function NodeSprite({ kind, className }: { kind: NodeKind; className?: string }) {
  return (
    <img
      src={NODE_SPRITES[kind]}
      alt=""
      width={32}
      height={32}
      className={cn("shrink-0 object-contain", className)}
    />
  );
}

const hpTone = (hp: number) => (hp > 0.5 ? "success" : hp > 0.2 ? "warning" : "danger");

const lootText = (loot: Cost, empty = "rien pour l'instant") =>
  Object.entries(loot)
    .filter(([, quantity]) => quantity > 0)
    .map(([id, quantity]) => `${quantity} ${RESOURCES[id as ResourceId].name.toLowerCase()}`)
    .join(", ") || empty;

export function ExpeditionsView({
  state,
  dex,
  apply,
}: {
  state: GameState;
  dex: Dex;
  apply: Apply;
}) {
  return state.run ? (
    <RunView run={state.run} state={state} dex={dex} apply={apply} />
  ) : (
    <Preparation state={state} dex={dex} apply={apply} />
  );
}

/** Avant de partir : choisir la région et jusqu'à trois Pokémon. */
function Preparation({ state, dex, apply }: { state: GameState; dex: Dex; apply: Apply }) {
  const [region, setRegion] = useState(state.regions.at(-1) ?? 1);
  const [team, setTeam] = useState<number[]>([]);
  const caught = new Set(state.caught);

  const candidates = state.mons
    .map((mon) => ({ mon, species: dex.get(mon.speciesId)! }))
    .filter((row) => row.species)
    .sort(
      (a, b) => b.mon.level * baseStatTotal(b.species) - a.mon.level * baseStatTotal(a.species),
    );

  const toggle = (uid: number) =>
    setTeam((current) =>
      current.includes(uid)
        ? current.filter((entry) => entry !== uid)
        : current.length < TEAM_MAX
          ? [...current, uid]
          : current,
    );

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <ul className="grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {REGIONS.map((name, index) => {
          const value = index + 1;
          const open = state.regions.includes(value);
          const species = [...dex.values()].filter((entry) => entry.generation === value);
          const count = species.filter((entry) => caught.has(entry.id)).length;
          const cost = regionUnlockCost(value);
          return (
            <li key={name}>
              <div
                className={cn(
                  "flex h-full flex-col gap-3 rounded-3xl border p-5",
                  open ? "border-transparent bg-card" : "border-dashed",
                  region === value && open && "border-foreground",
                )}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-lg leading-tight display">{name}</h3>
                  {(state.clears[value] ?? 0) > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {state.clears[value]} gardien{state.clears[value]! > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {count} / {species.length} capturés · {wildPool(dex, value).length} sauvages
                </p>
                <Progress
                  aria-label="Espèces capturées"
                  value={count}
                  max={Math.max(1, species.length)}
                  size="sm"
                />
                {open ? (
                  <Button
                    size="sm"
                    variant={region === value ? "default" : "outline"}
                    onClick={() => setRegion(value)}
                  >
                    {region === value ? "Destination choisie" : "Choisir"}
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CostList cost={cost} state={state} />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!canPay(state, cost)}
                      onClick={() =>
                        apply(unlockRegion(state, value), `La région de ${name} est ouverte.`)
                      }
                    >
                      Débloquer
                    </Button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="flex flex-col gap-3 rounded-3xl bg-card p-5 lg:self-start">
        <h2 className="text-xl leading-tight display">Équipe pour {REGIONS[region - 1]}</h2>
        <p className="text-sm text-muted-foreground">
          Jusqu'à {TEAM_MAX} Pokémon, qui quittent leur poste le temps du voyage : {RUN_LAYERS}{" "}
          étages, puis un gardien. À partir de {HAPPY} d'humeur, un Pokémon gagne{" "}
          {Math.round((HAPPY_XP - 1) * 100)} % d'expérience en plus.
        </p>
        <ul className="flex max-h-96 flex-col gap-1 overflow-y-auto">
          {candidates.map(({ mon, species }) => {
            const selected = team.includes(mon.uid);
            return (
              <li key={mon.uid}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggle(mon.uid)}
                  className="flex w-full items-center gap-2 rounded-2xl border border-transparent px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground"
                >
                  <MonSprite speciesId={species.id} shiny={mon.shiny} className="size-10" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">
                      {species.name}{" "}
                      <span className="text-xs text-muted-foreground">niv. {mon.level}</span>
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {moodOf(mon.mood).name}
                      {mon.boxed
                        ? " · dans le PC"
                        : mon.job
                          ? ` · quitte ${placedName(state, mon.job)}`
                          : " · sans poste"}
                    </span>
                  </span>
                  <span className="flex gap-0.5">
                    {species.types.map((type) => (
                      <TypeBadge key={type} identifier={type} />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex flex-col gap-1">
            <span className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
              {(["pokeball", "superball"] as const).map((ball) => (
                <span key={ball} title={RESOURCES[ball].name} className="flex items-center gap-1">
                  <ResourceIcon id={ball} className="size-5" />
                  {formatAmount(state.resources[ball])}
                  <span className="sr-only">{RESOURCES[ball].name}</span>
                </span>
              ))}
            </span>
            <CostList cost={RUN_COST} state={state} />
          </div>
          <Button
            disabled={team.length === 0 || !canPay(state, RUN_COST)}
            onClick={() => {
              if (apply(startRun(state, region, team))) setTeam([]);
            }}
          >
            Partir ({team.length}/{TEAM_MAX})
          </Button>
        </div>
      </aside>
    </div>
  );
}

const MAP_WIDTH = 720;
const MAP_HEIGHT = 300;

/** La carte de la run : un étage par colonne, les salles accessibles sont cliquables. */
function RunMap({ run, onEnter }: { run: Run; onEnter: (nodeId: number) => void }) {
  const reachable = new Set(reachableNodes(run).map((node) => node.id));
  const visited = new Set(run.visited);
  const byLayer = new Map<number, number[]>();
  for (const node of run.nodes)
    byLayer.set(node.layer, [...(byLayer.get(node.layer) ?? []), node.id]);
  const position = (id: number) => {
    const node = run.nodes.find((candidate) => candidate.id === id)!;
    const row = byLayer.get(node.layer)!;
    return {
      x: 50 + (node.layer * (MAP_WIDTH - 100)) / (RUN_LAYERS - 1),
      y: ((row.indexOf(id) + 1) * MAP_HEIGHT) / (row.length + 1),
    };
  };

  return (
    <div className="overflow-x-auto rounded-3xl bg-card">
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        role="group"
        aria-label="Carte de l'expédition"
        className="min-w-xl"
      >
        {run.nodes.flatMap((node) =>
          node.next.map((target) => {
            const from = position(node.id);
            const to = position(target);
            const taken = visited.has(node.id) && visited.has(target);
            return (
              <line
                key={`${node.id}-${target}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                className={cn(taken ? "stroke-primary" : "stroke-border")}
                strokeWidth={taken ? 3 : 2}
              />
            );
          }),
        )}
        {run.nodes.map((node) => {
          const { x, y } = position(node.id);
          const canEnter = reachable.has(node.id);
          const current = run.position === node.id;
          const label = `${NODE_LABELS[node.kind]}, étage ${node.layer + 1}${
            canEnter ? " : entrer" : visited.has(node.id) ? " : visitée" : ""
          }`;
          return (
            <g
              key={node.id}
              role={canEnter ? "button" : "img"}
              tabIndex={canEnter ? 0 : -1}
              aria-label={label}
              onClick={canEnter ? () => onEnter(node.id) : undefined}
              onKeyDown={
                canEnter
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onEnter(node.id);
                      }
                    }
                  : undefined
              }
              className={cn(
                "outline-none",
                canEnter && "cursor-pointer [&:focus-visible>circle]:stroke-ring",
                !canEnter && !visited.has(node.id) && "opacity-40",
              )}
            >
              <title>{label}</title>
              <circle
                cx={x}
                cy={y}
                r={node.kind === "boss" ? 32 : 24}
                strokeWidth={current || canEnter ? 3 : 1.5}
                className={cn(
                  visited.has(node.id) ? "fill-muted" : "fill-background",
                  canEnter ? "stroke-primary" : current ? "stroke-foreground" : "stroke-border",
                  canEnter && "motion-safe:animate-pulse",
                )}
              />
              <image
                href={NODE_SPRITES[node.kind]}
                x={x - (node.kind === "boss" ? 22 : 16)}
                y={y - (node.kind === "boss" ? 22 : 16)}
                width={node.kind === "boss" ? 44 : 32}
                height={node.kind === "boss" ? 44 : 32}
                pointerEvents="none"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function EventCard({ event, dex }: { event: RunEvent; dex: Dex }) {
  return (
    <li className="flex flex-col gap-1.5 rounded-2xl bg-card px-4 py-3 text-sm">
      <div className="flex items-center gap-2">
        <NodeSprite kind={event.kind} className="size-8" />
        <strong className="min-w-0 flex-1">{event.title}</strong>
        {event.enemy && <MonSprite speciesId={event.enemy.speciesId} className="size-10" />}
      </div>
      {event.duels && event.duels.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-xs">
          {event.duels.map((entry, index) => (
            <li key={index} className="flex flex-wrap items-center gap-x-2">
              <span className="font-medium">{dex.get(entry.speciesId)?.name}</span>
              <span className="text-muted-foreground">
                ×{entry.multiplier} / ×{entry.enemyMultiplier}
              </span>
              <span className={entry.won ? "text-success" : "text-destructive"}>
                {entry.won
                  ? `gagne, ${Math.round(entry.allyHp * 100)} % PV restants`
                  : entry.allyHp > 0
                    ? "ne peut pas le toucher et se retire"
                    : `K.O., adversaire à ${Math.round(entry.enemyHp * 100)} %`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {event.details.map((line, index) => (
        <p key={index} className="text-xs text-muted-foreground">
          {line}
        </p>
      ))}
      {event.levelUps && event.levelUps.length > 0 && (
        <p className="text-xs text-success">
          Niveau supérieur : {event.levelUps.map((entry) => `niv. ${entry.level}`).join(", ")}
        </p>
      )}
    </li>
  );
}

function RunView({
  run,
  state,
  dex,
  apply,
}: {
  run: Run;
  state: GameState;
  dex: Dex;
  apply: Apply;
}) {
  const full = keepsFullLoot(run);
  const pending = pendingEvent(run);
  // Un combat terminé reste à l'écran le temps d'en jouer la fin.
  const [finished, setFinished] = useState<FinishedBattle | null>(null);
  const finish = () => {
    const result = finishRun(state);
    if (!result.ok) return apply(result);
    apply(result);
    const { summary } = result;
    const head =
      summary.status === "won"
        ? "Gardien vaincu !"
        : summary.status === "lost"
          ? "L'équipe rentre vaincue."
          : "L'équipe rentre au foyer.";
    toast.success(
      `${head} Butin versé : ${lootText(summary.loot, "aucune ressource")}. ${summary.captured.length} capture(s).`,
    );
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl leading-tight display">Expédition à {REGIONS[run.region - 1]}</h2>
          <span className="text-sm text-muted-foreground">
            {run.status === "active"
              ? run.encounter
                ? "Un adversaire te barre la route."
                : run.pending
                  ? "Un événement attend ta décision."
                  : run.position === null
                    ? "Choisis la première salle."
                    : "Choisis la salle suivante."
              : run.status === "won"
                ? "Le gardien est vaincu."
                : "Toute l'équipe est K.O."}
          </span>
        </div>
        {finished ? (
          <FinishedBattlePanel finished={finished} onClose={() => setFinished(null)} />
        ) : (
          run.encounter &&
          run.status === "active" && (
            <EncounterPanel state={state} dex={dex} apply={apply} onFinished={setFinished} />
          )
        )}
        {pending && (
          <section
            aria-labelledby="run-event-title"
            className="flex flex-col gap-3 rounded-3xl border border-foreground bg-card p-5"
          >
            <div className="flex items-center gap-2">
              <NodeSprite kind="event" className="size-10" />
              <h3 id="run-event-title" className="text-xl leading-tight display">
                {pending.title}
              </h3>
            </div>
            <p className="text-sm">{pending.text}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {pending.options.map((option, index) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => apply(chooseEventOption(state, dex, index))}
                  className={cn(
                    "flex flex-col items-start gap-0.5 rounded-2xl border px-4 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    index === 0
                      ? "border-primary bg-primary text-primary-foreground hover:bg-primary/85"
                      : "hover:bg-accent",
                  )}
                >
                  <span className="text-sm font-medium">{option.label}</span>
                  <span className="text-xs opacity-80">{option.hint}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <RunMap run={run} onEnter={(nodeId) => apply(enterNode(state, dex, nodeId))} />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {(Object.keys(NODE_SPRITES) as NodeKind[]).map((kind) => (
            <li key={kind} className="flex items-center gap-1">
              <NodeSprite kind={kind} className="size-6" /> {NODE_LABELS[kind]}
            </li>
          ))}
        </ul>
        {run.log.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-heading text-base font-semibold">Journal</h3>
            <ul className="flex flex-col gap-2">
              {run.log.map((event) => (
                <EventCard key={event.nodeId} event={event} dex={dex} />
              ))}
            </ul>
          </section>
        )}
      </div>

      <aside className="flex flex-col gap-4 rounded-3xl bg-card p-5 lg:self-start">
        <section className="flex flex-col gap-2">
          <h3 className="font-heading text-base font-semibold">Équipe</h3>
          {run.team.map((member) => {
            const mon = state.mons.find((candidate) => candidate.uid === member.uid);
            const species = mon && dex.get(mon.speciesId);
            if (!mon || !species) return null;
            const floor = xpForLevel(mon.level);
            const progress = (mon.xp - floor) / (xpForLevel(mon.level + 1) - floor);
            return (
              <div key={member.uid} className="flex items-center gap-2">
                <MonSprite
                  speciesId={species.id}
                  shiny={mon.shiny}
                  className={cn("size-12", member.hp <= 0 && "opacity-40 grayscale")}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{species.name}</span>
                    <span className="text-xs text-muted-foreground">niv. {mon.level}</span>
                  </span>
                  <Progress
                    aria-label="Points de vie"
                    value={member.hp}
                    max={1}
                    tone={hpTone(member.hp)}
                  />
                  <Progress aria-label="Expérience" value={progress} max={1} size="sm" />
                </div>
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground">En haut, ses PV ; en bas, son expérience.</p>
        </section>
        <section className="flex flex-col gap-1 text-sm">
          <h3 className="font-heading text-base font-semibold">Butin</h3>
          <p>{lootText(run.loot)}</p>
          <p className="text-muted-foreground">
            {run.captured.length} capture{run.captured.length > 1 ? "s" : ""} · balls restantes :{" "}
            {formatAmount(state.resources.pokeball)} Poké, {formatAmount(state.resources.superball)}{" "}
            Super
          </p>
        </section>
        <div className="flex flex-col gap-2 border-t pt-3">
          <p className="text-xs text-muted-foreground">
            {full
              ? "Tout le butin sera gardé."
              : `En rentrant maintenant, tu ne gardes que ${RETREAT_SHARE * 100} % des ressources. Les captures restent acquises.`}
          </p>
          <Button variant={run.status === "active" ? "outline" : "default"} onClick={finish}>
            {run.status === "active" ? "Rentrer au foyer" : "Revenir au foyer"}
          </Button>
        </div>
      </aside>
    </div>
  );
}
