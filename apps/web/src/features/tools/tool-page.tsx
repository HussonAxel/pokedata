import type { ReactNode } from "react";

import { GenerationSelect } from "@/components/generation-select";
import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle } from "@/components/page-header";
import { PokemonSlots } from "@/features/team/pokemon-slots";
import { formatSelection } from "@/features/tools/selection";
import type { useSelection } from "@/features/tools/use-selection";

/** Cadre commun des outils : titre, génération, puis les Pokémon choisis. */
export function ToolPage({
  title,
  description,
  gen,
  size,
  selection: { entries, members, generations },
  onChange,
  children,
}: {
  title: string;
  description: string;
  gen: number;
  /** Nombre de Pokémon qu'on peut choisir. */
  size: number;
  selection: ReturnType<typeof useSelection>;
  onChange: (patch: { gen?: number; pokemon?: string | undefined }) => void;
  children: ReactNode;
}) {
  const chosen = new Set(members.map((member) => member.id));
  const select = (next: { identifier: string }[]) => onChange({ pokemon: formatSelection(next) });

  return (
    <PageContainer>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <PageHeader>
          <PageTitle>{title}</PageTitle>
          <p className="max-w-2xl text-muted-foreground">{description}</p>
        </PageHeader>
        <GenerationSelect
          value={gen}
          generations={generations}
          onValueChange={(next) => onChange({ gen: next })}
        />
      </div>
      <PokemonSlots
        members={members}
        size={size}
        entries={entries.filter((entry) => !chosen.has(entry.id))}
        onPick={({ id }) => select([...members, ...entries.filter((entry) => entry.id === id)])}
        onRemove={(slot) => select(members.filter((_, position) => position !== slot))}
      />
      {children}
    </PageContainer>
  );
}
