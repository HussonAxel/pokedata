import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pokedata/ui/components/table";
import { cn } from "@pokedata/ui/lib/utils";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";

import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { STAT_LABELS } from "@/features/pokedex/detail-format";
import {
  pokedexPreviewOptions,
  pokedexReferenceOptions,
  pokedexTypeChartOptions,
  pokedexVarietiesOptions,
} from "@/features/pokedex/queries";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";
import { analyzeTeam } from "@/features/team/weaknesses";
import { PokemonNameLink } from "@/features/tools/pokemon-name-link";
import { selectEntries, toolSearchSchema } from "@/features/tools/selection";
import { useSelection } from "@/features/tools/use-selection";
import { SeriesMarker, StatRadar } from "@/features/tools/stat-radar";
import { ToolPage } from "@/features/tools/tool-page";

const MAX_POKEMON = 4;

export const Route = createFileRoute("/outils/comparateur/")({
  validateSearch: toolSearchSchema,
  loaderDeps: ({ search }) => ({ gen: search.gen, pokemon: search.pokemon }),
  loader: async ({ context, deps }) => {
    const scope = { locale: "fr" as const, generationId: deps.gen };
    const [varieties] = await Promise.all([
      context.queryClient.ensureQueryData(pokedexVarietiesOptions(scope)),
      context.queryClient.ensureQueryData(pokedexReferenceOptions(scope)),
      context.queryClient.ensureQueryData(pokedexTypeChartOptions(scope)),
    ]);
    await Promise.all(
      selectEntries(varieties.entries, deps.pokemon, MAX_POKEMON).map(({ identifier }) =>
        context.queryClient.ensureQueryData(pokedexPreviewOptions({ identifier, ...scope })),
      ),
    );
  },
  head: () => ({ meta: [{ title: "Comparateur de Pokémon · Pokedata" }] }),
  component: Page,
});

/** Ce que subit un Pokémon, du pire au plus favorable. */
const MATCHUPS = [
  { label: "Faiblesses ×4", keep: (multiplier: number) => multiplier === 4 },
  { label: "Faiblesses ×2", keep: (multiplier: number) => multiplier === 2 },
  { label: "Résistances", keep: (multiplier: number) => multiplier > 0 && multiplier < 1 },
  { label: "Immunités", keep: (multiplier: number) => multiplier === 0 },
];

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { gen } = search;
  const scope = { locale: "fr" as const, generationId: gen };
  const selection = useSelection(search, MAX_POKEMON);
  const { members } = selection;
  const { data: chart } = useSuspenseQuery(pokedexTypeChartOptions(scope));
  // Seuls les talents viennent de l'aperçu : le reste est déjà dans la liste des variétés.
  const previews = useQueries({
    queries: members.map(({ identifier }) => pokedexPreviewOptions({ identifier, ...scope })),
  });

  const matchups = analyzeTeam(chart, members);
  const typeNames = new Map(chart.types.map((type) => [type.identifier, type.name]));
  const totals = members.map((member) =>
    Object.values(member.stats).reduce((sum, value) => sum + value, 0),
  );

  return (
    <ToolPage
      title="Comparateur de Pokémon"
      description="Mettez jusqu’à quatre Pokémon côte à côte. L’adresse de la page garde la comparaison : partagez-la telle quelle."
      gen={gen}
      size={MAX_POKEMON}
      selection={selection}
      onChange={(patch) =>
        void navigate({
          search: (previous) => ({ ...previous, ...patch }),
          replace: true,
          resetScroll: false,
        })
      }
    >
      {members.length ? (
        <Section id="profil">
          <SectionHeader>
            <SectionTitle>Profil des statistiques</SectionTitle>
            <SectionDescription>
              Statistiques de base superposées : plus un sommet s’éloigne du centre, plus la valeur
              est haute.
            </SectionDescription>
          </SectionHeader>
          <SectionContent>
            <StatRadar members={members} />
          </SectionContent>
        </Section>
      ) : null}

      <Section id="comparaison">
        <SectionHeader>
          <SectionTitle>Comparaison</SectionTitle>
          <SectionDescription>
            Valeurs de la génération {gen} ; la meilleure de chaque ligne est en gras.
          </SectionDescription>
        </SectionHeader>
        <SectionContent>
          {members.length ? (
            <Table className="min-w-[36rem] table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-36">
                    <span className="sr-only">Caractéristique</span>
                  </TableHead>
                  {members.map((member, index) => (
                    <TableHead key={member.id}>
                      <span className="flex items-center gap-2">
                        <SeriesMarker index={index} />
                        <PokemonNameLink pokemon={member} gen={gen} />
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <Row label="Types">
                  {members.map((member) => (
                    <TypeList key={member.id} types={member.types} names={typeNames} />
                  ))}
                </Row>
                {Object.keys(members[0]?.stats ?? {}).map((stat) => (
                  <Row key={stat} label={STAT_LABELS[stat] ?? stat}>
                    {withBest(members.map((member) => member.stats[stat] ?? 0)).map(
                      ({ value, best }, index) => (
                        <StatBar key={members[index]?.id} stat={stat} value={value} best={best} />
                      ),
                    )}
                  </Row>
                ))}
                <Row label="Total">
                  {withBest(totals).map(({ value, best }, index) => (
                    <StatValue key={members[index]?.id} value={value} best={best} />
                  ))}
                </Row>
                {previews.some((preview) => preview.data?.abilities.length) ? (
                  <Row label="Talents">
                    {previews.map((preview, index) => (
                      <ul key={members[index]?.id} className="flex flex-col gap-0.5">
                        {preview.data?.abilities.map((ability) => (
                          <li key={ability.id}>
                            <Link
                              to="/encyclopedie/talents/$talentId"
                              params={{ talentId: ability.identifier }}
                              search={{ gen }}
                              className="underline-offset-4 hover:underline"
                            >
                              {ability.name}
                            </Link>
                            {ability.isHidden ? (
                              <span className="text-muted-foreground"> (caché)</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ))}
                  </Row>
                ) : null}
                {MATCHUPS.map(({ label, keep }) => (
                  <Row key={label} label={label}>
                    {members.map((member, index) => (
                      <TypeList
                        key={member.id}
                        names={typeNames}
                        types={matchups
                          .filter((row) => keep(row.multipliers[index] ?? 1))
                          .map((row) => row.identifier)}
                      />
                    ))}
                  </Row>
                ))}
              </TableBody>
            </Table>
          ) : (
            <SectionEmpty>Ajoutez au moins deux Pokémon pour les comparer.</SectionEmpty>
          )}
        </SectionContent>
      </Section>
    </ToolPage>
  );
}

/** Marque la meilleure valeur ; à égalité générale, aucune ne ressort. */
function withBest(values: number[]) {
  const max = Math.max(...values);
  const tied = values.every((value) => value === max);
  return values.map((value) => ({ value, best: !tied && value === max }));
}

/** Une ligne du tableau : son libellé, puis une cellule par Pokémon. */
function Row({ label, children }: { label: string; children: ReactNode[] }) {
  return (
    <TableRow>
      <TableHead scope="row">{label}</TableHead>
      {children.map((cell, index) => (
        <TableCell key={index} className="whitespace-normal">
          {cell}
        </TableCell>
      ))}
    </TableRow>
  );
}

function StatValue({ value, best }: { value: number; best: boolean }) {
  return (
    <span
      className={cn(
        "inline-block w-8 font-mono tabular-nums",
        best ? "font-bold" : "text-muted-foreground",
      )}
    >
      {value}
      {best ? <span className="sr-only"> (meilleure valeur)</span> : null}
    </span>
  );
}

function StatBar({ stat, value, best }: { stat: string; value: number; best: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <StatValue value={value} best={best} />
      <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <span
          data-stat={stat}
          className="block h-full w-(--stat-width) rounded-full bg-(--stat)"
          style={{ "--stat-width": `${Math.min((value / 255) * 100, 100)}%` } as CSSProperties}
        />
      </span>
    </span>
  );
}

function TypeList({ types, names }: { types: string[]; names: Map<string, string> }) {
  if (!types.length) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {types.map((identifier) => (
        <TypeBadgeLink key={identifier} identifier={identifier} label={names.get(identifier)} />
      ))}
    </span>
  );
}
