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
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  animatedSpriteUrl,
  backSpriteUrl,
  itemSpriteUrl,
  shinyBackSpriteUrl,
  shinySpriteUrl,
  spriteUrl,
} from "@/features/pokedex/sprites";
import { TypeBadge } from "@/features/pokedex/type-badge";

import { formatAmount } from "./foyer-ui";
import { foyerMoveNamesOptions } from "./queries";

type Apply = (result: ActionResult, success?: string) => boolean;
type BattleModule = typeof import("@pokedata/game/battle");

/** Combat terminé, gardé à l'écran le temps de jouer son dernier tour. */
export interface FinishedBattle {
  view: BattleView;
  /** Longueur du journal déjà montrée : on n'anime que la suite. */
  from: number;
  region: number;
  kind?: string;
  outcome: "won" | "lost" | "captured";
  ball?: Ball;
}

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

const BALL_ITEMS: Record<Ball, string> = { pokeball: "poke-ball", superball: "great-ball" };

const toId = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const nameOf = (ident: string | undefined) => ident?.split(": ").slice(1).join(": ") ?? "";
const sideOf = (ident: string | undefined) => (ident?.startsWith("p1") ? "p1" : "p2");

/** Une ligne du journal du simulateur, racontée en français (ou rien). */
function lineMessage(line: string, moveNames: Record<string, string>): string | null {
  const [, kind, a, b, c] = line.split("|");
  switch (kind) {
    case "turn":
      return `— Tour ${a} —`;
    case "switch":
      return a?.startsWith("p1") ? `Vas-y, ${nameOf(a)} !` : `Un ${nameOf(a)} sauvage surgit !`;
    case "move":
      return `${nameOf(a)} utilise ${moveNames[toId(b ?? "")] ?? b} !`;
    case "-supereffective":
      return "C'est super efficace !";
    case "-resisted":
      return "Ce n'est pas très efficace…";
    case "-immune":
      return `Ça n'affecte pas ${nameOf(a)}…`;
    case "-crit":
      return "Coup critique !";
    case "-miss":
      return `${nameOf(a)} rate son attaque.`;
    case "-status":
      return `${nameOf(a)} est ${(STATUS_LABELS[b ?? ""] ?? b ?? "").toLowerCase()}.`;
    case "cant":
      return `${nameOf(a)} ne peut pas attaquer.`;
    case "faint":
      return `${nameOf(a)} est K.O. !`;
    case "-heal":
      return c?.includes("[from]") ? `${nameOf(a)} récupère des PV.` : null;
    default:
      return null;
  }
}

/** Raconte les deux derniers tours. */
function narrate(lines: string[], moveNames: Record<string, string>): string[] {
  const turnStarts = lines
    .map((line, index) => (line.startsWith("|turn|") ? index : -1))
    .filter((index) => index >= 0);
  const from = turnStarts.length >= 3 ? turnStarts.at(-3)! : 0;
  return lines
    .slice(from)
    .map((line) => lineMessage(line, moveNames))
    .filter((line): line is string => !!line);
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

/*
 * Scène animée. On rejoue le journal ligne à ligne : chaque ligne fait avancer un petit
 * état d'affichage (PV, Pokémon en jeu, K.O.) et déclenche un effet (élan, coup, chute).
 */

interface Fighter {
  name: string;
  hp: number;
  maxhp: number;
  status: string;
  fainted: boolean;
}

interface Scene {
  ally: Fighter | null;
  enemy: Fighter | null;
  message: string;
  /** Compteurs : chaque nouvelle valeur relance l'animation correspondante. */
  lunge: { side: "p1" | "p2"; id: number } | null;
  hit: { side: "p1" | "p2"; id: number } | null;
}

const parseHp = (text: string | undefined) => {
  const [health = "0", status = ""] = (text ?? "").split(" ");
  const [hp, max] = health.split("/").map(Number);
  return {
    hp: hp ?? 0,
    maxhp: max ?? hp ?? 0,
    fainted: status === "fnt" || hp === 0,
    status: status === "fnt" ? "" : status,
  };
};

const emptyScene = (): Scene => ({ ally: null, enemy: null, message: "", lunge: null, hit: null });

/** Fait avancer la scène d'une ligne. Renvoie aussi le temps d'affichage de l'effet. */
function step(scene: Scene, line: string, moveNames: Record<string, string>, tick: number) {
  const [, kind, a, b, c] = line.split("|");
  const side = sideOf(a);
  const key = side === "p1" ? "ally" : "enemy";
  const next: Scene = { ...scene, lunge: null, hit: null };
  const message = lineMessage(line, moveNames);
  let delay = 0;
  switch (kind) {
    case "switch": {
      next[key] = { name: nameOf(a), ...parseHp(c) };
      delay = 650;
      break;
    }
    case "move":
      next.lunge = { side, id: tick };
      delay = 600;
      break;
    case "-damage":
    case "-heal":
    case "-sethp": {
      const current = next[key];
      if (current) next[key] = { ...current, ...parseHp(b), name: current.name };
      if (kind === "-damage") next.hit = { side, id: tick };
      delay = 550;
      break;
    }
    case "-status": {
      const current = next[key];
      if (current) next[key] = { ...current, status: b ?? "" };
      delay = 550;
      break;
    }
    case "faint": {
      const current = next[key];
      if (current) next[key] = { ...current, hp: 0, fainted: true };
      delay = 900;
      break;
    }
    case "-supereffective":
    case "-resisted":
    case "-immune":
    case "-crit":
    case "-miss":
    case "cant":
      delay = 700;
      break;
  }
  if (message && kind !== "turn") next.message = message;
  return { scene: next, delay };
}

const sceneAt = (lines: string[], count: number, moveNames: Record<string, string>) =>
  lines
    .slice(0, count)
    .reduce((scene, line, index) => step(scene, line, moveNames, index).scene, emptyScene());

/** Rejoue les nouvelles lignes du journal une à une ; `animating` reste vrai pendant ce temps. */
function useBattleScene(view: BattleView, from: number, moveNames: Record<string, string>) {
  const reduce = useReducedMotion();
  const [scene, setScene] = useState(() => sceneAt(view.log, from, moveNames));
  const [animating, setAnimating] = useState(view.log.length > from);
  const shown = useRef(from);

  useEffect(() => {
    if (view.log.length <= shown.current) return;
    const lines = view.log.slice(shown.current);
    const start = shown.current;
    shown.current = view.log.length;
    setAnimating(true);
    let cancelled = false;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current = sceneAt(view.log, start, moveNames);
    let index = 0;
    const next = () => {
      if (cancelled) return;
      const line = lines[index];
      if (line === undefined) {
        done = true;
        setAnimating(false);
        return;
      }
      const result = step(current, line, moveNames, start + index);
      current = result.scene;
      index += 1;
      setScene(current);
      timer = setTimeout(next, reduce ? Math.min(result.delay, 120) : result.delay);
    };
    next();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      // Interrompue avant la fin : les lignes restantes seront rejouées au prochain passage.
      if (!done) shown.current = start;
    };
    // Les noms d'attaques n'arrivent qu'une fois : inutile de relancer l'animation pour eux.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.log.length]);

  return { scene, animating };
}

function HpBar({ fighter, exact }: { fighter: Fighter; exact: boolean }) {
  const ratio = fighter.maxhp ? fighter.hp / fighter.maxhp : 0;
  return (
    <div className="flex flex-col gap-0.5">
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full w-(--hp) rounded-full transition-all duration-500 ease-out",
            ratio > 0.5 ? "bg-success" : ratio > 0.2 ? "bg-chart-2" : "bg-destructive",
          )}
          style={{ "--hp": `${ratio * 100}%` } as CSSProperties}
        />
      </div>
      <span className="font-mono text-xs text-muted-foreground tabular-nums">
        {exact ? `${fighter.hp} / ${fighter.maxhp} PV` : `${Math.round(ratio * 100)} %`}
      </span>
    </div>
  );
}

function FighterCard({
  fighter,
  level,
  exact,
}: {
  fighter: Fighter;
  level: number;
  exact: boolean;
}) {
  return (
    <div className="flex w-44 flex-col gap-1 rounded-lg border bg-background/95 px-3 py-2">
      <span className="flex items-baseline justify-between gap-2 text-sm">
        <span className="truncate font-medium">{fighter.name}</span>
        <span className="font-mono text-xs text-muted-foreground">niv. {level}</span>
      </span>
      <HpBar fighter={fighter} exact={exact} />
      {fighter.status && (
        <span className="text-xs text-destructive">
          {STATUS_LABELS[fighter.status] ?? fighter.status}
        </span>
      )}
    </div>
  );
}

/** La ball lancée : elle tombe, tremble trois fois, puis se referme ou s'ouvre. */
export interface ThrowAnimation {
  ball: Ball;
  caught: boolean;
  id: number;
}

function BattleStage({
  view,
  scene,
  region,
  kind,
  throwing,
}: {
  view: BattleView;
  scene: Scene;
  region: number;
  kind?: string;
  throwing: ThrowAnimation | null;
}) {
  const enemy = scene.enemy ?? {
    name: view.enemy.name,
    hp: view.enemy.hp,
    maxhp: view.enemy.maxhp,
    status: view.enemy.status,
    fainted: view.enemy.hp <= 0,
  };
  const ally = scene.ally;
  const member =
    view.team.find((entry) => entry.name === ally?.name) ?? view.team.find((m) => m.active);
  const swallowed = !!throwing;

  return (
    <div className="relative isolate flex min-h-64 flex-col justify-between overflow-hidden rounded-lg bg-muted p-3">
      <img
        src={`/foyer/battle/${battleBackground(region, kind)}.png`}
        alt=""
        className="absolute inset-0 -z-10 size-full object-cover"
      />

      {/* Adversaire, en haut à droite. */}
      <div className="flex flex-row-reverse items-end gap-3 self-end">
        <div className="relative h-24 w-28 shrink-0">
          <motion.div
            className="size-full"
            initial={{ x: 80, opacity: 0 }}
            animate={{
              x: scene.lunge?.side === "p2" ? -28 : 0,
              y: enemy.fainted ? 40 : 0,
              opacity: enemy.fainted || swallowed ? 0 : 1,
              scale: swallowed ? 0.2 : 1,
            }}
            transition={{ type: "spring", stiffness: 380, damping: 22 }}
          >
            <motion.div
              key={scene.hit?.side === "p2" ? scene.hit.id : "idle"}
              className="size-full"
              initial={{ opacity: 1 }}
              animate={
                scene.hit?.side === "p2"
                  ? { opacity: [1, 0.15, 1, 0.15, 1], x: [0, 6, -6, 4, 0] }
                  : {}
              }
              transition={{ duration: 0.45 }}
            >
              <AnimatedSprite
                speciesId={view.enemy.speciesId}
                className="size-full object-contain object-bottom"
              />
            </motion.div>
          </motion.div>
          <AnimatePresence>
            {throwing && (
              <motion.img
                key={throwing.id}
                src={itemSpriteUrl(BALL_ITEMS[throwing.ball])}
                alt=""
                className="absolute bottom-2 left-1/2 size-8 -translate-x-1/2 [image-rendering:pixelated]"
                initial={{ y: 120, x: -140, opacity: 0, rotate: 0 }}
                animate={{
                  y: [120, -30, 0, 0, 0, 0, 0],
                  x: [-140, -40, 0, 0, 0, 0, 0],
                  opacity: 1,
                  rotate: [0, 360, 0, -25, 25, -25, 0],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.8, times: [0, 0.25, 0.4, 0.55, 0.7, 0.85, 1] }}
              />
            )}
          </AnimatePresence>
        </div>
        <FighterCard fighter={enemy} level={view.enemy.level} exact={false} />
      </div>

      {/* Pokémon du joueur, en bas à gauche. */}
      {ally && member && (
        <div className="flex items-end gap-3 self-start">
          <motion.div
            key={ally.name}
            className="h-24 w-28 shrink-0"
            initial={{ x: -80, opacity: 0 }}
            animate={{
              x: scene.lunge?.side === "p1" ? 28 : 0,
              y: ally.fainted ? 40 : scene.lunge?.side === "p1" ? -10 : 0,
              opacity: ally.fainted ? 0 : 1,
            }}
            transition={{ type: "spring", stiffness: 380, damping: 22 }}
          >
            <motion.div
              key={scene.hit?.side === "p1" ? scene.hit.id : "idle"}
              className="size-full"
              animate={
                scene.hit?.side === "p1"
                  ? { opacity: [1, 0.15, 1, 0.15, 1], x: [0, -6, 6, -4, 0] }
                  : {}
              }
              transition={{ duration: 0.45 }}
            >
              <AnimatedSprite
                speciesId={member.speciesId}
                back
                shiny={member.shiny}
                className="size-full object-contain object-bottom"
              />
            </motion.div>
          </motion.div>
          <FighterCard fighter={ally} level={member.level} exact />
        </div>
      )}

      {/* Boîte de dialogue, comme dans les jeux. */}
      <div
        aria-live="polite"
        className="mt-3 min-h-10 rounded-lg border-2 border-foreground/70 bg-background/95 px-3 py-2 text-sm font-medium"
      >
        <AnimatePresence mode="wait">
          <motion.span
            key={scene.message}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {scene.message || "Que doit faire ton Pokémon ?"}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Un adversaire attend : combat au tour par tour, ou résolution automatique. */
export function EncounterPanel({
  state,
  dex,
  apply,
  onFinished,
}: {
  state: GameState;
  dex: Dex;
  apply: Apply;
  onFinished: (finished: FinishedBattle) => void;
}) {
  const encounter = state.run!.encounter!;
  const module = useBattleModule();
  const species = dex.get(encounter.speciesId);
  if (encounter.battle) {
    return module ? (
      <BattleScreen module={module} state={state} dex={dex} apply={apply} onFinished={onFinished} />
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
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 18 }}
      >
        <AnimatedSprite speciesId={encounter.speciesId} className="h-24 w-28 object-contain" />
      </motion.div>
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

const THROW_MS = 1900;

function BattleScreen({
  module,
  state,
  dex,
  apply,
  onFinished,
}: {
  module: BattleModule;
  state: GameState;
  dex: Dex;
  apply: Apply;
  onFinished: (finished: FinishedBattle) => void;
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
  const [from] = useState(() => view?.log.length ?? 0);
  const [throwing, setThrowing] = useState<ThrowAnimation | null>(null);
  const { scene, animating } = useBattleScene(view!, from, moveNames);
  if (!view) return null;

  const run = state.run!;
  const node = run.nodes.find((candidate) => candidate.id === run.encounter!.nodeId);
  const boss = node?.kind === "boss";
  const enemySpecies = dex.get(view.enemy.speciesId);
  const story = narrate(view.log, moveNames);
  const enemyHp = view.enemy.maxhp ? view.enemy.hp / view.enemy.maxhp : 1;
  const busy = animating || !!throwing;

  const play = (choice: string) => {
    const shownLength = view.log.length;
    const result = module.playBattleChoice(state, dex, choice);
    if (!result.ok) return apply(result);
    if (result.view.ended) {
      onFinished({
        view: result.view,
        from: shownLength,
        region: run.region,
        kind: node?.kind,
        outcome: result.view.enemy.hp <= 0 ? "won" : "lost",
      });
    }
    apply(result);
  };

  const throwBall = (ball: Ball) => {
    const result = module.throwBattleBall(state, dex, ball);
    if (!result.ok) return apply(result);
    // La ball part, tremble, puis on applique l'issue déjà tirée.
    setThrowing({ ball, caught: result.caught, id: Date.now() });
    setTimeout(() => {
      setThrowing(null);
      if (result.caught) {
        onFinished({
          view: result.view,
          from: result.view.log.length,
          region: run.region,
          kind: node?.kind,
          outcome: "captured",
          ball,
        });
        apply(result, `${enemySpecies?.name} est capturé !`);
      } else {
        apply(result);
        toast(`Oh non ! ${enemySpecies?.name} s'est libéré.`);
      }
    }, THROW_MS);
  };

  return (
    <section
      aria-label="Combat"
      className="flex flex-col gap-3 rounded-xl border-2 border-primary bg-card p-4"
    >
      <BattleStage
        view={view}
        scene={scene}
        region={run.region}
        kind={node?.kind}
        throwing={throwing}
      />

      {view.mustSwitch ? (
        <p className="text-sm font-medium">
          {scene.ally?.name ?? "Ton Pokémon"} est K.O. : choisis qui envoyer.
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {view.moves.map((move) => (
            <button
              key={move.choice}
              type="button"
              disabled={move.disabled || busy}
              onClick={() => play(move.choice)}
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
              disabled={!member.switchChoice || busy}
              onClick={() => member.switchChoice && play(member.switchChoice)}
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
              disabled={state.resources[ball] < 1 || !enemySpecies || busy}
              onClick={() => throwBall(ball)}
            >
              <img
                src={itemSpriteUrl(BALL_ITEMS[ball])}
                alt=""
                width={30}
                height={30}
                className="size-5"
              />
              {ball === "pokeball" ? "Poké Ball" : "Super Ball"} (
              {formatAmount(state.resources[ball])}) ·{" "}
              {enemySpecies
                ? Math.round(battleCaptureChance(enemySpecies, ball, enemyHp, boss) * 100)
                : 0}{" "}
              %
            </Button>
          ))}
          {!boss && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => apply(module.fleeBattle(state, dex))}
            >
              Fuir
            </Button>
          )}
        </div>
      )}

      {story.length > 0 && (
        <ol className="flex max-h-40 flex-col gap-0.5 overflow-y-auto rounded-lg bg-muted px-3 py-2 text-sm">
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

const OUTCOME_TEXT: Record<FinishedBattle["outcome"], string> = {
  won: "Victoire !",
  lost: "L'équipe est vaincue…",
  captured: "Capturé !",
};

/** Fin de combat : on joue le dernier tour (ou la capture), puis on rend la main. */
export function FinishedBattlePanel({
  finished,
  onClose,
}: {
  finished: FinishedBattle;
  onClose: () => void;
}) {
  const { data: moveNames = {} } = useQuery(foyerMoveNamesOptions());
  const { scene, animating } = useBattleScene(finished.view, finished.from, moveNames);
  const captured = finished.outcome === "captured";
  const shown = {
    ...scene,
    message: animating ? scene.message : OUTCOME_TEXT[finished.outcome],
  };
  return (
    <section
      aria-label="Fin du combat"
      className="flex flex-col gap-3 rounded-xl border-2 border-primary bg-card p-4"
    >
      <BattleStage
        view={finished.view}
        scene={
          captured
            ? { ...shown, enemy: shown.enemy ? { ...shown.enemy, fainted: true } : null }
            : shown
        }
        region={finished.region}
        kind={finished.kind}
        throwing={captured && finished.ball ? { ball: finished.ball, caught: true, id: 0 } : null}
      />
      <div className="flex justify-end">
        <Button disabled={animating} onClick={onClose}>
          Continuer
        </Button>
      </div>
    </section>
  );
}
