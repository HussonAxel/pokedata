import type { ComponentType } from "react";

import { CustomDexLocationColumn, CustomDexPokemonColumn } from "@/features/custom-dex/columns";
import {
  ItemColumn,
  LocationColumn,
  MechanicColumn,
  MoveColumn,
  TalentColumn,
} from "@/features/encyclopedia/columns";
import { PokemonPager } from "@/features/pokedex/detail/pokemon-hero";
import { PokemonColumn } from "@/features/pokedex/pokemon-column";
import { RegionalDexColumn } from "@/features/pokedex/regional-dex-column";

type ItemsColumnProps = { mobile: boolean; className?: string; onSelect?: () => void };

/**
 * Troisième colonne d'une page : la liste d'éléments dont chaque ligne ouvre un
 * détail. Une route la réclame via `staticData.itemsColumn`.
 */
export const ITEMS_COLUMNS = {
  pokemon: {
    Column: PokemonColumn,
    label: "Pokédex national",
    pickLabel: "Changer de Pokémon",
    // Remplace le libellé de la barre au-dessus de la fiche.
    Pager: PokemonPager,
  },
  regionaux: {
    Column: RegionalDexColumn,
    label: "Pokédex régionaux",
    pickLabel: "Changer de Pokédex",
  },
  talents: { Column: TalentColumn, label: "Talents", pickLabel: "Changer de talent" },
  attaques: { Column: MoveColumn, label: "Attaques", pickLabel: "Changer d’attaque" },
  objets: { Column: ItemColumn, label: "Objets", pickLabel: "Changer d’objet" },
  lieux: { Column: LocationColumn, label: "Lieux", pickLabel: "Changer de lieu" },
  mecaniques: {
    Column: MechanicColumn,
    label: "Mécaniques",
    pickLabel: "Changer de mécanique",
  },
  dexCustom: {
    Column: CustomDexPokemonColumn,
    label: "Dex custom",
    pickLabel: "Changer de Pokémon",
  },
  dexCustomLieux: {
    Column: CustomDexLocationColumn,
    label: "Lieux de capture",
    pickLabel: "Changer de lieu",
  },
} satisfies Record<
  string,
  {
    Column: ComponentType<ItemsColumnProps>;
    label: string;
    pickLabel: string;
    Pager?: ComponentType;
  }
>;

export type ItemsColumnId = keyof typeof ITEMS_COLUMNS;
