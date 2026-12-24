import { Item } from "@pokedata/ui/components/item";
import { ScrollArea } from "@pokedata/ui/components/scroll-area";
import { cn } from "@pokedata/ui/lib/utils";
import { ChevronRightIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from "react";

import { SPRING_LAYOUT } from "@/lib/ease";

/**
 * `page` : la liste est la page, sur toute la largeur. `side` : volet à côté d'une fiche, à
 * partir de `xl` ; en dessous, la fiche prend toute la place.
 */
export type ListLayout = "page" | "side";

/** Liste d'éléments, seule sur sa page ou rangée à côté de la fiche ouverte. */
export function Column({
  layout,
  className,
  ...props
}: ComponentProps<"section"> & { layout: ListLayout }) {
  return (
    <section
      data-slot="column"
      data-layout={layout}
      id={layout === "side" ? "items-list" : undefined}
      className={cn(
        "group/column @container min-h-0 min-w-0 flex-col",
        layout === "page"
          ? "mx-auto flex w-full max-w-7xl flex-1 px-1 sm:px-3"
          : "my-2 ml-5 hidden w-88 shrink-0 animate-in overflow-hidden rounded-3xl bg-card elevated duration-200 fade-in-0 slide-in-from-left-2 motion-reduce:animate-none xl:flex",
        className,
      )}
      {...props}
    />
  );
}

export function ColumnHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="column-header"
      className={cn(
        "flex shrink-0 items-center gap-2 p-2 group-data-[layout=side]/column:border-b group-data-[layout=side]/column:p-3",
        className,
      )}
      {...props}
    />
  );
}

export function ColumnBody({ className, children, ...props }: ComponentProps<typeof ScrollArea>) {
  return (
    <ScrollArea className={cn("min-h-0 flex-1", className)} {...props}>
      {children}
    </ScrollArea>
  );
}

/** Hauteur de chaque taille de ligne (voir les variantes `row` dans `item.tsx`). */
const ROW_HEIGHT = { row: 44, "row-lg": 56, "row-xl": 80 } as const;

type RowSize = keyof typeof ROW_HEIGHT;

/** Vrai sous un `ColumnList` : le surlignage est alors porté par l'indicateur partagé. */
const ColumnListContext = createContext(false);

/**
 * Liste de lignes de même taille avec un indicateur de sélection unique qui
 * glisse d'une ligne à l'autre. Les hauteurs étant fixes, sa position se
 * calcule sans mesure du DOM, donc fonctionne aussi pour les lignes que
 * `content-visibility` ne met pas en page. À placer autour du `nav`/`ul` des lignes.
 */
export function ColumnList({
  selectedIndex,
  size = "row",
  gap = 0,
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  /** Index de la ligne sélectionnée ; `-1` s'il n'y en a pas. */
  selectedIndex: number;
  size?: RowSize;
  /** Espacement entre les lignes, y compris virtualisées. */
  gap?: number;
}) {
  const reduceMotion = useReducedMotion();
  const height = ROW_HEIGHT[size];
  const visible = selectedIndex >= 0;
  // Sans sélection précédente, l'indicateur apparaît sur place plutôt que de descendre depuis le haut.
  // Le ref est mis à jour après le rendu : le muter pendant le rendu fausserait `jump` en mode strict.
  const hadSelection = useRef(visible);
  const jump = reduceMotion || !hadSelection.current;
  useEffect(() => {
    hadSelection.current = visible;
  }, [visible]);

  return (
    <ColumnListContext.Provider value>
      <div data-slot="column-list" className={cn("relative", className)} {...props}>
        <motion.span
          aria-hidden="true"
          initial={false}
          animate={{ y: Math.max(selectedIndex, 0) * (height + gap), opacity: visible ? 1 : 0 }}
          transition={jump ? { duration: 0 } : SPRING_LAYOUT}
          style={{ "--row-height": `${height}px` } as CSSProperties}
          className={cn(
            "pointer-events-none absolute inset-x-2 top-2 h-(--row-height) rounded-xl bg-foreground",
            size === "row-xl" && "rounded-2xl",
          )}
        />
        {children}
      </div>
    </ColumnListContext.Provider>
  );
}

/** Ligne d'une liste ; l'élément sélectionné s'inverse. */
export function ColumnItem({
  selected = false,
  card = false,
  // Une carte est cliquable d'elle-même : le chevron ne ferait que prendre de la place.
  chevron = !card,
  className,
  children,
  ...props
}: ComponentProps<typeof Item> & {
  selected?: boolean;
  chevron?: boolean;
  /** Carte détourée, pour une liste affichée en grille. */
  card?: boolean;
}) {
  const inList = useContext(ColumnListContext);

  return (
    <Item
      variant={card ? "column-card" : inList ? "column-indicator" : "column"}
      // Chaque ligne ouvre une page : son de navigation (cuelume).
      data-cuelume-navigate=""
      size="row"
      data-selected={selected || undefined}
      aria-current={selected ? "true" : undefined}
      className={className}
      {...props}
    >
      {children}
      {chevron ? (
        <>
          <ChevronRightIcon
            aria-hidden="true"
            className="ml-auto size-4 shrink-0 opacity-50 group-data-selected/item:hidden"
          />
          {/* Ligne sélectionnée : un point corail remplace le chevron. */}
          <span
            aria-hidden="true"
            className="mr-1 ml-auto hidden size-1.5 shrink-0 rounded-full bg-signal group-data-selected/item:block"
          />
        </>
      ) : null}
    </Item>
  );
}

export function ColumnEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="m-auto max-w-56 p-6 text-center text-sm text-balance text-muted-foreground">
      {children}
    </p>
  );
}
