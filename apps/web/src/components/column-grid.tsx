import type { Virtualizer } from "@tanstack/react-virtual";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { ColumnList } from "@/components/columns-panel";

/** Marge intérieure de la liste, de chaque côté (`inset-x-2`). */
const LIST_INSET = 8;
/** Espace entre deux cartes d'une même ligne, et entre les lignes de cartes. */
export const GRID_GAP = 8;

/**
 * Nombre de cartes par ligne que tient la liste. Une colonne large (aucune fiche
 * ouverte) devient une grille ; resserrée à côté d'une fiche, elle reste une liste.
 */
export function useGridLanes(
  viewport: HTMLElement | null,
  minItemWidth: number,
  maxLanes = Infinity,
) {
  const [lanes, setLanes] = useState(1);

  useEffect(() => {
    if (!viewport) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const width = entry.contentRect.width - 2 * LIST_INSET;
      const fit = Math.floor((width + GRID_GAP) / (minItemWidth + GRID_GAP));
      setLanes(Math.max(1, Math.min(maxLanes, fit)));
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [viewport, minItemWidth, maxLanes]);

  return lanes;
}

/**
 * Liste virtualisée d'une colonne, en grille quand `lanes > 1`. En liste, la
 * sélection est l'indicateur glissant de `ColumnList` ; en grille, chaque carte
 * porte la sienne (l'indicateur ne couvre qu'une ligne pleine largeur).
 */
export function ColumnGrid({
  virtualizer,
  lanes,
  count,
  size,
  gap,
  selectedIndex,
  grid = lanes > 1,
  renderItem,
}: {
  virtualizer: Virtualizer<HTMLDivElement, Element>;
  lanes: number;
  count: number;
  size: "row-lg" | "row-xl";
  /** Espace entre les lignes en mode liste. */
  gap: number;
  selectedIndex: number;
  /** Cartes même sur une seule colonne (cartes compactes, hors des hauteurs de `ColumnList`). */
  grid?: boolean;
  renderItem: (index: number) => ReactNode;
}) {
  const laneWidth = `((100% - ${2 * LIST_INSET + (lanes - 1) * GRID_GAP}px) / ${lanes})`;

  const list = (
    <ul
      className="relative h-(--list-height)"
      style={{ "--list-height": `${virtualizer.getTotalSize()}px` } as CSSProperties}
    >
      {virtualizer.getVirtualItems().map((row) => (
        <li
          key={row.key}
          aria-setsize={count}
          aria-posinset={row.index + 1}
          className="absolute top-0 left-(--lane-left) h-(--row-height) w-(--lane-width) translate-y-(--row-start)"
          style={
            {
              "--row-height": `${row.size}px`,
              "--row-start": `${row.start}px`,
              "--lane-width": `calc${laneWidth}`,
              "--lane-left": `calc(${LIST_INSET}px + ${row.lane} * (${laneWidth} + ${GRID_GAP}px))`,
            } as CSSProperties
          }
        >
          {renderItem(row.index)}
        </li>
      ))}
    </ul>
  );

  return grid ? (
    list
  ) : (
    <ColumnList size={size} gap={gap} selectedIndex={selectedIndex}>
      {list}
    </ColumnList>
  );
}
