import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { formatFormatName } from "@/features/strategy/format";
import { FormatHeader } from "@/features/strategy/format-header";
import { formatUsageOptions } from "@/features/strategy/queries";
import { UsageList } from "@/features/strategy/usage-list";

export const Route = createFileRoute("/strategie/formats/$formatId/usages/")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(formatUsageOptions(params.formatId));
    if (!data) throw notFound();
    return { name: formatFormatName(data.format, true) };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `Usages ${loaderData?.name ?? ""} · Pokedata` }],
  }),
  component: Page,
});

function Page() {
  const { formatId } = Route.useParams();
  const { data } = useSuspenseQuery(formatUsageOptions(formatId));
  if (!data) return null;

  return (
    <PageContainer className="max-w-5xl">
      <FormatHeader format={data.format} view="Usages" />
      <Section id="usages">
        <SectionHeader>
          <SectionTitle>Les {data.entries.length} Pokémon classés</SectionTitle>
          <SectionDescription>Part des équipes où figure chaque Pokémon.</SectionDescription>
        </SectionHeader>
        <SectionContent>
          <UsageList formatId={formatId} entries={data.entries} />
        </SectionContent>
      </Section>
    </PageContainer>
  );
}
