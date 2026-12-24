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
 * `null` tant que la colonne n'est pas mesurée : sur le serveur et au premier rendu.
 */
export function useGridLanes(
  viewport: HTMLElement | null,
  minItemWidth: number,
  maxLanes = Infinity,
) {
  const [lanes, setLanes] = useState<number | null>(null);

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
 * Garde la ligne ouverte en vue : à l'arrivée sur une fiche par son lien, puis chaque fois
 * que `layout` change. La place d'une ligne dépend du nombre de cartes par ligne, qui n'est
 * connu qu'une fois la colonne mesurée et change quand elle se resserre à côté d'une fiche.
 * Ouvrir une autre ligne ne déplace pas la liste.
 */
export function useCenteredSelection({
  virtualizer,
  viewport,
  selectedIndex,
  layout,
}: {
  virtualizer: Virtualizer<HTMLDivElement, Element>;
  viewport: HTMLElement | null;
  /** `-1` si aucune fiche n'est ouverte. */
  selectedIndex: number;
  /** Tout ce qui déplace les lignes : cartes par ligne, hauteur des cartes, génération. */
  layout: string;
}) {
  useEffect(() => {
    if (!viewport || selectedIndex < 0) return;
    virtualizer.scrollToIndex(selectedIndex, { align: "center" });
    // Un clic change `selectedIndex` sans devoir déplacer la liste.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewport, layout]);
}

/**
 * Liste virtualisée d'une colonne, en grille quand `lanes > 1`. En liste, la
 * sélection est l'indicateur glissant de `ColumnList` ; en grille, chaque carte
 * porte la sienne (l'indicateur ne couvre qu'une ligne pleine largeur).
 *
 * `lanes` vaut `null` avant la mesure : les cartes se rangent alors d'elles-mêmes, en CSS,
 * dans la grille que la mesure confirmera. La page servie est déjà la bonne.
 */
export function ColumnGrid({
  virtualizer,
  lanes,
  count,
  size,
  gap,
  selectedIndex,
  minItemWidth = 0,
  grid = lanes === null || lanes > 1,
  renderItem,
}: {
  virtualizer: Virtualizer<HTMLDivElement, Element>;
  lanes: number | null;
  count: number;
  size: "row-lg" | "row-xl";
  /** Espace entre les lignes en mode liste. */
  gap: number;
  selectedIndex: number;
  /** Largeur minimale d'une carte, celle donnée à `useGridLanes` ; ne sert qu'avant la mesure. */
  minItemWidth?: number;
  /** Cartes même sur une seule colonne (cartes compactes, hors des hauteurs de `ColumnList`). */
  grid?: boolean;
  renderItem: (index: number) => ReactNode;
}) {
  if (lanes === null) {
    return (
      <ul
        className="grid grid-cols-[repeat(auto-fill,minmax(var(--item-width),1fr))] gap-2 p-2"
        style={{ "--item-width": `${minItemWidth}px` } as CSSProperties}
      >
        {virtualizer.getVirtualItems().map((row) => (
          <li
            key={row.key}
            aria-setsize={count}
            aria-posinset={row.index + 1}
            className="h-(--row-height) min-w-0"
            style={{ "--row-height": `${row.size}px` } as CSSProperties}
          >
            {renderItem(row.index)}
          </li>
        ))}
      </ul>
    );
  }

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
