import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle, PageTitleNote } from "@/components/page-header";
import { Section, SectionContent, SectionHeader, SectionTitle } from "@/components/section";
import { formatPeriod, isChampions } from "@/features/strategy/format";
import { formatsOptions } from "@/features/strategy/queries";

export const Route = createFileRoute("/strategie/formats/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(formatsOptions()),
  head: () => ({ meta: [{ title: "Formats · Pokedata" }] }),
  component: Page,
});

function Page() {
  const { data } = useSuspenseQuery(formatsOptions());
  const generations = [...new Set(data.map((format) => format.generationId))];
  const groups = [
    { id: "champions", title: "Pokémon Champions", formats: data.filter(isChampions) },
    ...generations.map((gen) => ({
      id: `generation-${gen}`,
      title: `Génération ${gen}`,
      formats: data.filter((format) => format.generationId === gen && !isChampions(format)),
    })),
  ].filter(({ formats }) => formats.length);

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader>
        <PageTitle>
          Formats <PageTitleNote>{data.length}</PageTitleNote>
        </PageTitle>
        <p className="text-muted-foreground">
          Statistiques mensuelles de Smogon. Un format peu joué garde son dernier mois représentatif
          : la date est indiquée pour chacun.
        </p>
      </PageHeader>
      {groups.map(({ id, title, formats }) => (
        <Section key={id} id={id}>
          <SectionHeader>
            <SectionTitle>{title}</SectionTitle>
          </SectionHeader>
          <SectionContent>
            <ul className="flex flex-wrap gap-2">
              {formats.map((format) => (
                <li key={format.id}>
                  <Link
                    to="/strategie/formats/$formatId/usages"
                    params={{ formatId: format.id }}
                    className="flex flex-col rounded-lg border px-3 py-2 hover:bg-muted"
                  >
                    <span className="font-medium">{format.name}</span>
                    <span className="label-mono text-muted-foreground">
                      {format.mode === "vgc" ? "Double" : "Simple"} ·{" "}
                      {format.battles.toLocaleString("fr-FR")} combats
                    </span>
                    {format.period ? (
                      <span className="label-mono text-muted-foreground">
                        {formatPeriod(format.period)}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </SectionContent>
        </Section>
      ))}
    </PageContainer>
  );
}
