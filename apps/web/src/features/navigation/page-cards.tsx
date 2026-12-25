import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { EntryBanner } from "@/components/entry-banner";
import { PageContainer } from "@/components/page-container";
import { PageTitle } from "@/components/page-header";
import { sections, staticPages, type StaticPage } from "@/features/navigation/pages";

/** Pages du site en cartes : leur nom, et ce qu'on y trouve. */
export function PageCards({ pages }: { pages: StaticPage[] }) {
  return (
    <CardGrid>
      {pages.map((page) => (
        <CardGridItem key={page.path}>
          <Link
            to={page.path}
            data-cuelume-navigate=""
            className="group flex h-full flex-col gap-1 rounded-3xl bg-card p-5 elevated outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex items-center justify-between gap-3 text-xl display group-hover:underline">
              {page.title}
              <ArrowRightIcon
                aria-hidden="true"
                className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </span>
            <span className="text-sm text-muted-foreground">{page.description}</span>
          </Link>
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
      <EntryBanner>
        <PageTitle>{landing.title}</PageTitle>
        <p className="text-muted-foreground">{landing.description}</p>
      </EntryBanner>
      <PageCards
        pages={staticPages.filter((page) => page.section === landing.section && page !== landing)}
      />
    </PageContainer>
  );
}
