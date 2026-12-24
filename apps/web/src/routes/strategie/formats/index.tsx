import { Item, ItemContent, ItemDescription, ItemTitle } from "@pokedata/ui/components/item";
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
    <PageContainer>
      <PageHeader>
        <PageTitle>
          Formats <PageTitleNote>{data.length}</PageTitleNote>
        </PageTitle>
        <p className="text-muted-foreground">
          Statistiques mensuelles de Smogon. Un format peu joué garde son dernier mois
          représentatif, indiqué pour chacun.
        </p>
      </PageHeader>
      {groups.map(({ id, title, formats }) => (
        <Section key={id} id={id}>
          <SectionHeader>
            <SectionTitle>{title}</SectionTitle>
          </SectionHeader>
          <SectionContent>
            <ul className="grid gap-2 @lg:grid-cols-2 @4xl:grid-cols-3">
              {formats.map((format) => (
                <li key={format.id}>
                  <Item
                    variant="outline"
                    render={
                      <Link
                        to="/strategie/formats/$formatId/usages"
                        params={{ formatId: format.id }}
                      />
                    }
                  >
                    <ItemContent>
                      <ItemTitle>{format.name}</ItemTitle>
                      <ItemDescription>
                        {format.mode === "vgc" ? "Double" : "Simple"} ·{" "}
                        {format.battles.toLocaleString("fr-FR")} combats
                        {format.period ? ` · ${formatPeriod(format.period)}` : null}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                </li>
              ))}
            </ul>
          </SectionContent>
        </Section>
      ))}
    </PageContainer>
  );
}
