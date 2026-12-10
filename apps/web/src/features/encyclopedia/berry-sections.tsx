import { useSuspenseQuery } from "@tanstack/react-query";
import type { CSSProperties } from "react";

import { Fact, FactList } from "@/components/fact-list";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { FLAVORS, formatFirmness, formatValue } from "@/features/encyclopedia/format";
import { berryDetailOptions } from "@/features/encyclopedia/queries";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";

/** Intensité maximale d'une saveur dans le catalogue. */
const MAX_POTENCY = 40;

/** Données propres aux baies, affichées sur la fiche de l'objet. */
export function BerrySections({ identifier, gen }: { identifier: string; gen: number }) {
  const { data } = useSuspenseQuery(
    berryDetailOptions({ identifier, locale: "fr", generationId: gen }),
  );
  if (!data) return null;

  const naturalGiftType = data.naturalGiftType?.identifier;
  const potency = new Map(data.flavors.map((entry) => [entry.flavor, entry.potency]));

  return (
    <>
      <div className="grid items-start gap-6 @2xl:grid-cols-2">
        <Section id="culture">
          <SectionHeader>
            <SectionTitle>Culture</SectionTitle>
            <SectionDescription>
              Valeurs des jeux de la quatrième génération, où les baies se plantent.
            </SectionDescription>
          </SectionHeader>
          <SectionContent>
            <FactList className="@lg:grid-cols-2">
              <Fact label="Fermeté">{formatFirmness(data.firmness)}</Fact>
              <Fact label="Taille">{formatValue(data.size ? data.size / 10 : null, " cm")}</Fact>
              <Fact label="Croissance">
                {data.growthTime ? `${data.growthTime * 4} h (4 stades)` : "—"}
              </Fact>
              <Fact label="Récolte maximale">{formatValue(data.maxHarvest)}</Fact>
              <Fact label="Assèchement du sol">{formatValue(data.soilDryness)}</Fact>
              <Fact label="Douceur">{formatValue(data.smoothness)}</Fact>
            </FactList>
          </SectionContent>
        </Section>

        <Section id="saveurs">
          <SectionHeader>
            <SectionTitle>Saveurs</SectionTitle>
          </SectionHeader>
          <SectionContent>
            <dl className="flex flex-col gap-3">
              {FLAVORS.map(([flavor, label]) => {
                const value = potency.get(flavor) ?? 0;
                return (
                  <div
                    key={flavor}
                    className="grid grid-cols-[minmax(0,5rem)_3ch_minmax(0,1fr)] items-center gap-3"
                  >
                    <dt className="label-mono text-muted-foreground">{label}</dt>
                    <dd className="text-right font-dot text-base font-black tabular-nums">
                      {value}
                    </dd>
                    <dd aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full w-(--flavor-width) rounded-full bg-primary"
                        style={
                          {
                            "--flavor-width": `${Math.min((value / MAX_POTENCY) * 100, 100)}%`,
                          } as CSSProperties
                        }
                      />
                    </dd>
                  </div>
                );
              })}
            </dl>
          </SectionContent>
        </Section>
      </div>

      <Section id="don-naturel">
        <SectionHeader>
          <SectionTitle>Don Naturel</SectionTitle>
        </SectionHeader>
        <SectionContent>
          <FactList className="grid-flow-col justify-start">
            <Fact label="Type">
              {naturalGiftType ? (
                <TypeBadgeLink
                  identifier={naturalGiftType}
                  label={data.naturalGiftType?.name ?? undefined}
                />
              ) : (
                "—"
              )}
            </Fact>
            <Fact label="Puissance">{formatValue(data.naturalGiftPower)}</Fact>
          </FactList>
        </SectionContent>
      </Section>
    </>
  );
}
