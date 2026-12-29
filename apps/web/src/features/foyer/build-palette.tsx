import {
  FOYER_RANKS,
  KIND_NAMES,
  RESOURCES,
  STRUCTURES,
  buildCost,
  buildProblem,
  canPay,
  copiesOf,
  domainLevel,
  isStructure,
  limitOf,
  plotCost,
  rankFor,
  BUILDINGS,
  SERVICE_BONUS,
  type BuildingId,
  type GameState,
  type StructureId,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@pokedata/ui/components/toggle-group";
import { cn } from "@pokedata/ui/lib/utils";
import {
  Check,
  ChevronLeft,
  Eraser,
  Flower2,
  House,
  LandPlot,
  Lock,
  Move,
  PenLine,
  Pickaxe,
  Route as RouteIcon,
  Sprout,
  Tent,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";

import { BuildingPicture, CostList, formatBonus } from "./foyer-ui";
import type { Tool } from "./scene/domain-scene";

export type BuildCategory =
  | "farming"
  | "home"
  | "production"
  | "leisure"
  | "decor"
  | "paths"
  | "land";
type Buildable = BuildingId | StructureId;

const CATEGORIES: readonly { id: BuildCategory; name: string; icon: LucideIcon }[] = [
  { id: "home", name: "Abris", icon: House },
  { id: "farming", name: "Cultures", icon: Sprout },
  { id: "production", name: "Production", icon: Pickaxe },
  { id: "leisure", name: "Loisirs", icon: Tent },
  { id: "decor", name: "Décor", icon: Flower2 },
  { id: "paths", name: "Chemins", icon: RouteIcon },
  { id: "land", name: "Terrain", icon: LandPlot },
];

const KINDS: Readonly<
  Record<"farming" | "home" | "production" | "leisure" | "decor", readonly Buildable[]>
> = {
  farming: ["garden", "cistern"],
  home: ["leafhome", "stonehome", "sandhome", "cityhome"],
  production: [
    "storehouse",
    "kitchen",
    "orchard",
    "spring",
    "quarry",
    "forge",
    "generator",
    "spinnery",
    "lab",
  ],
  leisure: ["campfire", "playground", "bath"],
  decor: [
    "flowerbed",
    "hedge",
    "birdhouse",
    "pinwheel",
    "bench",
    "lamp",
    "tree",
    "statue",
    "fountain",
  ],
};

/** Ce que fait une construction, en une phrase. */
function describe(kind: Buildable): string {
  if (isStructure(kind)) {
    const { description, beauty } = STRUCTURES[kind];
    return beauty
      ? `${description} +${beauty.points} de cadre jusqu'à ${beauty.range} tuiles.`
      : description;
  }
  return `Produit : ${RESOURCES[BUILDINGS[kind].produces].name.toLowerCase()}.`;
}

/** L'outil par défaut d'une rubrique, tant qu'on n'y a rien choisi. */
export const toolFor = (category: BuildCategory): Tool =>
  category === "paths"
    ? { id: "path", mode: "draw" }
    : category === "land"
      ? { id: "land" }
      : { id: "move" };

function BuildItem({
  kind,
  state,
  active,
  onPick,
}: {
  kind: Buildable;
  state: GameState;
  active: boolean;
  onPick: () => void;
}) {
  const cost = buildCost(state, kind);
  const locked = state.rank < rankFor(kind);
  const problem = buildProblem(state, kind);
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={!!problem || !canPay(state, cost)}
      onClick={onPick}
      title={problem ?? describe(kind)}
      className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-transparent bg-muted/60 py-2 pr-4 pl-2 text-left outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring disabled:hover:border-transparent aria-pressed:border-foreground aria-pressed:bg-accent"
    >
      <BuildingPicture kind={kind} className={cn("size-13", locked && "opacity-35 grayscale")} />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium whitespace-nowrap">
          {KIND_NAMES[kind]}{" "}
          {!locked && (
            <span className="text-xs font-normal text-muted-foreground tabular-nums">
              {copiesOf(state, kind)}/{limitOf(state, kind)}
            </span>
          )}
        </span>
        {locked ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lock aria-hidden="true" className="size-3.5" />
            {FOYER_RANKS[rankFor(kind) - 1]!.name}
          </span>
        ) : (
          <CostList cost={cost} state={state} compact />
        )}
      </span>
    </button>
  );
}

/**
 * La palette de construction, posée au bas de la carte : une rubrique, un objet, un clic
 * sur la carte. La phrase du haut dit toujours ce que fera ce clic.
 */
export function BuildPalette({
  state,
  category,
  tool,
  onCategory,
  onTool,
  onClose,
  onHeight,
}: {
  state: GameState;
  category: BuildCategory;
  tool: Tool;
  onCategory: (category: BuildCategory) => void;
  onTool: (tool: Tool) => void;
  onClose: () => void;
  onHeight: (height: number) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const palette = ref.current;
    if (!palette) return;
    const observer = new ResizeObserver(() => onHeight(palette.offsetHeight + 12));
    observer.observe(palette);
    return () => observer.disconnect();
  }, [onHeight]);
  const shortHint =
    tool.id === "path"
      ? tool.mode === "draw"
        ? "Trace un chemin."
        : "Efface un chemin."
      : tool.id === "land"
        ? "Choisis une parcelle."
        : tool.id === "demolish"
          ? "Choisis quoi démolir."
          : "Choisis ou déplace un bâtiment.";
  const hint =
    tool.id === "place"
      ? `${KIND_NAMES[tool.kind]} : ${describe(tool.kind as Buildable)} Clique sur la carte pour poser.`
      : tool.id === "path"
        ? tool.mode === "draw"
          ? `Glisse sur l'herbe pour tracer, c'est gratuit. Un bâtiment relié au Centre Pokémon ou à un entrepôt produit ${formatBonus(SERVICE_BONUS)}.`
          : "Glisse sur un chemin pour l'effacer."
        : tool.id === "land"
          ? "Clique une parcelle voisine pour l'acheter. Le domaine gagne un niveau à chaque fois."
          : tool.id === "demolish"
            ? "Clique une construction pour la démolir : la moitié de son prix est rendue."
            : "Choisis une construction, ou glisse un bâtiment pour le déplacer.";
  return (
    <section
      ref={ref}
      aria-label="Construire"
      className="absolute inset-x-2 bottom-2 flex flex-col gap-2 rounded-3xl bg-card p-3 elevated sm:inset-x-3 sm:bottom-3"
    >
      {tool.id === "place" && (
        <div className="flex items-center gap-2 sm:hidden">
          <Button
            size="icon-sm"
            variant="outline"
            aria-label="Revenir aux constructions"
            onClick={() => onTool({ id: "move" })}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <BuildingPicture kind={tool.kind} className="size-10" />
          <p aria-live="polite" className="text-sm">
            <strong>{KIND_NAMES[tool.kind]}</strong>
            <span className="block text-xs text-muted-foreground">Touche une case libre.</span>
          </p>
        </div>
      )}
      <div
        className={cn("flex flex-wrap items-center gap-2", tool.id === "place" && "max-sm:hidden")}
      >
        <ToggleGroup
          aria-label="Rubrique"
          size="sm"
          className="max-sm:basis-full"
          value={[category]}
          onValueChange={([next]) => next && onCategory(next as BuildCategory)}
        >
          {CATEGORIES.map(({ id, name, icon: Icon }) => (
            <ToggleGroupItem key={id} value={id} title={name}>
              <Icon aria-hidden="true" data-icon="inline-start" />
              <span className="max-md:sr-only">{name}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span className="flex items-center gap-1.5 max-sm:order-2 sm:ml-auto">
          <Button
            size="icon-sm"
            variant={tool.id === "move" ? "secondary" : "ghost"}
            aria-label="Déplacer un bâtiment"
            aria-pressed={tool.id === "move"}
            title="Déplacer"
            onClick={() => onTool({ id: "move" })}
          >
            <Move aria-hidden="true" />
          </Button>
          <Button
            size="icon-sm"
            variant={tool.id === "demolish" ? "destructive" : "ghost"}
            aria-label="Démolir une construction"
            aria-pressed={tool.id === "demolish"}
            title="Démolir"
            onClick={() => onTool(tool.id === "demolish" ? { id: "move" } : { id: "demolish" })}
          >
            <Trash2 aria-hidden="true" />
          </Button>
          <Button size="sm" onClick={onClose}>
            <Check aria-hidden="true" data-icon="inline-start" />
            <span className="max-sm:sr-only">Terminer</span>
          </Button>
        </span>
        <p
          aria-live="polite"
          className="text-sm text-muted-foreground max-sm:order-1 max-sm:min-w-0 max-sm:flex-1 sm:basis-full"
        >
          <span className="max-sm:hidden">{hint}</span>
          <span className="sm:hidden">{shortHint}</span>
        </p>
      </div>
      {category === "paths" ? (
        <ToggleGroup
          aria-label="Outil de chemin"
          variant="outline"
          size="sm"
          value={tool.id === "path" ? [tool.mode] : []}
          onValueChange={([mode]) => mode && onTool({ id: "path", mode: mode as "draw" | "erase" })}
        >
          <ToggleGroupItem value="draw">
            <PenLine aria-hidden="true" data-icon="inline-start" />
            Tracer
          </ToggleGroupItem>
          <ToggleGroupItem value="erase">
            <Eraser aria-hidden="true" data-icon="inline-start" />
            Effacer
          </ToggleGroupItem>
        </ToggleGroup>
      ) : category === "land" ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span>
            Domaine de niveau <strong className="tabular-nums">{domainLevel(state)}</strong>
          </span>
          <span className="flex items-center gap-2">
            Prochaine parcelle
            <CostList cost={plotCost(state)} state={state} />
          </span>
        </div>
      ) : (
        <div
          className={cn("flex gap-2 overflow-x-auto pb-1", tool.id === "place" && "max-sm:hidden")}
        >
          {KINDS[category].map((kind) => (
            <BuildItem
              key={kind}
              kind={kind}
              state={state}
              active={tool.id === "place" && tool.kind === kind}
              onPick={() =>
                onTool(
                  tool.id === "place" && tool.kind === kind
                    ? { id: "move" }
                    : { id: "place", kind },
                )
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
