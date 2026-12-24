import type { ComponentType } from "react";

import type { ListLayout } from "@/components/columns-panel";
import { CustomDexLocationColumn, CustomDexPokemonColumn } from "@/features/custom-dex/columns";
import {
  ItemColumn,
  LocationColumn,
  MechanicColumn,
  MoveColumn,
  TalentColumn,
} from "@/features/encyclopedia/columns";
import { PokemonPager } from "@/features/pokedex/detail/pokemon-pager";
import { PokemonColumn } from "@/features/pokedex/pokemon-column";
import { RegionalDexColumn } from "@/features/pokedex/regional-dex-column";

type ItemsColumn = {
  Column: ComponentType<{ layout: ListLayout }>;
  /** Nom de la liste, sur le lien qui y ramène depuis une fiche. */
  label: string;
  /** Adresse de la liste ; ses paramètres sont ceux de la fiche ouverte. */
  to: string;
  /** Fiche précédente et suivante, dans la barre au-dessus de la fiche. */
  Pager?: ComponentType;
  /** Volet fermé à l'ouverture d'une fiche, qui a besoin de toute la largeur. */
  startsClosed?: boolean;
};

/**
 * Listes d'éléments dont chaque ligne ouvre une fiche. Une route réclame la sienne via
 * `staticData.itemsColumn`.
 */
export const ITEMS_COLUMNS = {
  pokemon: {
    Column: PokemonColumn,
    label: "Pokédex",
    to: "/pokedex",
    Pager: PokemonPager,
    startsClosed: true,
  },
  regionaux: { Column: RegionalDexColumn, label: "Pokédex régionaux", to: "/pokedex/regionaux" },
  talents: { Column: TalentColumn, label: "Talents", to: "/encyclopedie/talents" },
  attaques: { Column: MoveColumn, label: "Attaques", to: "/encyclopedie/attaques" },
  objets: { Column: ItemColumn, label: "Objets", to: "/encyclopedie/objets" },
  lieux: { Column: LocationColumn, label: "Lieux", to: "/encyclopedie/lieux" },
  mecaniques: { Column: MechanicColumn, label: "Mécaniques", to: "/encyclopedie/mecaniques" },
  dexCustom: { Column: CustomDexPokemonColumn, label: "Pokédex du jeu", to: "/dex-custom/$dexId" },
  dexCustomLieux: {
    Column: CustomDexLocationColumn,
    label: "Lieux de capture",
    to: "/dex-custom/$dexId/lieux",
  },
} satisfies Record<string, ItemsColumn>;

export type ItemsColumnId = keyof typeof ITEMS_COLUMNS;

export const listStartsOpen = (id: ItemsColumnId) => !("startsClosed" in ITEMS_COLUMNS[id]);
