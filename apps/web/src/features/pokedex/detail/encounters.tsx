import { Badge } from "@pokedata/ui/components/badge";
import { groupBy } from "@pokedata/api/encounters";
import { Button } from "@pokedata/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { GAME_VERSIONS, VERSION_GROUPS } from "@/features/pokedex/game-version";
import { LAST_ENCOUNTER_GENERATION, UNDOCUMENTED_GAMES } from "@/features/pokedex/generation";
import { Chip } from "@/features/pokedex/pokemon-filters";

type Encounter = ReturnType<typeof usePokemonDetail>["pokemon"]["encounters"][number];

const levels = (min: number, max: number) => (min === max ? `Niv. ${min}` : `Niv. ${min} à ${max}`);

/** « jusqu'à 35 % » quand les zones ou conditions font varier le taux. */
const rate = (rates: (number | null)[]) => {
  const known = rates.filter((value) => value !== null);
  if (!known.length) return null;
  const best = Math.max(...known);
  return new Set(known).size > 1 ? `jusqu’à ${best} %` : `${best} %`;
};

export function EncountersSection() {
  // Le jeu se choisit dans l'en-tête de la fiche ; la version affine dans ce jeu.
  const { pokemon, game, gen } = usePokemonDetail();
  const inGame = pokemon.encounters.filter(
    (entry) => game === null || entry.versionGroupId === game,
  );
  const versions = [...new Set(inGame.map((entry) => entry.versionId))];
  const [picked, setPicked] = useState<number | null>(null);
  const version = picked !== null && versions.includes(picked) ? picked : (versions[0] ?? null);
  const places = [
    ...groupBy(
      inGame.filter((entry) => entry.versionId === version),
      (entry) => entry.locationId,
    ).values(),
  ];

  return (
    <Section id="rencontres">
      <SectionHeader>
        <SectionTitle>Lieux de rencontre</SectionTitle>
        <SectionDescription>
          {places.length
            ? `${places.length} lieu${places.length > 1 ? "x" : ""} dans cette version. Déplier un lieu pour le détail de ses zones.`
            : "Lieux et niveaux connus dans les versions de la génération consultée."}
        </SectionDescription>
      </SectionHeader>
      <SectionContent>
        {places.length ? (
          <div className="flex flex-col gap-4">
            {versions.length > 1 ? (
              <div role="group" aria-label="Filtrer par version" className="flex flex-wrap gap-1.5">
                {versions.map((id) => (
                  <Chip key={id} pressed={id === version} onClick={() => setPicked(id)}>
                    {GAME_VERSIONS[id]?.name ?? `Version ${id}`}
                  </Chip>
                ))}
              </div>
            ) : null}
            <ul className="flex flex-col overflow-hidden rounded-lg border">
              {places.map((areas) => (
                <Place key={areas[0]!.locationId} areas={areas} gen={gen} />
              ))}
            </ul>
          </div>
        ) : (
          <NoEncounters />
        )}
      </SectionContent>
    </Section>
  );
}

/** Trois raisons bien différentes de n'avoir aucun lieu : on dit laquelle. */
function NoEncounters() {
  const { pokemon, gen, game } = usePokemonDetail();
  const latest = pokemon.encounterGenerations.filter((entry) => entry !== gen).at(-1);
  const gameName = game === null ? null : VERSION_GROUPS[game]?.name;

  let reason = `Aucune rencontre dans la nature n’est connue pour ce Pokémon en génération ${gen} : il s’y obtient par évolution, échange, don ou transfert.`;
  if (gen > LAST_ENCOUNTER_GENERATION) {
    reason = `Notre source ne recense pas encore les lieux de rencontre de la génération ${gen}.`;
  } else if (game !== null && UNDOCUMENTED_GAMES.includes(game)) {
    reason = `Notre source ne recense pas les lieux de rencontre de ${gameName}.`;
  } else if (pokemon.encounters.length) {
    reason = `Aucune rencontre dans la nature n’est connue dans ${gameName} ; d’autres jeux de la génération en ont.`;
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <SectionEmpty>{reason}</SectionEmpty>
      {latest ? (
        <Button
          variant="outline"
          nativeButton={false}
          render={
            <Link
              to="/pokedex/$pokemonId"
              params={{ pokemonId: pokemon.identifier }}
              search={(previous) => ({ ...previous, gen: latest, jeu: undefined })}
              resetScroll={false}
            />
          }
        >
          Voir les lieux de la génération {latest}
        </Button>
      ) : null}
    </div>
  );
}

/** Un lieu replié sur une ligne ; déplié, ses zones avec méthode, conditions et taux. */
function Place({ areas, gen }: { areas: Encounter[]; gen: number }) {
  const [first] = areas as [Encounter, ...Encounter[]];
  const zoneCount = new Set(areas.map((entry) => entry.areaId)).size;
  const methods = [...new Set(areas.flatMap((entry) => entry.method ?? []))];
  const placeRate = rate(areas.map((entry) => entry.rate));

  return (
    <li className="border-b last:border-b-0">
      <details className="group">
        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto_auto] [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate font-medium">{first.location ?? "Lieu inconnu"}</span>
            {zoneCount > 1 ? (
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {zoneCount} zones
              </span>
            ) : null}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className="size-4 text-muted-foreground transition-transform group-open:rotate-180 @lg:order-last"
          />
          <span className="col-span-full truncate text-sm text-muted-foreground @lg:col-span-1">
            {methods.join(" · ")}
          </span>
          <span className="font-mono text-xs tabular-nums @lg:text-right">{placeRate}</span>
          <span className="font-mono text-xs tabular-nums @lg:text-right">
            {levels(
              Math.min(...areas.map((entry) => entry.minLevel)),
              Math.max(...areas.map((entry) => entry.maxLevel)),
            )}
          </span>
        </summary>
        <ul className="flex flex-col gap-3 border-t border-dashed bg-muted/20 px-4 py-3">
          {areas.map((entry) => (
            <li
              key={`${entry.areaId}-${entry.method}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1.5 @lg:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium">{entry.area}</span>
                {entry.method ? (
                  <span className="text-xs text-muted-foreground">{entry.method}</span>
                ) : null}
              </span>
              <span className="font-mono text-xs tabular-nums @lg:text-right">
                {entry.rate !== null ? `${entry.rate} %` : "—"}
              </span>
              <span className="font-mono text-xs tabular-nums @lg:text-right">
                {levels(entry.minLevel, entry.maxLevel)}
              </span>
              {entry.conditions.length ? (
                <span className="col-span-full flex flex-wrap gap-1">
                  {entry.conditions.map((condition) => (
                    <Badge key={condition} variant="outline">
                      {condition}
                    </Badge>
                  ))}
                </span>
              ) : null}
            </li>
          ))}
          <li>
            <Badge
              variant="outline"
              render={
                <Link
                  to="/encyclopedie/lieux/$lieuId"
                  params={{ lieuId: first.locationIdentifier }}
                  search={{ gen, version: first.versionId }}
                />
              }
            >
              Tous les Pokémon de ce lieu
            </Badge>
          </li>
        </ul>
      </details>
    </li>
  );
}
