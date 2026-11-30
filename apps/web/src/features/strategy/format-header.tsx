import { Link } from "@tanstack/react-router";

import { PageEyebrow, PageHeader, PageTitle } from "@/components/page-header";
import { cn } from "@/lib/utils";

/** En-tête commun aux pages d'un format, avec ses vues. */
export function FormatHeader({
  format,
  title,
}: {
  format: { id: string; name: string; generationId: number; battles: number };
  title: string;
}) {
  const tab = "rounded-md px-2 py-1 text-sm hover:bg-muted";

  return (
    <PageHeader>
      <PageEyebrow>
        <Link to="/strategie/formats" className="hover:underline">
          formats
        </Link>{" "}
        ( génération {format.generationId} · {format.name} ·{" "}
        {format.battles.toLocaleString("fr-FR")} combats )
      </PageEyebrow>
      <PageTitle>{title}</PageTitle>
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
