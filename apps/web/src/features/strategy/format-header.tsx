import { Button } from "@pokedata/ui/components/button";
import { Link } from "@tanstack/react-router";

import { PageHeader, PageMeta, PageTitle } from "@/components/page-header";
import { formatFormatName, formatSource } from "@/features/strategy/format";

const VIEWS = [
  { to: "/strategie/formats/$formatId/usages", label: "Usages" },
  { to: "/strategie/formats/$formatId/cores", label: "Duos" },
] as const;

/** En-tête commun aux pages d'un format, avec ses vues. */
export function FormatHeader({
  format,
  view,
}: {
  format: {
    id: string;
    name: string;
    generationId: number;
    battles: number;
    period: string | null;
  };
  view: (typeof VIEWS)[number]["label"];
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <PageHeader>
        <PageTitle>{formatFormatName(format, true)}</PageTitle>
        <PageMeta>{formatSource(format)}</PageMeta>
      </PageHeader>
      <nav aria-label="Vues du format" className="flex gap-1">
        {VIEWS.map(({ to, label }) => (
          <Button
            key={to}
            variant={label === view ? "default" : "ghost"}
            size="sm"
            nativeButton={false}
            aria-current={label === view ? "page" : undefined}
            data-cuelume-select=""
            render={<Link to={to} params={{ formatId: format.id }} />}
          >
            {label}
          </Button>
        ))}
      </nav>
    </div>
  );
}
