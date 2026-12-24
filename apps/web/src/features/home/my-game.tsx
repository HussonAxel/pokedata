import { Button } from "@pokedata/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import type { CSSProperties } from "react";

import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { useCollection } from "@/features/collection/use-collection";
import { GameSelect } from "@/features/played-game/game-select";
import { PLAYABLE_GAMES, usePlayedGame, type PlayedGame } from "@/features/played-game/played-game";
import { useChooseGame } from "@/features/played-game/use-choose-game";
import { GAME_VERSIONS, VERSION_GROUPS } from "@/features/pokedex/game-version";
import { regionalDexDetailOptions, regionalDexListOptions } from "@/features/pokedex/queries";

/** « Ma partie » : le jeu choisi, où en est son Pokédex, et les pages utiles pendant qu'on joue. */
export function MyGame() {
  const played = usePlayedGame();

  return (
    <Section id="ma-partie">
      <SectionHeader>
        <SectionTitle>Ma partie</SectionTitle>
        <SectionDescription>
          {played
            ? `Tout le site suit ${VERSION_GROUPS[played.id]?.name} : Pokédex, attaques, talents et lieux.`
            : "Dites à quoi vous jouez : le Pokédex, les attaques et les lieux s’y adaptent."}
        </SectionDescription>
      </SectionHeader>
      <SectionContent>
        <div className="flex flex-col gap-5">
          {played ? <GameProgress played={played} /> : <RecentGames />}
          <GameSelect className="w-full justify-start [&>svg:last-child]:ml-auto" />
          <div className="flex flex-wrap gap-2">
            <Button nativeButton={false} render={<Link to="/collection" />}>
              {played ? "Continuer la collection" : "Suivre ma collection"}
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
            {played ? (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link to="/encyclopedie/lieux" search={{ gen: played.generation }} />}
              >
                Lieux de capture
              </Button>
            ) : null}
          </div>
        </div>
      </SectionContent>
    </Section>
  );
}

/** Jeux proposés d'un clic ; les plus anciens sont dans le menu. */
const RECENT_GAMES = PLAYABLE_GAMES.slice(-3)
  .flatMap(({ games }) => games)
  .reverse();

function RecentGames() {
  const choose = useChooseGame();

  return (
    <ul className="flex flex-wrap gap-2">
      {RECENT_GAMES.map((id) => {
        const game = VERSION_GROUPS[id];
        return game ? (
          <li key={id}>
            <Button variant="outline" size="sm" onClick={() => void choose(id)}>
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full game-dot"
                style={{ "--game": GAME_VERSIONS[game.versionId]?.color } as CSSProperties}
              />
              {game.name}
            </Button>
          </li>
        ) : null;
      })}
    </ul>
  );
}

function GameProgress({ played }: { played: PlayedGame }) {
  const { data: list } = useQuery(regionalDexListOptions());
  const dex = list?.entries.find((entry) => entry.versionGroupIds.includes(played.id));
  const { data } = useQuery({
    ...regionalDexDetailOptions(dex?.identifier ?? ""),
    enabled: dex !== undefined,
  });
  const { caught, ready } = useCollection(played.id);
  if (!data) return null;

  const total = data.entries.length;
  const count = data.entries.filter((entry) => caught.has(entry.pokemonId)).length;

  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-baseline gap-2">
        <span className="text-4xl leading-none display tabular-nums">{ready ? count : "–"}</span>
        <span className="text-muted-foreground">
          / {total} dans le Pokédex de {data.name}
        </span>
      </p>
      <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full w-(--progress) rounded-full bg-success"
          style={{ "--progress": `${ready ? (count / total) * 100 : 0}%` } as CSSProperties}
        />
      </div>
    </div>
  );
}
