import { EntryImage } from "@/features/search/entry-image";
import type { SearchCategory } from "@/features/search/use-global-search";
import { Button } from "@pokedata/ui/components/button";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@pokedata/ui/components/item";
import { ArrowRightIcon } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

import {
  Section,
  SectionAction,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";

/** Une catégorie de résultats ; vide, elle ne s'affiche pas. */
export function SearchGroup({
  id,
  title,
  total,
  shown,
  allResults,
  children,
}: {
  id: string;
  title: string;
  total: number;
  shown: number;
  /** Lien vers la liste complète, recherche appliquée. */
  allResults: ReactElement;
  children: ReactNode;
}) {
  if (total === 0) return null;

  return (
    <Section id={id}>
      <SectionHeader>
        <SectionTitle>{title}</SectionTitle>
        <SectionDescription>
          {total} résultat{total > 1 ? "s" : ""}
          {total > shown ? `, ${shown} premiers affichés` : ""}
        </SectionDescription>
        {total > shown ? (
          <SectionAction>
            <Button variant="outline" size="sm" nativeButton={false} render={allResults}>
              Tout voir
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </SectionAction>
        ) : null}
      </SectionHeader>
      <SectionContent>
        <ul className="divide-y">{children}</ul>
      </SectionContent>
    </Section>
  );
}

export function SearchResultItem({
  name,
  image,
  category,
  detail,
  link,
}: {
  name: string;
  image?: string;
  category: SearchCategory;
  detail?: string;
  link: ReactElement;
}) {
  return (
    <li>
      <Item render={link}>
        {image && <EntryImage src={image} category={category} />}
        <ItemContent>
          <ItemTitle>{name}</ItemTitle>
        </ItemContent>
        {detail ? <ItemDescription>{detail}</ItemDescription> : null}
        <ArrowRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
      </Item>
    </li>
  );
}
