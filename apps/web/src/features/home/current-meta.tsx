import { Button } from "@pokedata/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import {
  Section,
  SectionAction,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { featuredFormats, formatFormatName, formatPeriod } from "@/features/strategy/format";
import { formatsOptions, formatUsageOptions } from "@/features/strategy/queries";
import { UsageList } from "@/features/strategy/usage-list";

const TOP = 5;

/** Les Pokémon les plus joués du format le plus joué, datés. */
export function CurrentMeta() {
  const { data: formats } = useSuspenseQuery(formatsOptions());
  const format = featuredFormats(formats)[0];
  return format ? <FormatTop formatId={format.id} /> : null;
}

function FormatTop({ formatId }: { formatId: string }) {
  const { data } = useSuspenseQuery(formatUsageOptions(formatId));
  if (!data) return null;
  const { format, entries } = data;

  return (
    <Section id="en-combat">
      <SectionHeader>
        <SectionTitle>Les plus joués en combat</SectionTitle>
        <SectionDescription>
          {formatFormatName(format, true)}
          {format.period ? `, ${formatPeriod(format.period)}` : null}
        </SectionDescription>
        <SectionAction>
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/strategie" />}>
            Stratégie
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </SectionAction>
      </SectionHeader>
      <SectionContent>
        <UsageList formatId={format.id} entries={entries.slice(0, TOP)} />
      </SectionContent>
    </Section>
  );
}
