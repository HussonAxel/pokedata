import { Link } from "@tanstack/react-router";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { EntryBanner } from "@/components/entry-banner";
import { Habitat } from "@/components/habitat";
import { PageContainer } from "@/components/page-container";
import { PageTitle } from "@/components/page-header";
import { sections, staticPages, type StaticPage } from "@/features/navigation/pages";

/** Type dont chaque page prend le paysage : le même sur sa carte et sur son bandeau. */
const PAGE_TYPES: Partial<Record<StaticPage["path"], string>> = {
  "/explorer": "water",
  "/encyclopedie/attaques": "fire",
  "/encyclopedie/talents": "psychic",
  "/encyclopedie/objets": "electric",
  "/encyclopedie/lieux": "water",
  "/encyclopedie/types": "ice",
  "/outils": "steel",
  "/outils/comparateur": "dragon",
  "/outils/vitesse": "electric",
  "/outils/couverture": "ground",
};

/** Pages du site en cartes, chacune avec son paysage et ce qu'on y trouve. */
export function PageCards({ pages }: { pages: StaticPage[] }) {
  return (
    <CardGrid>
      {pages.map((page) => (
        <CardGridItem key={page.path}>
          <Link
            to={page.path}
            data-cuelume-navigate=""
            className="group flex h-full flex-col overflow-hidden rounded-3xl bg-card elevated outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Habitat type={PAGE_TYPES[page.path]} className="h-32 shrink-0" />
            <span className="flex flex-col gap-1 p-5 pt-4">
              <span className="text-lg display group-hover:underline">{page.title}</span>
              <span className="text-sm text-muted-foreground">{page.description}</span>
            </span>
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
      <EntryBanner type={PAGE_TYPES[path]}>
        <PageTitle>{landing.title}</PageTitle>
        <p>{landing.description}</p>
      </EntryBanner>
      <PageCards
        pages={staticPages.filter((page) => page.section === landing.section && page !== landing)}
      />
    </PageContainer>
  );
}
