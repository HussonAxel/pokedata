import { Badge } from "@pokedata/ui/components/badge";
import { createFileRoute, Link } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { PageCards } from "@/features/navigation/page-cards";
import { staticPages, staticPlannedPages } from "@/features/navigation/pages";

export const Route = createFileRoute("/plan-du-site/")({
  head: () => ({ meta: [{ title: "Plan du site · Pokedata" }] }),
  component: Page,
});

const sectionsOf = (pages: { section: string }[]) => [
  ...new Set(pages.map((page) => page.section)),
];

function Page() {
  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Plan du site</PageTitle>
      </PageHeader>
      {sectionsOf(staticPages).map((section) => (
        <section key={section} aria-label={section} className="flex flex-col gap-4">
          <h2 className="label-mono text-muted-foreground">{section}</h2>
          <PageCards pages={staticPages.filter((page) => page.section === section)} />
        </section>
      ))}
      <Section>
        <SectionHeader>
          <SectionTitle>Pages prévues</SectionTitle>
          <SectionDescription>Elles rejoindront les menus une fois construites.</SectionDescription>
        </SectionHeader>
        <SectionContent>
          <div className="flex flex-col gap-4">
            {sectionsOf(staticPlannedPages).map((section) => (
              <div key={section} className="flex flex-col gap-2">
                <h3 className="label-mono text-muted-foreground">{section}</h3>
                <ul className="flex flex-wrap gap-1.5">
                  {staticPlannedPages
                    .filter((page) => page.section === section)
                    .map((page) => (
                      <li key={page.path}>
                        <Badge variant="outline" render={<Link to={page.path} preload={false} />}>
                          {page.title}
                        </Badge>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </SectionContent>
      </Section>
    </PageContainer>
  );
}
