import {
  battleCaptureChance,
  autoResolveEncounter,
  type ActionResult,
  type Ball,
  type Dex,
  type GameState,
} from "@pokedata/game";
import type { BattleView } from "@pokedata/game/battle";
import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  animatedSpriteUrl,
  backSpriteUrl,
  shinyBackSpriteUrl,
  shinySpriteUrl,
  spriteUrl,
} from "@/features/pokedex/sprites";
import { TypeBadge } from "@/features/pokedex/type-badge";

import { formatAmount } from "./foyer-ui";
import { foyerMoveNamesOptions } from "./queries";

type Apply = (result: ActionResult, success?: string) => boolean;
type BattleModule = typeof import("@pokedata/game/battle");

/** Le simulateur est chargé au premier combat, puis gardé pour la session. */
let modulePromise: Promise<BattleModule> | null = null;
const loadBattleModule = () => (modulePromise ??= import("@pokedata/game/battle"));

function useBattleModule() {
  const [module, setModule] = useState<BattleModule | null>(null);
  useEffect(() => {
    let alive = true;
    loadBattleModule().then(
      (loaded) => alive && setModule(loaded),
      () => toast.error("Le moteur de combat n'a pas pu se charger. Recharge la page."),
    );
    return () => {
      alive = false;
    };
  }, []);
  return module;
}

const STATUS_LABELS: Record<string, string> = {
  brn: "Brûlé",
  par: "Paralysé",
  psn: "Empoisonné",
  tox: "Gravement empoisonné",
  slp: "Endormi",
  frz: "Gelé",
};

const CATEGORY_LABELS: Record<string, string> = {
  Physical: "Physique",
  Special: "Spéciale",
  Status: "Statut",
};

const toId = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const nameOf = (ident: string | undefined) => ident?.split(": ").slice(1).join(": ") ?? "";

/** Raconte en français les deux derniers tours du journal du simulateur. */
function narrate(lines: string[], moveNames: Record<string, string>): string[] {
  const turnStarts = lines
    .map((line, index) => (line.startsWith("|turn|") ? index : -1))
    .filter((index) => index >= 0);
  const from = turnStarts.length >= 3 ? turnStarts.at(-3)! : 0;
  const out: string[] = [];
  for (const line of lines.slice(from)) {
    const [, kind, a, b, c] = line.split("|");
    switch (kind) {
      case "turn":
        out.push(`— Tour ${a} —`);
        break;
      case "switch":
        out.push(
          a?.startsWith("p1") ? `Vas-y, ${nameOf(a)} !` : `Un ${nameOf(a)} sauvage surgit !`,
        );
        break;
      case "move":
        out.push(`${nameOf(a)} utilise ${moveNames[toId(b ?? "")] ?? b}.`);
        break;
      case "-supereffective":
        out.push("C'est super efficace !");
        break;
      case "-resisted":
        out.push("Ce n'est pas très efficace…");
        break;
      case "-immune":
        out.push(`Ça n'affecte pas ${nameOf(a)}…`);
        break;
      case "-crit":
        out.push("Coup critique !");
        break;
      case "-miss":
        out.push(`${nameOf(a)} rate son attaque.`);
        break;
      case "-status":
        out.push(`${nameOf(a)} est ${(STATUS_LABELS[b ?? ""] ?? b ?? "").toLowerCase()}.`);
        break;
      case "cant":
        out.push(`${nameOf(a)} ne peut pas attaquer.`);
        break;
      case "faint":
        out.push(`${nameOf(a)} est K.O. !`);
        break;
      case "-heal":
        if (c?.includes("[from]")) out.push(`${nameOf(a)} récupère des PV.`);
        break;
    }
  }
  return out;
}

/** Fond de combat Showdown : selon la région, plus sombre pour les élites et le gardien. */
const REGION_BACKGROUNDS = [
  "meadow",
  "forest",
  "beach",
  "icecave",
  "route",
  "river",
  "desert",
  "mountain",
  "deepsea",
];
function battleBackground(region: number, kind: string | undefined) {
  if (kind === "boss") return "volcanocave";
  if (kind === "elite") return "mountain";
  return REGION_BACKGROUNDS[(region - 1) % REGION_BACKGROUNDS.length] ?? "meadow";
}

/** Sprite animé de Showdown ; s'il manque, le sprite fixe de PokéAPI prend le relais. */
function AnimatedSprite({
  speciesId,
  back = false,
  shiny = false,
  className,
}: {
  speciesId: number;
  back?: boolean;
  shiny?: boolean;
  className?: string;
}) {
  const animated = animatedSpriteUrl(speciesId, back, shiny);
  const fallback = shiny
    ? back
      ? shinyBackSpriteUrl(speciesId)
      : shinySpriteUrl(speciesId)
    : back
      ? backSpriteUrl(speciesId)
      : spriteUrl(speciesId);
  return (
    <img
      key={animated}
      src={animated}
      alt=""
      decoding="async"
      className={className}
      onError={(event) => {
        if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback;
      }}
    />
  );
}

function HpBar({ hp, maxhp }: { hp: number; maxhp: number }) {
  const ratio = maxhp ? hp / maxhp : 0;
  return (
    <div className="flex flex-col gap-0.5">
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full w-(--hp) rounded-full transition-all",
            ratio > 0.5 ? "bg-success" : ratio > 0.2 ? "bg-chart-2" : "bg-destructive",
          )}
          style={{ "--hp": `${ratio * 100}%` } as CSSProperties}
        />
      </div>
      <span className="font-mono text-xs text-muted-foreground tabular-nums">
        {hp} / {maxhp} PV
      </span>
    </div>
  );
}

function Combatant({
  name,
  level,
  status,
  hp,
  maxhp,
  speciesId,
  shiny = false,
  side,
}: {
  name: string;
  level: number;
  status: string;
  hp: number;
  maxhp: number;
  speciesId: number;
  shiny?: boolean;
  side: "ally" | "enemy";
}) {
  return (
    <div
      className={cn(
        "flex items-end gap-3",
        side === "enemy" ? "flex-row-reverse self-end text-right" : "self-start",
      )}
    >
      <AnimatedSprite
        speciesId={speciesId}
        back={side === "ally"}
        shiny={shiny}
        className={cn(
          "h-24 w-28 shrink-0 object-contain object-bottom",
          hp <= 0 && "opacity-30 grayscale",
        )}
      />
      <div className="flex w-44 flex-col gap-1 rounded-lg border bg-background px-3 py-2">
        <span className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-medium">{name}</span>
          <span className="font-mono text-xs text-muted-foreground">niv. {level}</span>
        </span>
        <HpBar hp={hp} maxhp={maxhp} />
        {status && (
          <span className="text-xs text-destructive">{STATUS_LABELS[status] ?? status}</span>
        )}
      </div>
    </div>
  );
}

/** Un adversaire attend : combat au tour par tour, ou résolution automatique. */
export function EncounterPanel({
  state,
  dex,
  apply,
}: {
  state: GameState;
  dex: Dex;
  apply: Apply;
}) {
  const encounter = state.run!.encounter!;
  const module = useBattleModule();
  const species = dex.get(encounter.speciesId);
  if (encounter.battle) {
    return module ? (
      <BattleScreen module={module} state={state} dex={dex} apply={apply} />
    ) : (
      <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        Chargement du combat…
      </p>
    );
  }
  return (
    <section
      aria-labelledby="encounter-title"
      className="flex flex-wrap items-center gap-4 rounded-xl border-2 border-primary bg-card p-4"
    >
      <AnimatedSprite speciesId={encounter.speciesId} className="h-24 w-28 object-contain" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h3 id="encounter-title" className="font-heading text-xl font-medium">
          {species?.name} niv. {encounter.level}
        </h3>
        <p className="text-sm text-muted-foreground">
          Combats au tour par tour pour choisir tes attaques et lancer une ball au bon moment, ou
          laisse l'équipe régler ça seule.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!module}
            onClick={() => module && apply(module.startBattle(state, dex))}
          >
            Combattre
          </Button>
          <Button variant="outline" onClick={() => apply(autoResolveEncounter(state, dex))}>
            Résolution automatique
          </Button>
        </div>
      </div>
    </section>
  );
}

function BattleScreen({
  module,
  state,
  dex,
  apply,
}: {
  module: BattleModule;
  state: GameState;
  dex: Dex;
  apply: Apply;
}) {
  const { data: moveNames = {} } = useQuery(foyerMoveNamesOptions());
  // Le combat se rejoue depuis la partie : seulement quand elle change de combat.
  const battle = state.run!.encounter!.battle!;
  const replayKey = `${battle.seed.join(".")}:${battle.choices.length}`;
  const [cached, setCached] = useState<{ key: string; view: BattleView | null } | null>(null);
  let view = cached?.key === replayKey ? cached.view : null;
  if (cached?.key !== replayKey) {
    view = module.battleView(state, dex);
    setCached({ key: replayKey, view });
  }
  if (!view) return null;
  const run = state.run!;
  const node = run.nodes.find((candidate) => candidate.id === run.encounter!.nodeId);
  const boss = node?.kind === "boss";
  const enemySpecies = dex.get(view.enemy.speciesId);
  const active = view.team.find((member) => member.active);
  const story = narrate(view.log, moveNames);
  const enemyHp = view.enemy.maxhp ? view.enemy.hp / view.enemy.maxhp : 1;

  const throwBall = (ball: Ball) => {
    const result = module.throwBattleBall(state, dex, ball);
    if (!result.ok) return apply(result);
    apply(result, result.caught ? `${enemySpecies?.name} est capturé !` : undefined);
    if (!result.caught) toast(`${enemySpecies?.name} s'échappe de la ball.`);
  };

  return (
    <section
      aria-label="Combat"
      className="flex flex-col gap-3 rounded-xl border-2 border-primary bg-card p-4"
    >
      <div className="relative isolate flex flex-col gap-2 overflow-hidden rounded-lg bg-muted p-3">
        <img
          src={`/foyer/battle/${battleBackground(run.region, node?.kind)}.png`}
          alt=""
          className="absolute inset-0 -z-10 size-full object-cover"
        />
        <Combatant
          side="enemy"
          name={enemySpecies?.name ?? view.enemy.name}
          level={view.enemy.level}
          status={view.enemy.status}
          hp={view.enemy.hp}
          maxhp={view.enemy.maxhp}
          speciesId={view.enemy.speciesId}
        />
        {active && (
          <Combatant
            side="ally"
            name={active.name}
            level={active.level}
            status={active.status}
            hp={active.hp}
            maxhp={active.maxhp}
            speciesId={active.speciesId}
            shiny={active.shiny}
          />
        )}
      </div>

      {view.mustSwitch ? (
        <p className="text-sm font-medium">
          {active?.name ?? "Ton Pokémon"} est K.O. : choisis qui envoyer.
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {view.moves.map((move) => (
            <button
              key={move.choice}
              type="button"
              disabled={move.disabled}
              onClick={() => apply(module.playBattleChoice(state, dex, move.choice))}
              className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-left outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              <TypeBadge identifier={move.type.toLowerCase()} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">
                  {moveNames[move.id] ?? move.id}
                </span>
                <span className="text-xs text-muted-foreground">
                  {CATEGORY_LABELS[move.category] ?? move.category}
                  {move.power > 0 && ` · puissance ${move.power}`}
                </span>
              </span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {move.pp}/{move.maxpp}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {view.team
          .filter((member) => !member.active)
          .map((member) => (
            <Button
              key={member.uid}
              size="sm"
              variant={view.mustSwitch ? "default" : "outline"}
              disabled={!member.switchChoice}
              onClick={() =>
                member.switchChoice &&
                apply(module.playBattleChoice(state, dex, member.switchChoice))
              }
            >
              {member.fainted ? `${member.name} (K.O.)` : `Envoyer ${member.name}`}
            </Button>
          ))}
      </div>

      {!view.mustSwitch && (
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          {(["pokeball", "superball"] as const).map((ball) => (
            <Button
              key={ball}
              size="sm"
              variant="outline"
              disabled={state.resources[ball] < 1 || !enemySpecies}
              onClick={() => throwBall(ball)}
            >
              {ball === "pokeball" ? "Poké Ball" : "Super Ball"} (
              {formatAmount(state.resources[ball])}) ·{" "}
              {enemySpecies
                ? Math.round(battleCaptureChance(enemySpecies, ball, enemyHp, boss) * 100)
                : 0}{" "}
              %
            </Button>
          ))}
          {!boss && (
            <Button size="sm" variant="ghost" onClick={() => apply(module.fleeBattle(state, dex))}>
              Fuir
            </Button>
          )}
        </div>
      )}

      {story.length > 0 && (
        <ol className="flex max-h-48 flex-col gap-0.5 overflow-y-auto rounded-lg bg-muted px-3 py-2 text-sm">
          {story.map((line, index) => (
            <li
              key={index}
              className={cn(line.startsWith("—") && "pt-1 font-mono text-xs text-muted-foreground")}
            >
              {line}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
