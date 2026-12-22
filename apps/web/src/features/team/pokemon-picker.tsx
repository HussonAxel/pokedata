import { EntryPicker } from "@/components/entry-picker";
import { formatDexNumber } from "@/features/pokedex/dex-number";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";

type PickerEntry = { id: number; name: string; englishName: string | null; dexNumber: number };

const describe = (entry: PickerEntry) => `N° ${formatDexNumber(entry.dexNumber)}`;

/** Choisir un Pokémon dans une fenêtre, par nom ou numéro. */
export function PokemonPicker<T extends PickerEntry>({
  entries,
  onPick,
}: {
  entries: T[];
  onPick: (entry: T) => void;
}) {
  return (
    <EntryPicker
      entries={entries}
      label="Ajouter un Pokémon"
      hint="Recherchez par nom ou par numéro du Pokédex."
      describe={describe}
      renderMedia={(entry) => <PokemonSprite pokemonId={entry.id} />}
      onPick={onPick}
    />
  );
}
