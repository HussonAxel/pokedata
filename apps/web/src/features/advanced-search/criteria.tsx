import { Button } from "@pokedata/ui/components/button";
import { Field, FieldLabel } from "@pokedata/ui/components/field";
import { Input } from "@pokedata/ui/components/input";
import { useSuspenseQuery } from "@tanstack/react-query";
import { cn } from "@pokedata/ui/lib/utils";
import { XIcon } from "lucide-react";
import { useId, useState } from "react";

import { EntryPicker } from "@/components/entry-picker";
import {
  Section,
  SectionAction,
  SectionContent,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import {
  MAX_MOVES,
  parseMoves,
  parseStatRanges,
  withStatRange,
  type AdvancedSearch,
  type StatIdentifier,
} from "@/features/advanced-search/search";
import { moveListOptions, talentListOptions } from "@/features/encyclopedia/queries";
import { STAT_LABELS } from "@/features/pokedex/detail-format";
import { Chip, FilterSection } from "@/features/pokedex/pokemon-filters";
import { MAX_TYPES, parseTypes, toggleType } from "@/features/pokedex/search";
import { TypeBadge } from "@/features/pokedex/type-badge";

type Update = (patch: Partial<AdvancedSearch>) => void;

/**
 * Les critères de la recherche, qui se combinent tous. En colonne à côté des résultats quand la
 * page est large ; au-dessus d'eux et repliables sinon, pour ne pas les repousser hors de l'écran.
 */
export function Criteria({
  search,
  stats,
  types,
  resultCount,
  onChange,
  onReset,
}: {
  search: AdvancedSearch;
  /** Types qu'au moins un Pokémon possède : Stellaire n'est qu'un type Téracristal. */
  types: { identifier: string; name: string }[];
  /** Statistiques de la génération, `total` compris. */
  stats: StatIdentifier[];
  resultCount: number;
  onChange: Update;
  /** Absent quand rien n'est demandé. */
  onReset?: () => void;
}) {
  const scope = { locale: "fr" as const, generationId: search.gen };
  const { data: moves } = useSuspenseQuery(moveListOptions(scope));
  const { data: talents } = useSuspenseQuery(talentListOptions(scope));

  const selectedTypes = parseTypes(search.type);
  const selectedMoves = parseMoves(search.attaques);
  // Une attaque ou un talent d'une autre génération garde sa pastille, pour être retiré.
  const activeCount =
    selectedTypes.length +
    selectedMoves.length +
    parseStatRanges(search.stats).length +
    (search.talent ? 1 : 0);
  // Une recherche déjà remplie (lien partagé) montre d'abord ses résultats.
  const [open, setOpen] = useState(activeCount === 0);
  const panelId = useId();
  const nameIn = (list: { identifier: string; name: string }[], identifier: string) =>
    list.find((entry) => entry.identifier === identifier)?.name ??
    `${identifier} (absent en génération ${search.gen})`;

  return (
    <Section id="criteres">
      <SectionHeader>
        <SectionTitle>
          Critères
          {activeCount ? (
            <span className="ml-2 font-mono text-xs text-muted-foreground tabular-nums">
              {activeCount}
              <span className="sr-only"> actifs</span>
            </span>
          ) : null}
        </SectionTitle>
        <SectionAction>
          <div className="flex gap-1">
            {onReset ? (
              <Button variant="ghost" size="sm" onClick={onReset}>
                Tout effacer
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              className="@5xl/page:hidden"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen(!open)}
            >
              {open ? "Masquer" : "Modifier"}
            </Button>
          </div>
        </SectionAction>
      </SectionHeader>
      <SectionContent id={panelId} className={cn(!open && "@max-5xl:hidden")}>
        <div className="flex flex-col gap-6">
          <FilterSection label={`Types (${MAX_TYPES} max.)`}>
            {types.map((entry) => (
              <Chip
                key={entry.identifier}
                pressed={selectedTypes.includes(entry.identifier)}
                onClick={() => onChange({ type: toggleType(search.type, entry.identifier) })}
              >
                <TypeIcon identifier={entry.identifier} />
                {entry.name}
              </Chip>
            ))}
          </FilterSection>

          <div className="grid gap-6 @3xl:grid-cols-2 @5xl:grid-cols-1">
            <FilterSection label={`Peut apprendre (${MAX_MOVES} max.)`}>
              {selectedMoves.map((identifier) => (
                <Criterion
                  key={identifier}
                  name={nameIn(moves.entries, identifier)}
                  onRemove={() =>
                    onChange({
                      attaques:
                        selectedMoves.filter((entry) => entry !== identifier).join(",") ||
                        undefined,
                    })
                  }
                />
              ))}
              {selectedMoves.length < MAX_MOVES ? (
                <EntryPicker
                  entries={moves.entries}
                  label="Ajouter une attaque"
                  hint="Recherchez une attaque par son nom, en français ou en anglais."
                  renderMedia={(entry) => <TypeBadge identifier={entry.type} />}
                  onPick={(entry) =>
                    onChange({ attaques: [...selectedMoves, entry.identifier].join(",") })
                  }
                />
              ) : null}
            </FilterSection>

            {/* Pas de talent avant la troisième génération. */}
            {talents.entries.length || search.talent ? (
              <FilterSection label="Peut avoir le talent">
                {search.talent ? (
                  <Criterion
                    name={nameIn(talents.entries, search.talent)}
                    onRemove={() => onChange({ talent: undefined })}
                  />
                ) : (
                  <EntryPicker
                    entries={talents.entries}
                    label="Choisir un talent"
                    hint="Recherchez un talent par son nom, en français ou en anglais."
                    onPick={(entry) => onChange({ talent: entry.identifier })}
                  />
                )}
              </FilterSection>
            ) : null}
          </div>

          <StatCriteria stats={stats} value={search.stats} onChange={onChange} />

          <Button className="@5xl:hidden" nativeButton={false} render={<a href="#resultats" />}>
            Voir les {resultCount.toLocaleString("fr-FR")} résultats
          </Button>
        </div>
      </SectionContent>
    </Section>
  );
}

function TypeIcon({ identifier }: { identifier: string }) {
  return (
    <img
      src={`/pokemon-types/${identifier}.svg`}
      alt=""
      width={16}
      height={16}
      className="size-4 object-contain"
    />
  );
}

/** Critère choisi dans une fenêtre : un clic le retire. */
function Criterion({ name, onRemove }: { name: string; onRemove: () => void }) {
  return (
    <Button aria-label={`Retirer le critère ${name}`} data-cuelume-toggle="" onClick={onRemove}>
      {name}
      <XIcon data-icon="inline-end" />
    </Button>
  );
}

/** Une ligne par statistique, avec un minimum et un maximum facultatifs. */
function StatCriteria({
  stats,
  value,
  onChange,
}: {
  stats: StatIdentifier[];
  value: string | undefined;
  onChange: Update;
}) {
  const id = useId();
  const ranges = parseStatRanges(value);

  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="label-mono px-1 text-muted-foreground">Statistiques de base</h3>
      <div className="grid gap-x-8 gap-y-2 @lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-1">
        {stats.map((stat) => {
          const range = ranges.find((entry) => entry.stat === stat) ?? { min: null, max: null };
          const label = STAT_LABELS[stat] ?? "Total";
          const input = (side: "min" | "max", placeholder: string) => (
            <Input
              id={side === "min" ? `${id}-${stat}` : undefined}
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={range[side] ?? ""}
              placeholder={placeholder}
              aria-label={`${label}, ${side === "min" ? "minimum" : "maximum"}`}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
                onChange({
                  stats: withStatRange(value, {
                    stat,
                    min: range.min,
                    max: range.max,
                    [side]: digits ? Number(digits) : null,
                  }),
                });
              }}
            />
          );

          return (
            <Field key={stat} orientation="horizontal">
              <FieldLabel htmlFor={`${id}-${stat}`}>{label}</FieldLabel>
              <div className="flex w-32 shrink-0 items-center gap-1.5">
                {input("min", "Min.")}
                <span aria-hidden="true" className="text-muted-foreground">
                  –
                </span>
                {input("max", "Max.")}
              </div>
            </Field>
          );
        })}
      </div>
    </section>
  );
}
