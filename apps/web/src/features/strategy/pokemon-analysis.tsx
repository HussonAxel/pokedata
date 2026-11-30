import type { AppRouterOutputs } from "@pokedata/api/routers/index";
import { Link } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";

import { Fact, FactList } from "@/components/fact-list";
import {
  Section,
  SectionContent,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { ItemSprite } from "@/features/encyclopedia/item-sprite";
import { formatVarietyName } from "@/features/pokedex/detail-format";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { TypeBadge } from "@/features/pokedex/type-badge";
import { evParts, formatNature, formatShare, parseSpread } from "@/features/strategy/format";

export type PokemonAnalysisData = NonNullable<AppRouterOutputs["strategy"]["analysis"]>;
type Option = string | string[] | undefined;

const nameOf = (names: Record<string, string>, id: string) => names[id] ?? id;

/** Une ou plusieurs options d'un emplacement de set : « Restes / Casque Brut ». */
const options = (value: Option, names: Record<string, string>) =>
  [value ?? []]
    .flat()
    .map((id) => nameOf(names, id))
    .join(" / ");

/** Analyse compétitive d'une variété dans un format : partagée par la fiche et la page Stratégie. */
export function PokemonAnalysis({ data }: { data: PokemonAnalysisData }) {
  const { names, format } = data;
  const sets = Object.entries(data.sets);
  const spreads = Object.entries(data.spreads).slice(0, 6);

  return (
    <div className="flex flex-col gap-6">
      <FactList className="grid-flow-col justify-start">
        <Fact label="Rang">#{data.rank}</Fact>
        <Fact label="Usage">{formatShare(data.usage)}</Fact>
        {data.lead ? <Fact label="En tête">{formatShare(data.lead)}</Fact> : null}
      </FactList>

      <Section id="sets">
        <SectionHeader>
          <SectionTitle>Sets recommandés</SectionTitle>
        </SectionHeader>
        <SectionContent>
          {sets.length ? (
            <ul className="grid gap-3 @3xl:grid-cols-2">
              {sets.map(([name, set]) => (
                <li key={name} className="flex flex-col gap-3 rounded-lg border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{name}</p>
                    {set.teraTypes?.length ? (
                      <div className="flex gap-1" aria-label="Types Téracristal">
                        {set.teraTypes.map((id) => (
                          <TypeBadge key={id} identifier={id} label={names.types[id]} />
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <FactList className="@lg:grid-cols-2">
                    {set.item ? (
                      <Fact label="Objet">
                        <span className="inline-flex items-center gap-1">
                          <ItemSprite identifier={[set.item].flat()[0]!} />
                          {options(set.item, names.items)}
                        </span>
                      </Fact>
                    ) : null}
                    {set.ability ? (
                      <Fact label="Talent">{options(set.ability, names.abilities)}</Fact>
                    ) : null}
                    {set.nature ? (
                      <Fact label="Nature">
                        {[set.nature].flat().map(formatNature).join(" / ")}
                      </Fact>
                    ) : null}
                    {set.evs ? (
                      <Fact label="EV">
                        {[set.evs].flat().map((evs, index) => (
                          <span key={index} className="flex flex-wrap items-center gap-x-2">
                            {index > 0 ? <span className="text-muted-foreground">ou</span> : null}
                            <Evs evs={evs} />
                          </span>
                        ))}
                      </Fact>
                    ) : null}
                  </FactList>
                  <ol className="grid gap-1 @lg:grid-cols-2">
                    {set.moves.map((move, index) => {
                      // Plusieurs options : la teinte suit la première.
                      const moveType = names.moveTypes[[move].flat()[0] ?? ""];
                      return (
                        <li
                          key={index}
                          data-type={moveType}
                          className="flex items-center gap-2 rounded-md border px-2 py-1 text-sm type-pill"
                        >
                          {moveType ? (
                            <TypeBadge identifier={moveType} label={names.types[moveType]} />
                          ) : null}
                          {options(move, names.moves)}
                        </li>
                      );
                    })}
                  </ol>
                </li>
              ))}
            </ul>
          ) : (
            <SectionEmpty>
              {format.mode === "vgc"
                ? "Smogon ne publie pas d’analyse pour les formats VGC : voir les options les plus jouées."
                : "Aucune analyse Smogon pour ce Pokémon dans ce format."}
            </SectionEmpty>
          )}
        </SectionContent>
      </Section>

      <Section id="options">
        <SectionHeader>
          <SectionTitle>Options les plus jouées</SectionTitle>
        </SectionHeader>
        <SectionContent>
          <div className="grid gap-6 @3xl:grid-cols-2">
            <ShareList
              title="Attaques"
              shares={data.moves}
              names={names.moves}
              type={(id) => names.moveTypes[id]}
              icon={(id) =>
                names.moveTypes[id] ? (
                  <TypeBadge
                    identifier={names.moveTypes[id]}
                    label={names.types[names.moveTypes[id]]}
                  />
                ) : null
              }
            />
            <div className="flex flex-col gap-6">
              <ShareList
                title="Objets"
                shares={data.items}
                names={names.items}
                icon={(id) => <ItemSprite identifier={id} className="size-6" />}
              />
              <ShareList title="Talents" shares={data.abilities} names={names.abilities} />
              <ShareList
                title="Téracristal"
                shares={data.teraTypes}
                names={names.types}
                type={(id) => id}
                icon={(id) => <TypeBadge identifier={id} label={names.types[id]} />}
              />
              {spreads.length ? (
                <ShareList
                  title="Natures et EV"
                  shares={Object.fromEntries(spreads)}
                  names={{}}
                  label={(spread) => {
                    const { nature, evs } = parseSpread(spread);
                    return (
                      <span className="flex flex-wrap items-center gap-x-2">
                        <span className="font-medium">{nature}</span>
                        <Evs evs={evs} />
                      </span>
                    );
                  }}
                />
              ) : null}
            </div>
          </div>
        </SectionContent>
      </Section>

      <div className="grid items-start gap-6 @3xl:grid-cols-2">
        <Section id="coequipiers">
          <SectionHeader>
            <SectionTitle>Coéquipiers fréquents</SectionTitle>
          </SectionHeader>
          <SectionContent>
            <PokemonList
              formatId={format.id}
              entries={data.teammates.map((entry) => ({
                ...entry,
                detail: formatShare(entry.share),
              }))}
              empty="Aucun coéquipier relevé."
            />
          </SectionContent>
        </Section>
        <Section id="menaces">
          <SectionHeader>
            <SectionTitle>Menaces</SectionTitle>
          </SectionHeader>
          <SectionContent>
            <PokemonList
              formatId={format.id}
              entries={data.counters.map((entry) => ({
                ...entry,
                detail: `${formatShare(entry.ko)} KO · ${formatShare(entry.switched)} retraits`,
              }))}
              empty="Pas assez de rencontres pour dégager des menaces."
            />
          </SectionContent>
        </Section>
      </div>
    </div>
  );
}

/** EV colorés par statistique : « ● 252 Att. ● 4 Déf. ● 252 Vit. ». */
function Evs({ evs }: { evs: Partial<Record<string, number>> }) {
  return evParts(evs).map(({ stat, value, label }) => (
    <span key={stat} data-stat={stat} className="inline-flex items-center gap-1 whitespace-nowrap">
      <span aria-hidden="true" className="size-2 rounded-full bg-(--stat)" />
      {value} {label}
    </span>
  ));
}

/** Options d'un emplacement avec leur part d'usage, en barres. */
function ShareList({
  title,
  shares,
  names,
  icon,
  type,
  label = (id) => nameOf(names, id),
}: {
  title: string;
  shares: Record<string, number>;
  names: Record<string, string>;
  icon?: (id: string) => ReactNode;
  /** Type dont la barre prend la couleur (attaques, Téracristal). */
  type?: (id: string) => string | undefined;
  label?: (id: string) => ReactNode;
}) {
  const entries = Object.entries(shares).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return null;

  return (
    <div className="flex flex-col gap-2">
      <h3 className="label-mono text-muted-foreground">{title}</h3>
      <dl className="flex flex-col gap-1.5">
        {entries.map(([id, share]) => (
          <div
            key={id}
            data-type={type?.(id)}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1"
          >
            <dt className="flex min-w-0 items-center gap-2 text-sm">
              {icon?.(id)}
              <span className="min-w-0 truncate">{label(id)}</span>
            </dt>
            <dd className="font-mono text-xs tabular-nums">{formatShare(share)}</dd>
            <div className="col-span-full h-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full w-(--share) rounded-full bg-(--type,var(--primary))"
                style={{ "--share": `${Math.min(share, 1) * 100}%` } as CSSProperties}
              />
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Variétés liées à leur propre analyse dans le même format. */
function PokemonList({
  formatId,
  entries,
  empty,
}: {
  formatId: string;
  entries: PokemonAnalysisData["teammates"][number] extends infer T
    ? (Omit<T, "share"> & { detail: string })[]
    : never;
  empty: string;
}) {
  if (!entries.length) return <SectionEmpty>{empty}</SectionEmpty>;

  return (
    <ul className="flex flex-col">
      {entries.map((entry) => (
        <li key={entry.id} className="border-b border-dashed last:border-b-0">
          <Link
            to="/strategie/formats/$formatId/pokemon/$pokemonId"
            params={{ formatId, pokemonId: entry.identifier }}
            className="flex items-center gap-3 py-1 hover:underline"
          >
            <PokemonSprite pokemonId={entry.id} />
            <span className="min-w-0 flex-1 truncate">
              {formatVarietyName(entry.name, entry.formSuffix)}
            </span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {entry.detail}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
