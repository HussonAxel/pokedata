import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { formatFormatName } from "@/features/strategy/format";
import { FormatHeader } from "@/features/strategy/format-header";
import { formatUsageOptions } from "@/features/strategy/queries";
import { DuoList } from "@/features/strategy/usage-list";

export const Route = createFileRoute("/strategie/formats/$formatId/cores/")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(formatUsageOptions(params.formatId));
    if (!data) throw notFound();
    return { name: formatFormatName(data.format, true) };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `Duos ${loaderData?.name ?? ""} · Pokedata` }],
  }),
  component: Page,
});

function Page() {
  const { formatId } = Route.useParams();
  const { data } = useSuspenseQuery(formatUsageOptions(formatId));
  if (!data) return null;

  return (
    <PageContainer className="max-w-5xl">
      <FormatHeader format={data.format} view="Duos" />
      <Section id="duos">
        <SectionHeader>
          <SectionTitle>Duos les plus joués</SectionTitle>
          <SectionDescription>Part des équipes qui jouent les deux.</SectionDescription>
        </SectionHeader>
        <SectionContent>
          {data.duos.length ? (
            <DuoList
              formatId={formatId}
              duos={data.duos}
              entries={data.entries}
              className="grid gap-x-10 @3xl:grid-cols-2"
            />
          ) : (
            <SectionEmpty>Pas assez de données pour ce format.</SectionEmpty>
          )}
        </SectionContent>
      </Section>
    </PageContainer>
  );
}
