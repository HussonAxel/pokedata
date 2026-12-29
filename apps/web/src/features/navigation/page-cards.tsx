import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { SharedLayoutBg } from "@/components/motion/shared-layout-bg";
import { EntryBanner } from "@/components/entry-banner";
import { PageContainer } from "@/components/page-container";
import { PageTitle } from "@/components/page-header";
import { sections, staticPages, type StaticPage } from "@/features/navigation/pages";

/** Sommaire de la section, commun aux pages de navigation et au plan du site. */
export function PageCards({ pages }: { pages: StaticPage[] }) {
  return (
    <SharedLayoutBg items={pages} className="divide-y border-y">
      {(page) => (
        <Link
          to={page.path}
          data-cuelume-navigate=""
          className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-xl px-3 py-5 outline-none focus-visible:ring-2 focus-visible:ring-ring @2xl/page:grid-cols-[1fr_2fr_auto] @2xl/page:px-5 @2xl/page:py-6"
        >
          <span className="text-lg display @2xl/page:text-xl">{page.title}</span>
          <span className="col-start-1 text-sm text-muted-foreground @2xl/page:col-start-2 @2xl/page:text-base">
            {page.description}
          </span>
          <ArrowRightIcon
            aria-hidden="true"
            className="col-start-2 row-span-2 row-start-1 size-5 text-muted-foreground transition-transform motion-safe:group-hover:translate-x-1 @2xl/page:col-start-3 @2xl/page:row-span-1"
          />
        </Link>
      )}
    </SharedLayoutBg>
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
