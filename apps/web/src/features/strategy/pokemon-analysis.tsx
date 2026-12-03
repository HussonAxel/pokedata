import type { AppRouterOutputs } from "@pokedata/api/routers/index";
import {
  PreviewCard,
  PreviewCardPanel,
  PreviewCardTrigger,
} from "@pokedata/ui/components/preview-card";
import { Link } from "@tanstack/react-router";
import {
  cloneElement,
  Fragment,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";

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
import { TypeBadge, TypeBadgeLink } from "@/features/pokedex/type-badge";
import {
  evParts,
  formatNature,
  formatShare,
  natureEffect,
  parseSpread,
} from "@/features/strategy/format";

export type PokemonAnalysisData = NonNullable<AppRouterOutputs["strategy"]["analysis"]>;
type Option = string | string[] | undefined;

const nameOf = (names: Record<string, string>, id: string) => names[id] ?? id;

type Kind = "move" | "item" | "ability" | "type";
type LinkTo = (id: string, className: string) => ReactElement;

/** Lien vers la fiche encyclopédie d'un élément, à la génération du format. */
const catalogLink =
  (kind: Kind, gen: number): LinkTo =>
  (id, className) => {
    switch (kind) {
      case "move":
        return (
          <Link
            to="/encyclopedie/attaques/$attaqueId"
            // `hidden-power-ice` n'est qu'une variante d'affichage de Puissance Cachée.
            params={{ attaqueId: id.startsWith("hidden-power-") ? "hidden-power" : id }}
            search={{ gen }}
            className={className}
          />
        );
      case "item":
        return (
          <Link
            to="/encyclopedie/objets/$objetId"
            params={{ objetId: id }}
            search={{ gen }}
            className={className}
          />
        );
      case "ability":
        return (
          <Link
            to="/encyclopedie/talents/$talentId"
            params={{ talentId: id }}
            search={{ gen }}
            className={className}
          />
        );
      case "type":
        return (
          <Link
            to="/encyclopedie/types/$typeId"
            params={{ typeId: id }}
            search={{ gen }}
            className={className}
          />
        );
    }
  };

/** Analyse compétitive d'une variété dans un format : partagée par la fiche et la page Stratégie. */
export function PokemonAnalysis({ data }: { data: PokemonAnalysisData }) {
  const { names, format } = data;
  const sets = Object.entries(data.sets);
  const spreads = Object.entries(data.spreads).slice(0, 6);
  const linkTo = (kind: Kind) => catalogLink(kind, format.generationId);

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
                          <TypeBadgeLink key={id} identifier={id} label={names.types[id]} />
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <FactList className="@lg:grid-cols-2">
                    {set.item ? (
                      <Fact label="Objet">
                        <span className="inline-flex items-center gap-1">
                          <ItemSprite identifier={[set.item].flat()[0]!} />
                          <DescribedOptions
                            value={set.item}
                            names={names.items}
                            descriptions={names.itemDescriptions}
                            link={linkTo("item")}
                          />
                        </span>
                      </Fact>
                    ) : null}
                    {set.ability ? (
                      <Fact label="Talent">
                        <DescribedOptions
                          value={set.ability}
                          names={names.abilities}
                          descriptions={names.abilityDescriptions}
                          link={linkTo("ability")}
                        />
                      </Fact>
                    ) : null}
                    {set.nature ? (
                      <Fact label="Nature">
                        {[set.nature].flat().map((nature, index) => (
                          <span key={nature} className="flex flex-wrap items-center gap-x-2">
                            {index > 0 ? <span className="text-muted-foreground">ou</span> : null}
                            <Nature nature={nature} />
                          </span>
                        ))}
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
                      const ids = [move].flat();
                      const moveType = names.moveTypes[ids[0] ?? ""];
                      const pill =
                        "flex h-full items-center gap-2 rounded-md border px-2 py-1 text-sm type-pill";
                      const badge = moveType ? (
                        <TypeBadge identifier={moveType} label={names.types[moveType]} />
                      ) : null;
                      // Une seule option : toute la pastille ouvre la description.
                      return ids.length === 1 ? (
                        <li key={index} data-type={moveType}>
                          <Described
                            description={names.moveDescriptions[ids[0]!]}
                            render={linkTo("move")(
                              ids[0]!,
                              `group cursor-pointer transition hover:brightness-125 ${pill}`,
                            )}
                          >
                            {badge}
                            <span className={DESCRIBED_HINT}>{nameOf(names.moves, ids[0]!)}</span>
                          </Described>
                        </li>
                      ) : (
                        <li key={index} data-type={moveType} className={pill}>
                          {badge}
                          <span>
                            <DescribedOptions
                              value={move}
                              names={names.moves}
                              descriptions={names.moveDescriptions}
                              link={linkTo("move")}
                            />
                          </span>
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
          <div className="grid gap-8 @3xl:grid-cols-2 @3xl:gap-x-12">
            <ShareList
              title="Attaques"
              shares={data.moves}
              names={names.moves}
              link={linkTo("move")}
              icon={(id) =>
                names.moveTypes[id] ? (
                  <TypeBadge
                    identifier={names.moveTypes[id]}
                    label={names.types[names.moveTypes[id]]}
                  />
                ) : null
              }
            />
            <div className="flex flex-col gap-8">
              <ShareList
                title="Objets"
                shares={data.items}
                names={names.items}
                link={linkTo("item")}
                icon={(id) => <ItemSprite identifier={id} className="size-6" />}
              />
              <ShareList
                title="Talents"
                shares={data.abilities}
                names={names.abilities}
                link={linkTo("ability")}
              />
              <ShareList
                title="Téracristal"
                shares={data.teraTypes}
                names={names.types}
                link={linkTo("type")}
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

/** Soulignement pointillé signalant une infobulle, comme sur le nom du Pokémon. */
const DESCRIBED_HINT =
  "cursor-pointer underline decoration-muted-foreground/30 decoration-dotted decoration-2 underline-offset-4 transition-colors hover:decoration-foreground group-hover:decoration-foreground";

/** Élément ouvrant sa description au survol, comme les tables d'attaques et de talents. */
function Described({
  description,
  render,
  children,
}: {
  description: string | undefined;
  render: ReactElement;
  children: ReactNode;
}) {
  return (
    <PreviewCard>
      <PreviewCardTrigger delay={250} closeDelay={200} render={render}>
        {children}
      </PreviewCardTrigger>
      <PreviewCardPanel side="top">
        <p>{description ?? "Aucune description française disponible pour cette génération."}</p>
      </PreviewCardPanel>
    </PreviewCard>
  );
}

/** Options d'un emplacement, chacune liée à sa fiche avec sa description : « Cran / Garde Magik ». */
function DescribedOptions({
  value,
  names,
  descriptions,
  link,
}: {
  value: Option;
  names: Record<string, string>;
  descriptions: Record<string, string>;
  link: LinkTo;
}) {
  return [value ?? []].flat().map((id, index) => (
    <Fragment key={id}>
      {index > 0 ? " / " : null}
      <Described description={descriptions[id]} render={link(id, DESCRIBED_HINT)}>
        {nameOf(names, id)}
      </Described>
    </Fragment>
  ));
}

/** Nature et son effet : « Rigide +Att. −Att. Spé. », hausse en vert, baisse en rouge. */
function Nature({ nature }: { nature: string }) {
  const effect = natureEffect(nature);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {formatNature(nature)}
      {effect ? (
        <span className="inline-flex gap-x-2 text-xs whitespace-nowrap">
          <span className="text-success">+{effect.up.label}</span>
          <span className="text-destructive">−{effect.down.label}</span>
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">neutre</span>
      )}
    </span>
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
  link,
  label = (id) => nameOf(names, id),
}: {
  title: string;
  shares: Record<string, number>;
  names: Record<string, string>;
  icon?: (id: string) => ReactNode;
  label?: (id: string) => ReactNode;
  /** Fiche de l'option : toute la ligne devient un lien. */
  link?: LinkTo;
}) {
  const entries = Object.entries(shares).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return null;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="label-mono text-muted-foreground">{title}</h3>
      <ul className="flex flex-col gap-1">
        {entries.map(([id, share]) => {
          const row =
            "-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-md px-2 py-1";
          const content = (
            <>
              <span className="flex min-w-0 items-center gap-2 text-sm">
                {icon?.(id)}
                <span className="min-w-0 truncate group-hover:underline">{label(id)}</span>
              </span>
              <span className="font-mono text-xs tabular-nums">{formatShare(share)}</span>
              <span className="col-span-full h-1 overflow-hidden rounded-full bg-muted">
                <span
                  // Longueur et intensité suivent toutes deux la part d'usage.
                  className="block h-full w-(--share) rounded-full bg-primary opacity-(--strength)"
                  style={
                    {
                      "--share": `${Math.min(share, 1) * 100}%`,
                      "--strength": 0.25 + Math.min(share, 1) * 0.75,
                    } as CSSProperties
                  }
                />
              </span>
            </>
          );
          return (
            <li key={id}>
              {link ? (
                cloneElement(
                  link(
                    id,
                    `group cursor-pointer transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring ${row}`,
                  ),
                  {},
                  content,
                )
              ) : (
                <div className={row}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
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
            className="group -mx-2 flex items-center gap-3 rounded-md px-2 py-1 transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PokemonSprite pokemonId={entry.id} />
            <span className="min-w-0 flex-1 truncate group-hover:underline">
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
