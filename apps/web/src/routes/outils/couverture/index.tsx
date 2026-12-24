import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { z } from "zod";
import { cn } from "@pokedata/ui/lib/utils";

import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { MULTIPLIER_CLASSES, formatMultiplier } from "@/features/pokedex/multiplier";
import { Chip, FilterSection } from "@/features/pokedex/pokemon-filters";
import {
  pokedexReferenceOptions,
  pokedexTypeChartOptions,
  pokedexVarietiesOptions,
} from "@/features/pokedex/queries";
import { TypeBadge } from "@/features/pokedex/type-badge";
import { TeamAnalysis } from "@/features/team/team-analysis";
import { resistingAll, typeCoverage } from "@/features/tools/coverage";
import { PokemonNameLink } from "@/features/tools/pokemon-name-link";
import { toolSearchSchema } from "@/features/tools/selection";
import { useSelection } from "@/features/tools/use-selection";
import { ToolPage } from "@/features/tools/tool-page";

const TEAM_SIZE = 6;
/** Pokémon nommés parmi ceux qui résistent à tout. */
const MAX_NAMES = 24;

const searchSchema = toolSearchSchema.extend({
  // Types d'attaque en plus de ceux de l'équipe, séparés par une virgule.
  types: z.string().max(200).optional().catch(undefined),
});

export const Route = createFileRoute("/outils/couverture/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, deps }) => {
    const scope = { locale: "fr" as const, generationId: deps.gen };
    await Promise.all([
      context.queryClient.ensureQueryData(pokedexVarietiesOptions(scope)),
      context.queryClient.ensureQueryData(pokedexReferenceOptions(scope)),
      context.queryClient.ensureQueryData(pokedexTypeChartOptions(scope)),
    ]);
  },
  head: () => ({ meta: [{ title: "Couverture des types · Pokedata" }] }),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { gen } = search;
  const selection = useSelection(search, TEAM_SIZE);
  const { entries, members } = selection;
  const { data: chart } = useSuspenseQuery(
    pokedexTypeChartOptions({ locale: "fr", generationId: gen }),
  );

  const update = (patch: Partial<typeof search>) =>
    void navigate({
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });

  // Un Pokémon frappe plus fort avec ses propres types : on suppose qu'il en a une attaque.
  const own = chart.types.filter((type) =>
    members.some((member) => member.types.includes(type.identifier)),
  );
  const others = chart.types.filter((type) => !own.includes(type));
  const requested = (search.types ?? "").split(",");
  const extra = others.filter((type) => requested.includes(type.identifier));
  const attacks = [...own, ...extra].map((type) => type.identifier);
  const attackKey = attacks.join();

  const coverage = typeCoverage(chart, attacks);
  const uncovered = coverage.filter((type) => type.multiplier <= 1);
  const walls = useMemo(
    () => resistingAll(chart, attackKey.split(",").filter(Boolean), entries),
    [chart, attackKey, entries],
  );

  return (
    <ToolPage
      title="Couverture des types"
      description="Composez une équipe pour voir ses faiblesses communes, et les types qu’elle ne sait pas frapper."
      gen={gen}
      size={TEAM_SIZE}
      selection={selection}
      onChange={update}
    >
      <TeamAnalysis chart={chart} members={members} />

      <Section id="attaque">
        <SectionHeader>
          <SectionTitle>Couverture offensive</SectionTitle>
          <SectionDescription>
            Le meilleur résultat de l’équipe contre chaque type, en supposant une attaque de chacun
            de ses types.
          </SectionDescription>
        </SectionHeader>
        <SectionContent>
          <div className="flex flex-col gap-6">
            <FilterSection label="Ajouter des types d’attaque">
              {others.map((type) => (
                <Chip
                  key={type.identifier}
                  pressed={extra.includes(type)}
                  onClick={() => {
                    const next = extra.includes(type)
                      ? extra.filter((entry) => entry !== type)
                      : [...extra, type];
                    update({ types: next.map((entry) => entry.identifier).join(",") || undefined });
                  }}
                >
                  {type.name}
                </Chip>
              ))}
            </FilterSection>

            {attacks.length ? (
              <>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 @lg:grid-cols-3 @3xl:grid-cols-6">
                  {coverage.map((type) => (
                    <li key={type.identifier} className="flex items-center gap-2">
                      <span
                        className={cn(
                          "grid h-6 w-10 shrink-0 place-items-center rounded-md tabular-nums text-xs font-semibold",
                          MULTIPLIER_CLASSES[type.multiplier],
                        )}
                      >
                        {formatMultiplier(type.multiplier)}
                      </span>
                      <TypeBadge identifier={type.identifier} label={type.name} />
                      <span className="truncate">{type.name}</span>
                    </li>
                  ))}
                </ul>
                <p>
                  {uncovered.length
                    ? `Aucune attaque très efficace contre : ${uncovered.map((type) => type.name).join(", ")}.`
                    : "Chaque type est frappé par au moins une attaque très efficace."}
                </p>
                <div className="flex flex-col gap-1.5">
                  <h3 className="caption text-muted-foreground">
                    Pokémon qui résistent à tout ({walls.length})
                  </h3>
                  {walls.length ? (
                    <p>
                      {walls.slice(0, MAX_NAMES).map((entry, index) => (
                        <span key={entry.id}>
                          {index ? ", " : null}
                          <PokemonNameLink pokemon={entry} gen={gen} />
                        </span>
                      ))}
                      {walls.length > MAX_NAMES ? ` et ${walls.length - MAX_NAMES} autres` : null}.
                    </p>
                  ) : (
                    <p className="text-muted-foreground">
                      Aucun : l’équipe touche toujours au moins normalement, hors talents.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <SectionEmpty>Ajoutez un Pokémon ou un type d’attaque.</SectionEmpty>
            )}
          </div>
        </SectionContent>
      </Section>
    </ToolPage>
  );
}
