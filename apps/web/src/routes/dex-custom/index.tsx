import { Item, ItemContent, ItemDescription, ItemTitle } from "@pokedata/ui/components/item";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { PageContainer } from "@/components/page-container";
import { PageHeader, PageMeta, PageTitle, PageTitleNote } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { customDexListOptions } from "@/features/custom-dex/queries";

export const Route = createFileRoute("/dex-custom/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(customDexListOptions()),
  head: () => ({ meta: [{ title: "Dex custom · Pokedata" }] }),
  component: Page,
});

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });

function Page() {
  const { data } = useSuspenseQuery(customDexListOptions());

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader>
        <PageTitle>
          Dex custom <PageTitleNote>{data.length}</PageTitleNote>
        </PageTitle>
        <PageMeta>Données extraites directement des ROM des jeux modifiés</PageMeta>
      </PageHeader>
      <Section id="jeux">
        <SectionHeader>
          <SectionTitle>Jeux</SectionTitle>
          <SectionDescription>
            Statistiques, talents, attaques, évolutions et lieux de capture, tels qu’ils sont dans
            le jeu.
          </SectionDescription>
        </SectionHeader>
        <SectionContent>
          {data.length ? (
            <CardGrid>
              {data.map((dex) => (
                <CardGridItem key={dex.slug}>
                  <Item
                    variant="outline"
                    className="h-full"
                    render={<Link to="/dex-custom/$dexId" params={{ dexId: dex.slug }} />}
                  >
                    <ItemContent>
                      <ItemTitle>{dex.title}</ItemTitle>
                      <ItemDescription>
                        {dex.counts.species} espèces · {dex.counts.forms} formes
                        {dex.counts.powerForms
                          ? ` · ${dex.counts.powerForms} formes de puissance`
                          : ""}{" "}
                        · {dex.counts.locations} lieux
                      </ItemDescription>
                      <ItemDescription>
                        Importé le {dateFormat.format(new Date(dex.importedAt))}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                </CardGridItem>
              ))}
            </CardGrid>
          ) : (
            <SectionEmpty>Aucun jeu importé pour l’instant.</SectionEmpty>
          )}
        </SectionContent>
      </Section>
    </PageContainer>
  );
}
