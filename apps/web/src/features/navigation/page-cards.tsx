import { Item, ItemContent, ItemDescription, ItemTitle } from "@pokedata/ui/components/item";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle } from "@/components/page-header";
import { sections, staticPages, type StaticPage } from "@/features/navigation/pages";

/** Pages du site en cartes, chacune avec ce qu'on y trouve. */
export function PageCards({ pages }: { pages: StaticPage[] }) {
  return (
    <CardGrid>
      {pages.map((page) => (
        <CardGridItem key={page.path}>
          <Item variant="outline" className="h-full" render={<Link to={page.path} />}>
            <ItemContent>
              <ItemTitle>{page.title}</ItemTitle>
              <ItemDescription>{page.description}</ItemDescription>
            </ItemContent>
            <ArrowRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
          </Item>
        </CardGridItem>
      ))}
    </CardGrid>
  );
}

/** Accueil d'une section du menu : ses pages en ligne. */
export function SectionPage({ path }: { path: (typeof sections)[number]["path"] }) {
  const landing = staticPages.find((page) => page.path === path)!;

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>{landing.title}</PageTitle>
        <p className="text-muted-foreground">{landing.description}</p>
      </PageHeader>
      <PageCards
        pages={staticPages.filter((page) => page.section === landing.section && page !== landing)}
      />
    </PageContainer>
  );
}
