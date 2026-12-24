import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { Fact, FactList } from "@/components/fact-list";
import { EntryBanner } from "@/components/entry-banner";
import { PageContainer } from "@/components/page-container";
import { PageTitle } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { BerrySections } from "@/features/encyclopedia/berry-sections";
import { ItemSprite } from "@/features/encyclopedia/item-sprite";
import {
  berryDetailOptions,
  itemDetailOptions,
  itemListOptions,
} from "@/features/encyclopedia/queries";
import { encyclopediaSearchSchema } from "@/features/encyclopedia/search";
import { missingEntry } from "@/features/played-game/missing-entry";

export const Route = createFileRoute("/encyclopedie/objets/$objetId/")({
  validateSearch: encyclopediaSearchSchema,
  staticData: { itemsColumn: "objets", detail: true },
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, params, deps }) => {
    const scope = { locale: "fr" as const, generationId: deps.gen };
    const [detail] = await Promise.all([
      context.queryClient.ensureQueryData(
        itemDetailOptions({ identifier: params.objetId, ...scope }),
      ),
      context.queryClient.ensureQueryData(itemListOptions(scope)),
    ]);
    if (!detail) throw missingEntry(deps.gen);
    if (detail.isBerry) {
      await context.queryClient.ensureQueryData(
        berryDetailOptions({ identifier: params.objetId, ...scope }),
      );
    }
    return { name: detail.name };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.name} · Objets · Pokedata` : "Objet · Pokedata" }],
  }),
  component: Page,
});

function Page() {
  const { objetId } = Route.useParams();
  const { gen } = Route.useSearch();
  const { data } = useSuspenseQuery(
    itemDetailOptions({ identifier: objetId, locale: "fr", generationId: gen }),
  );
  if (!data) return null;

  return (
    <PageContainer className="max-w-4xl">
      <EntryBanner
        type="electric"
        media={<ItemSprite identifier={data.identifier} className="size-12" />}
      >
        <PageTitle>{data.name}</PageTitle>
      </EntryBanner>

      <Section id="description">
        <SectionHeader>
          <SectionTitle>Description</SectionTitle>
        </SectionHeader>
        <SectionContent>
          {data.description ? (
            <p className="text-lg/relaxed text-pretty">{data.description}</p>
          ) : (
            <SectionEmpty>Aucune description française jusqu’à la génération {gen}.</SectionEmpty>
          )}
        </SectionContent>
      </Section>

      <Section id="informations">
        <SectionHeader>
          <SectionTitle>Informations</SectionTitle>
        </SectionHeader>
        <SectionContent>
          <FactList className="grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]">
            <Fact label="Catégorie">{data.category ?? "Non renseignée"}</Fact>
            <Fact label="Prix en boutique">
              {data.cost ? `${data.cost.toLocaleString("fr-FR")} ₽` : "Non vendu"}
            </Fact>
          </FactList>
        </SectionContent>
      </Section>
      {data.isBerry ? <BerrySections identifier={data.identifier} gen={gen} /> : null}
    </PageContainer>
  );
}
