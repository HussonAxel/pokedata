import { Button } from "@pokedata/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@pokedata/ui/components/dropdown-menu";
import { Gamepad2Icon } from "lucide-react";

import { PLAYABLE_GAMES, usePlayedGame } from "@/features/played-game/played-game";
import { useChooseGame } from "@/features/played-game/use-choose-game";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";

const NO_GAME = 0;

/**
 * « Ma partie » : le jeu choisi une fois, que tout le site prend ensuite par défaut.
 * Une adresse qui précise une génération garde la main, pour qu'un lien partagé montre
 * la même chose à tout le monde.
 */
export function PlayedGameMenu() {
  const choose = useChooseGame();
  const played = usePlayedGame();
  const selected = played?.id ?? NO_GAME;
  const game = VERSION_GROUPS[selected];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant={game ? "secondary" : "ghost"}
            size="sm"
            aria-label={game ? `Ma partie : ${game.name}` : "Choisir ma partie"}
            title={game ? `Ma partie : ${game.name}` : "Choisir ma partie"}
          />
        }
      >
        <Gamepad2Icon data-icon="inline-start" />
        <span className="max-w-32 truncate max-md:sr-only">
          {game ? (game.short ?? game.name) : "Ma partie"}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuRadioGroup
          value={selected}
          onValueChange={(value: number) => void choose(value === NO_GAME ? null : value)}
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>Le site s’adapte au jeu choisi</DropdownMenuLabel>
            <DropdownMenuRadioItem value={NO_GAME} closeOnClick>
              Jeux les plus récents
            </DropdownMenuRadioItem>
          </DropdownMenuGroup>
          {[...PLAYABLE_GAMES].reverse().map(({ generation, games }) => (
            <DropdownMenuGroup key={generation}>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Génération {generation}</DropdownMenuLabel>
              {games.map((id) => (
                <DropdownMenuRadioItem key={id} value={id} closeOnClick>
                  {VERSION_GROUPS[id]?.name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuGroup>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
