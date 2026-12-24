import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@pokedata/ui/components/select";
import { Gamepad2Icon } from "lucide-react";

import { PLAYABLE_GAMES, usePlayedGame } from "@/features/played-game/played-game";
import { useChooseGame } from "@/features/played-game/use-choose-game";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";

const NO_GAME = 0;
const GROUPS = [...PLAYABLE_GAMES].reverse();
const ITEMS = [
  { value: NO_GAME, label: "Choisir mon jeu" },
  ...GROUPS.flatMap(({ games }) =>
    games.map((id) => ({ value: id, label: VERSION_GROUPS[id]?.name ?? `Jeu ${id}` })),
  ),
];

/** « Ma partie », en champ dans une page ; l'en-tête du site en porte le menu. */
export function GameSelect({ className }: { className?: string }) {
  const played = usePlayedGame();
  const choose = useChooseGame();

  return (
    <Select
      items={ITEMS}
      value={played?.id ?? NO_GAME}
      onValueChange={(value) => void choose(value || null)}
    >
      <SelectTrigger aria-label="Ma partie" className={className}>
        <Gamepad2Icon aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="end" className="w-auto min-w-64">
        <SelectGroup>
          <SelectItem value={NO_GAME}>Aucun jeu en particulier</SelectItem>
        </SelectGroup>
        {GROUPS.map(({ generation, games }) => (
          <SelectGroup key={generation}>
            <SelectLabel>Génération {generation}</SelectLabel>
            {games.map((id) => (
              <SelectItem key={id} value={id}>
                {VERSION_GROUPS[id]?.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
