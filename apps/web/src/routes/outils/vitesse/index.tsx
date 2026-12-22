import { Button } from "@pokedata/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pokedata/ui/components/table";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";

import {
  Section,
  SectionAction,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { Chip } from "@/features/pokedex/pokemon-filters";
import { pokedexReferenceOptions, pokedexVarietiesOptions } from "@/features/pokedex/queries";
import { PokemonNameLink } from "@/features/tools/pokemon-name-link";
import { toolSearchSchema } from "@/features/tools/selection";
import { useSelection } from "@/features/tools/use-selection";
import { LEVELS, speedProfiles, speedTiers, type Level } from "@/features/tools/speed";
import { ToolPage } from "@/features/tools/tool-page";

const MAX_POKEMON = 6;
/** Paliers ajoutés à chaque fois, sur une centaine. */
const TIER_PAGE = 25;
/** Au-delà, un palier ne nomme plus ses Pokémon, il les compte. */
const NAMES_PER_TIER = 8;

const searchSchema = toolSearchSchema.extend({
  niveau: z.coerce
    .number()
    .pipe(z.union([z.literal(LEVELS[0]), z.literal(LEVELS[1])]))
    .optional()
    .catch(undefined),
});

export const Route = createFileRoute("/outils/vitesse/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, deps }) => {
    const scope = { locale: "fr" as const, generationId: deps.gen };
    await Promise.all([
      context.queryClient.ensureQueryData(pokedexVarietiesOptions(scope)),
      context.queryClient.ensureQueryData(pokedexReferenceOptions(scope)),
    ]);
  },
  head: () => ({ meta: [{ title: "Comparateur de vitesse · Pokedata" }] }),
  component: Page,
});

type Entry = ReturnType<typeof useSelection>["entries"][number];

const total = (entry: Entry) => Object.values(entry.stats).reduce((sum, value) => sum + value, 0);

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { gen, niveau: level = 50 } = search;
  const selection = useSelection(search, MAX_POKEMON);
  const { entries, members } = selection;

  const tiers = useMemo(
    () =>
      speedTiers(entries).map((tier) => ({
        ...tier,
        // Les plus forts d'abord : ce sont eux qu'on croise en combat.
        pokemon: [...tier.pokemon].sort((a, b) => total(b) - total(a)),
      })),
    [entries],
  );
  const [limit, setLimit] = useState(TIER_PAGE);

  const update = (patch: Partial<typeof search>) =>
    void navigate({
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });

  return (
    <ToolPage
      title="Comparateur de vitesse"
      description="Choisissez des Pokémon pour savoir lequel agit en premier, selon ce qu’on investit dans sa Vitesse."
      gen={gen}
      size={MAX_POKEMON}
      selection={selection}
      onChange={update}
    >
      <Section id="comparaison">
        <SectionHeader>
          <SectionTitle>Vos Pokémon</SectionTitle>
          <SectionDescription>Du plus rapide au plus lent, au niveau {level}.</SectionDescription>
          <SectionAction>
            <div className="flex gap-1.5">
              {LEVELS.map((entry) => (
                <Chip
                  key={entry}
                  pressed={entry === level}
                  onClick={() => update({ niveau: entry })}
                >
                  Niv. {entry}
                </Chip>
              ))}
            </div>
          </SectionAction>
        </SectionHeader>
        <SectionContent>
          {members.length ? (
            <SpeedTable
              gen={gen}
              level={level}
              rows={[...members]
                .sort((a, b) => (b.stats.speed ?? 0) - (a.stats.speed ?? 0))
                .map((member) => ({ base: member.stats.speed ?? 0, pokemon: [member] }))}
            />
          ) : (
            <SectionEmpty>Ajoutez un Pokémon pour voir ses vitesses.</SectionEmpty>
          )}
        </SectionContent>
      </Section>

      <Section id="echelle">
        <SectionHeader>
          <SectionTitle>Échelle de vitesse</SectionTitle>
          <SectionDescription>
            Tous les Pokémon de la génération {gen}, par Vitesse de base. À égalité, le jeu tire au
            sort qui commence.
          </SectionDescription>
        </SectionHeader>
        <SectionContent>
          <div className="flex flex-col items-start gap-4">
            <SpeedTable
              gen={gen}
              level={level}
              rows={tiers.slice(0, limit)}
              selected={new Set(members.map((member) => member.stats.speed))}
            />
            {tiers.length > limit ? (
              <Button variant="outline" onClick={() => setLimit(limit + TIER_PAGE)}>
                Afficher les paliers plus lents
              </Button>
            ) : null}
          </div>
        </SectionContent>
      </Section>
    </ToolPage>
  );
}

/** Une ligne par Vitesse de base, une colonne par investissement. */
function SpeedTable({
  rows,
  gen,
  level,
  selected,
}: {
  rows: { base: number; pokemon: Entry[] }[];
  gen: number;
  level: Level;
  /** Vitesses de base à mettre en évidence. */
  selected?: Set<number | undefined>;
}) {
  const columns = speedProfiles(0, gen, level);

  return (
    <Table className="min-w-[48rem]">
      <TableHeader>
        <TableRow>
          <TableHead>Pokémon</TableHead>
          <TableHead className="text-right">Base</TableHead>
          {columns.map((column) => (
            <TableHead key={column.id} className="text-right" title={column.hint}>
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ base, pokemon }, index) => (
          <TableRow
            key={`${base}-${index}`}
            data-state={selected?.has(base) ? "selected" : undefined}
          >
            <TableCell className="whitespace-normal">
              {pokemon.slice(0, NAMES_PER_TIER).map((entry, position) => (
                <span key={entry.id}>
                  {position ? ", " : null}
                  <PokemonNameLink pokemon={entry} gen={gen} />
                </span>
              ))}
              {pokemon.length > NAMES_PER_TIER ? (
                <span className="text-muted-foreground">
                  {" "}
                  et {pokemon.length - NAMES_PER_TIER} autres
                </span>
              ) : null}
            </TableCell>
            <TableCell variant="numeric">{base}</TableCell>
            {speedProfiles(base, gen, level).map((profile) => (
              <TableCell key={profile.id} variant="numeric">
                {profile.value}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
