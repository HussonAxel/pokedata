import { Link } from "@tanstack/react-router";

import { PageHeader, PageMeta, PageTitle, PageTitleNote } from "@/components/page-header";
import { formatEdition, formatSource } from "@/features/strategy/format";
import { cn } from "@/lib/utils";

/** En-tête commun aux pages d'un format, avec ses vues. */
export function FormatHeader({
  format,
  title,
}: {
  format: {
    id: string;
    name: string;
    generationId: number;
    battles: number;
    period: string | null;
  };
  title: string;
}) {
  const tab = "rounded-md px-2 py-1 text-sm hover:bg-muted";

  return (
    <PageHeader>
      <PageTitle>
        {title} <PageTitleNote>{formatEdition(format)}</PageTitleNote>
      </PageTitle>
      <PageMeta>
        {format.name} · {formatSource(format)}
      </PageMeta>
      <nav aria-label="Vues du format" className="flex gap-1">
        <Link
          to="/strategie/formats/$formatId/usages"
          params={{ formatId: format.id }}
          className={tab}
          activeProps={{ className: cn(tab, "bg-muted font-medium") }}
        >
          Usages
        </Link>
        <Link
          to="/strategie/formats/$formatId/cores"
          params={{ formatId: format.id }}
          className={tab}
          activeProps={{ className: cn(tab, "bg-muted font-medium") }}
        >
          Duos
        </Link>
      </nav>
    </PageHeader>
  );
}
