import { Button } from "@pokedata/ui/components/button";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import type { CSSProperties } from "react";

import {
  Section,
  SectionAction,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { catalogFeaturedOptions, catalogStatsOptions } from "@/features/encyclopedia/queries";
import {
  PLAYABLE_GAMES,
  parsePlayedGame,
  usePlayedGame,
  writePlayedGame,
} from "@/features/played-game/played-game";
import { GAME_VERSIONS, VERSION_GROUPS } from "@/features/pokedex/game-version";
import { LATEST_GENERATION } from "@/features/pokedex/generation";

const GENERATIONS_DESC = [...PLAYABLE_GAMES].reverse();

/**
 * Accès par jeu depuis l'accueil : configure « Ma partie » d'un clic et propose
 * les entrées principales (Pokédex, attaques, lieux, table des types) à cette époque.
 */
export function GameAccessSection() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const played = usePlayedGame();
  const activeGame = played ? VERSION_GROUPS[played.id] : undefined;

  const choose = async (nextId: number | null) => {
    const nextGen =
      nextId === null
        ? LATEST_GENERATION
        : (parsePlayedGame(String(nextId))?.generation ?? LATEST_GENERATION);
    const scope = { locale: "fr" as const, generationId: nextGen };
    await Promise.all([
      queryClient.ensureQueryData(catalogStatsOptions(scope)),
      queryClient.ensureQueryData(catalogFeaturedOptions(scope)),
    ]);
    writePlayedGame(nextId);
    await router.invalidate();
  };

  return (
    <Section id="acces-par-jeu">
      <SectionHeader>
        <SectionTitle>Accès par jeu</SectionTitle>
        <SectionDescription>
          {activeGame && played
            ? `Partie active : ${activeGame.name} (génération ${played.generation}). Le Pokédex, les attaques, les talents et les lieux s’y adaptent.`
            : "Choisissez votre jeu : tout le site s’adapte à sa génération, ses attaques, ses talents et ses lieux de capture."}
        </SectionDescription>
        {played ? (
          <SectionAction>
            <Button type="button" variant="ghost" size="sm" onClick={() => void choose(null)}>
              Tous les jeux
            </Button>
          </SectionAction>
        ) : null}
      </SectionHeader>
      <SectionContent>
        <div className="flex flex-col gap-4">
          {played ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-dashed pb-4">
              <Button
                size="sm"
                nativeButton={false}
                render={<Link to="/pokedex" search={{ gen: played.generation }} />}
              >
                Pokédex G{played.generation}
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<Link to="/encyclopedie/attaques" search={{ gen: played.generation }} />}
              >
                Attaques
              </Button>
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<Link to="/encyclopedie/lieux" search={{ gen: played.generation }} />}
              >
                Lieux
              </Button>
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<Link to="/encyclopedie/types" search={{ gen: played.generation }} />}
              >
                Table des types
              </Button>
            </div>
          ) : null}

          <ul className="grid gap-3 @lg:grid-cols-2 @4xl:grid-cols-3">
            {GENERATIONS_DESC.map(({ generation, games }) => (
              <li
                key={generation}
                className="flex flex-col gap-2 rounded-lg border border-dashed p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="label-mono text-muted-foreground">Génération {generation}</span>
                  <span className="font-dot text-sm font-black text-muted-foreground tabular-nums">
                    G{generation}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {games.map((id) => {
                    const group = VERSION_GROUPS[id];
                    if (!group) return null;
                    const color = GAME_VERSIONS[group.versionId]?.color;
                    const active = played?.id === id;
                    return (
                      <Button
                        key={id}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        aria-pressed={active}
                        data-cuelume-toggle=""
                        onClick={() => void choose(active ? null : id)}
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full ring-1 ring-border game-dot"
                          style={{ "--game": color } as CSSProperties}
                        />
                        {group.name}
                      </Button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </SectionContent>
    </Section>
  );
}
