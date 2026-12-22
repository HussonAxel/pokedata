import { Button } from "@pokedata/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@pokedata/ui/components/item";
import { XIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { DexNumber } from "@/features/pokedex/dex-number";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { TypeBadge } from "@/features/pokedex/type-badge";
import { PokemonPicker } from "@/features/team/pokemon-picker";

type Member = { id: number; name: string; dexNumber: number; types: string[] };

/** Emplacements à remplir : les Pokémon choisis, puis un bouton tant qu'il reste de la place. */
export function PokemonSlots({
  members,
  size,
  entries,
  onPick,
  onRemove,
}: {
  members: Member[];
  size: number;
  entries: ComponentProps<typeof PokemonPicker>["entries"];
  onPick: (entry: { id: number }) => void;
  onRemove: (slot: number) => void;
}) {
  return (
    // Quatre emplacements tiennent sur une ligne ; les autres tailles sont des multiples de trois.
    <CardGrid className={size === 4 ? "@4xl:grid-cols-4" : undefined}>
      {members.map((member, slot) => (
        <CardGridItem key={`${member.id}-${slot}`}>
          <Item variant="outline" className="h-full flex-nowrap">
            <ItemMedia>
              <PokemonSprite pokemonId={member.id} />
            </ItemMedia>
            <ItemContent className="min-w-0">
              <ItemDescription>
                <DexNumber value={member.dexNumber} />
              </ItemDescription>
              <ItemTitle>{member.name}</ItemTitle>
              <span className="flex gap-1">
                {member.types.map((identifier) => (
                  <TypeBadge key={identifier} identifier={identifier} />
                ))}
              </span>
            </ItemContent>
            <ItemActions>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Retirer ${member.name}`}
                data-cuelume-close=""
                onClick={() => onRemove(slot)}
              >
                <XIcon />
              </Button>
            </ItemActions>
          </Item>
        </CardGridItem>
      ))}
      {members.length < size ? (
        <CardGridItem className="grid min-h-24 place-items-center rounded-lg border border-dashed">
          <PokemonPicker entries={entries} onPick={onPick} />
        </CardGridItem>
      ) : null}
    </CardGrid>
  );
}
