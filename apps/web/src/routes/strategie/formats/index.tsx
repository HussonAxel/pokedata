import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { PageEyebrow, PageHeader, PageTitle } from "@/components/page-header";
import { Section, SectionContent, SectionHeader, SectionTitle } from "@/components/section";
import { formatsOptions } from "@/features/strategy/queries";

export const Route = createFileRoute("/strategie/formats/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(formatsOptions()),
  head: () => ({ meta: [{ title: "Formats · Pokedata" }] }),
  component: Page,
});

function Page() {
  const { data } = useSuspenseQuery(formatsOptions());
  const generations = [...new Set(data.map((format) => format.generationId))];

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader>
        <PageEyebrow>stratégie ( {data.length} formats )</PageEyebrow>
        <PageTitle>Formats</PageTitle>
      </PageHeader>
      {generations.map((gen) => (
        <Section key={gen} id={`generation-${gen}`}>
          <SectionHeader>
            <SectionTitle>Génération {gen}</SectionTitle>
          </SectionHeader>
          <SectionContent>
            <ul className="flex flex-wrap gap-2">
              {data
                .filter((format) => format.generationId === gen)
                .map((format) => (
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
