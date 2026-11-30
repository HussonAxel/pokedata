import { Badge } from "@pokedata/ui/components/badge";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@pokedata/ui/components/item";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pokedata/ui/components/table";
import type { AppRouterOutputs } from "@pokedata/api/routers/index";
import { Link } from "@tanstack/react-router";
import { EyeOffIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { Fact, FactList } from "@/components/fact-list";
import { PageEyebrow, PageHeader, PageTitle } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { keepCustomDexTab } from "@/features/custom-dex/search";
import { CustomDexSprite } from "@/features/custom-dex/sprite";
import { STAT_LABELS, formatMeasurement, formatNumber } from "@/features/pokedex/detail-format";
import { MoveCategoryIcon } from "@/features/pokedex/detail/moves";
import { DexNumber } from "@/features/pokedex/dex-number";
import { PokemonArtwork } from "@/features/pokedex/pokemon-artwork";
import { statRange } from "@/features/pokedex/stat-range";
import { TypeBadge, TypeBadgeLink } from "@/features/pokedex/type-badge";

export type CustomDexPokemon = NonNullable<AppRouterOutputs["customDex"]["pokemon"]>;
type PokemonRef = CustomDexPokemon["evolvesTo"][number]["pokemon"];
type MoveRow = CustomDexPokemon["levelMoves"][number]["move"];

/** Les formules de statistiques sont celles de la cinquième génération. */
const STAT_GENERATION = 5;

/** Lien vers la fiche d'un Pokémon du même dex. */
function PokemonRefLink({
  dexId,
  pokemon,
  children,
}: {
  dexId: string;
  pokemon: PokemonRef;
  children?: ReactNode;
}) {
  return (
    <Item
      variant="outline"
      className="h-full flex-nowrap"
      render={
        <Link
          to="/dex-custom/$dexId/$pokemonId"
          params={{ dexId, pokemonId: pokemon.identifier }}
          search={(previous) => ({ q: previous.q, onglet: keepCustomDexTab(previous.onglet) })}
        />
      }
    >
      <ItemMedia>
        <CustomDexSprite spriteId={pokemon.spriteId} className="size-16" />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle>{pokemon.name}</ItemTitle>
        {pokemon.formLabel ? <ItemDescription>{pokemon.formLabel}</ItemDescription> : null}
        <span className="flex gap-1 [&_img]:size-4">
          {pokemon.types.map((identifier) => (
            <TypeBadge key={identifier} identifier={identifier} />
          ))}
        </span>
        {children}
      </ItemContent>
    </Item>
  );
}

export function CustomDexHero({ pokemon }: { pokemon: CustomDexPokemon }) {
  return (
    <div className="flex min-w-0 flex-col gap-5 @lg:flex-row">
      {pokemon.spriteId !== null ? (
        <PokemonArtwork
          pokemonId={pokemon.spriteId}
          type={pokemon.types[0]}
          className="size-32 shrink-0 @lg:size-44"
        />
      ) : null}
      <PageHeader className="justify-between gap-3">
        <div className="flex flex-col gap-2">
          <PageEyebrow>dex custom ( {pokemon.dex.title} )</PageEyebrow>
          <PageTitle className="leading-none">{pokemon.fullName}</PageTitle>
          <div className="flex flex-wrap items-center gap-2">
            {pokemon.types.map((identifier) => (
              <TypeBadgeLink key={identifier} identifier={identifier} />
            ))}
            {pokemon.kind === "power" ? <Badge variant="signal">Forme de puissance</Badge> : null}
          </div>
        </div>
        <FactList className="grid-flow-col justify-start">
          {pokemon.nationalId !== null ? (
            <Fact label="Pokédex">
              <DexNumber
                value={pokemon.nationalId}
                className="font-sans font-medium tracking-normal"
              />
            </Fact>
          ) : null}
          <Fact label="Taille">{formatMeasurement(pokemon.facts.height, "m")}</Fact>
          <Fact label="Poids">{formatMeasurement(pokemon.facts.weight, "kg")}</Fact>
          {pokemon.speciesIdentifier ? (
            <Fact label="Pokédex national">
              <Link
                to="/pokedex/$pokemonId"
                params={{ pokemonId: pokemon.speciesIdentifier }}
                className="underline decoration-dotted underline-offset-4 hover:decoration-solid"
              >
                Fiche officielle
              </Link>
            </Fact>
          ) : null}
        </FactList>
      </PageHeader>
    </div>
  );
}

/** Une forme de puissance garde l'apparence de son espèce et prend les données d'une évolution. */
export function PowerFormNotice({ pokemon }: { pokemon: CustomDexPokemon }) {
  if (pokemon.kind !== "power" || !pokemon.powerOf) return null;

  return (
    <Section id="puissance">
      <SectionHeader>
        <SectionTitle>Forme de puissance</SectionTitle>
        <SectionDescription>
          {pokemon.name} garde son apparence, mais prend les statistiques, les types, les talents et
          les attaques de {pokemon.powerOf.name}. Elle s’obtient quand le jeu propose l’évolution,
          en répondant oui à la deuxième question.
        </SectionDescription>
      </SectionHeader>
      <SectionContent>
        <CardGrid>
          {pokemon.baseForm ? (
            <CardGridItem>
              <PokemonRefLink dexId={pokemon.dex.slug} pokemon={pokemon.baseForm}>
                <ItemDescription>Forme de base</ItemDescription>
              </PokemonRefLink>
            </CardGridItem>
          ) : null}
          <CardGridItem>
            <PokemonRefLink dexId={pokemon.dex.slug} pokemon={pokemon.powerOf}>
              <ItemDescription>Modèle de la forme</ItemDescription>
            </PokemonRefLink>
          </CardGridItem>
        </CardGrid>
      </SectionContent>
    </Section>
  );
}

export function CustomDexAbilities({ pokemon }: { pokemon: CustomDexPokemon }) {
  return (
    <Section id="talents">
      <SectionHeader>
        <SectionTitle>Talents</SectionTitle>
      </SectionHeader>
      <SectionContent>
        {pokemon.abilities.length ? (
          <CardGrid>
            {pokemon.abilities.map((ability) => (
              <CardGridItem key={`${ability.name}-${ability.hidden}`}>
                <Item
                  variant="outline"
                  className="h-full"
                  render={
                    ability.identifier ? (
                      <Link
                        to="/encyclopedie/talents/$talentId"
                        params={{ talentId: ability.identifier }}
                      />
                    ) : undefined
                  }
                >
                  <ItemContent>
                    <ItemTitle>{ability.name}</ItemTitle>
                    {ability.description ? (
                      <ItemDescription>{ability.description}</ItemDescription>
                    ) : null}
                    {ability.hidden ? (
                      <Badge variant="signal">
                        <EyeOffIcon data-icon="inline-start" />
                        Talent caché
                      </Badge>
                    ) : null}
                  </ItemContent>
                </Item>
              </CardGridItem>
            ))}
          </CardGrid>
        ) : (
          <SectionEmpty>Aucun talent renseigné.</SectionEmpty>
        )}
      </SectionContent>
    </Section>
  );
}

export function CustomDexStats({ pokemon }: { pokemon: CustomDexPokemon }) {
  return (
    <Section id="statistiques">
      <SectionHeader>
        <SectionTitle>Statistiques de base</SectionTitle>
      </SectionHeader>
      <SectionContent>
        <dl className="flex flex-col gap-3">
          {pokemon.stats.map((line) => {
            const range = statRange(line.identifier, line.value, STAT_GENERATION);
            return (
              <div
                key={line.identifier}
                className="grid grid-cols-[minmax(0,7rem)_3ch_minmax(0,1fr)_3ch_3ch] items-center gap-3"
              >
                <dt className="label-mono text-muted-foreground">
                  {STAT_LABELS[line.identifier] ?? line.identifier}
                </dt>
                <dd className="text-right font-dot text-base font-black tabular-nums">
                  {line.value}
                </dd>
                <dd aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    data-stat={line.identifier}
                    className="h-full w-(--stat-width) rounded-full bg-(--stat)"
                    style={
                      {
                        "--stat-width": `${Math.min((line.value / 255) * 100, 100)}%`,
                      } as CSSProperties
                    }
                  />
                </dd>
                <dd className="text-right text-xs text-muted-foreground tabular-nums">
                  <span className="sr-only">minimum </span>
                  {range.min}
                </dd>
                <dd className="text-right text-xs text-muted-foreground tabular-nums">
                  <span className="sr-only">maximum </span>
                  {range.max}
                </dd>
              </div>
            );
          })}
          <div className="grid grid-cols-[minmax(0,7rem)_3ch_minmax(0,1fr)_3ch_3ch] items-center gap-3 border-t border-dashed pt-3">
            <dt className="label-mono">Total</dt>
            <dd className="text-right font-dot text-base font-black tabular-nums">
              {pokemon.statTotal}
            </dd>
            <span
              aria-hidden="true"
              className="col-start-4 text-right label-mono text-muted-foreground"
            >
              Min
            </span>
            <span aria-hidden="true" className="text-right label-mono text-muted-foreground">
              Max
            </span>
          </div>
        </dl>
      </SectionContent>
    </Section>
  );
}

function formatFemaleRate(rate: number | null) {
  if (rate === null) return "Asexué";
  return `${formatNumber(100 - rate)} % mâles · ${formatNumber(rate)} % femelles`;
}

export function CustomDexFacts({ pokemon }: { pokemon: CustomDexPokemon }) {
  const { facts } = pokemon;

  return (
    <Section id="donnees">
      <SectionHeader>
        <SectionTitle>Données de jeu</SectionTitle>
      </SectionHeader>
      <SectionContent>
        <FactList className="@md:grid-cols-2 @3xl:grid-cols-3">
          <Fact label="Taux de capture">{facts.catchRate}</Fact>
          <Fact label="Expérience de base">{facts.baseExp}</Fact>
          <Fact label="Sexe">{formatFemaleRate(facts.femaleRate)}</Fact>
          <Fact label="Courbe d’expérience">{facts.growthRate}</Fact>
          <Fact label="Bonheur de départ">{facts.baseFriendship}</Fact>
          <Fact label="Éclosion">{facts.hatchCycles} cycles</Fact>
          <Fact label="Groupes d’œufs">
            {facts.eggGroups.map((group, index) => (
              <span key={group.name}>
                {index ? ", " : null}
                {group.identifier ? (
                  <Link
                    to="/encyclopedie/groupes-oeufs/$groupeId"
                    params={{ groupeId: group.identifier }}
                    className="underline decoration-dotted underline-offset-4 hover:decoration-solid"
                  >
                    {group.name}
                  </Link>
                ) : (
                  group.name
                )}
              </span>
            ))}
          </Fact>
          <Fact label="Points d’effort">
            {facts.evYield.length
              ? facts.evYield
                  .map(
                    (entry) =>
                      `${entry.value} ${STAT_LABELS[entry.identifier] ?? entry.identifier}`,
                  )
                  .join(", ")
              : "Aucun"}
          </Fact>
          <Fact label="Objets tenus (sauvage)">
            {facts.heldItems.length
              ? facts.heldItems.map((item) => `${item.name} · ${item.rarity}`).join(", ")
              : "Aucun"}
          </Fact>
        </FactList>
      </SectionContent>
    </Section>
  );
}

function MoveTable({
  rows,
  first,
}: {
  rows: { key: string; first: ReactNode; move: MoveRow }[];
  first: string;
}) {
  return (
    <Table className="min-w-[40rem]">
      <TableHeader>
        <TableRow>
          <TableHead className="text-right">{first}</TableHead>
          <TableHead>Attaque</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Cat.</TableHead>
          <TableHead className="text-right">Puissance</TableHead>
          <TableHead className="text-right">Précision</TableHead>
          <TableHead className="text-right">PP</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ key, first: label, move }) => (
          <TableRow key={key}>
            <TableCell variant="numeric">{label}</TableCell>
            <TableCell variant="label">
              {move.identifier ? (
                <Link
                  to="/encyclopedie/attaques/$attaqueId"
                  params={{ attaqueId: move.identifier }}
                  className="hover:underline"
                >
                  {move.name}
                </Link>
              ) : (
                move.name
              )}
            </TableCell>
            <TableCell>
              <TypeBadgeLink identifier={move.type} />
            </TableCell>
            <TableCell>
              <MoveCategoryIcon damageClass={move.category} />
            </TableCell>
            <TableCell variant="numeric">{move.power ?? "—"}</TableCell>
            <TableCell variant="numeric">{move.accuracy ?? "—"}</TableCell>
            <TableCell variant="numeric">{move.pp}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Niveau 0 : apprise en évoluant ; niveau 1 : attaque de départ. */
function formatLevel(level: number) {
  if (level === 0) return "Évolution";
  if (level === 1) return "Départ";
  return level;
}

export function CustomDexMoves({ pokemon }: { pokemon: CustomDexPokemon }) {
  const sections = [
    {
      id: "attaques-niveau",
      title: "Par montée de niveau",
      first: "Niveau",
      rows: pokemon.levelMoves.map((entry, index) => ({
        key: `${index}`,
        first: formatLevel(entry.level),
        move: entry.move,
      })),
    },
    {
      id: "attaques-ct",
      title: "Par CT et CS",
      first: "Objet",
      rows: pokemon.machines.map((entry) => ({
        key: entry.label,
        first: entry.label,
        move: entry.move,
      })),
    },
    {
      id: "attaques-oeuf",
      title: "Par reproduction",
      first: "",
      rows: pokemon.eggMoves.map((move, index) => ({ key: `${index}`, first: "", move })),
    },
  ];

  return (
    <>
      {sections.map((section) => (
        <Section key={section.id} id={section.id}>
          <SectionHeader>
            <SectionTitle>{section.title}</SectionTitle>
            <SectionDescription>
              {section.rows.length} attaque{section.rows.length > 1 ? "s" : ""}
            </SectionDescription>
          </SectionHeader>
          <SectionContent className="overflow-x-auto">
            {section.rows.length ? (
              <MoveTable rows={section.rows} first={section.first} />
            ) : (
              <SectionEmpty>Aucune attaque.</SectionEmpty>
            )}
          </SectionContent>
        </Section>
      ))}
    </>
  );
}

export function CustomDexFamily({ pokemon }: { pokemon: CustomDexPokemon }) {
  const dexId = pokemon.dex.slug;
  const groups = [
    {
      id: "evolue-de",
      title: "Évolue de",
      items: pokemon.evolvesFrom.map((entry) => ({ pokemon: entry.pokemon, note: entry.method })),
    },
    {
      id: "evolue-en",
      title: pokemon.kind === "power" ? "Évolue comme son modèle en" : "Évolue en",
      items: pokemon.evolvesTo.map((entry) => ({ pokemon: entry.pokemon, note: entry.method })),
    },
    {
      id: "formes",
      title: "Autres formes",
      items: pokemon.forms.map((entry) => ({ pokemon: entry, note: null })),
    },
    {
      id: "formes-puissance",
      title: "Formes de puissance",
      description:
        "Apparence de l’espèce, avec les données d’une de ses évolutions : à choisir quand le jeu propose d’évoluer.",
      items: pokemon.powerForms.map((entry) => ({ pokemon: entry, note: null })),
    },
  ].filter((group) => group.items.length);

  if (!groups.length) {
    return (
      <Section id="famille">
        <SectionHeader>
          <SectionTitle>Famille</SectionTitle>
        </SectionHeader>
        <SectionContent>
          <SectionEmpty>Ce Pokémon n’évolue pas et n’a pas d’autre forme.</SectionEmpty>
        </SectionContent>
      </Section>
    );
  }

  return (
    <>
      {groups.map((group) => (
        <Section key={group.id} id={group.id}>
          <SectionHeader>
            <SectionTitle>{group.title}</SectionTitle>
            {"description" in group ? (
              <SectionDescription>{group.description}</SectionDescription>
            ) : null}
          </SectionHeader>
          <SectionContent>
            <CardGrid>
              {group.items.map((item, index) => (
                <CardGridItem key={`${item.pokemon.identifier}-${index}`}>
                  <PokemonRefLink dexId={dexId} pokemon={item.pokemon}>
                    {item.note ? <ItemDescription>{item.note}</ItemDescription> : null}
                  </PokemonRefLink>
                </CardGridItem>
              ))}
            </CardGrid>
          </SectionContent>
        </Section>
      ))}
    </>
  );
}

export function CustomDexEncounters({ pokemon }: { pokemon: CustomDexPokemon }) {
  const total = new Set(pokemon.encounters.map((entry) => entry.location.identifier)).size;

  return (
    <Section id="rencontres">
      <SectionHeader>
        <SectionTitle>Lieux de capture</SectionTitle>
        <SectionDescription>
          {total
            ? `Rencontre à l’état sauvage dans ${total} lieu${total > 1 ? "x" : ""}. Le taux est la probabilité qu’une rencontre de ce mode soit ce Pokémon.`
            : null}
        </SectionDescription>
      </SectionHeader>
      <SectionContent className="overflow-x-auto">
        {pokemon.encounters.length ? (
          <Table className="min-w-[40rem]">
            <TableHeader>
              <TableRow>
                <TableHead>Lieu</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Saison</TableHead>
                <TableHead className="text-right">Niveaux</TableHead>
                <TableHead className="text-right">Taux</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pokemon.encounters.map((entry, index) => (
                <TableRow key={index}>
                  <TableCell variant="label">
                    <Link
                      to="/dex-custom/$dexId/lieux/$lieuId"
                      params={{ dexId: pokemon.dex.slug, lieuId: entry.location.identifier }}
                      className="hover:underline"
                    >
                      {entry.location.name}
                    </Link>
                    {entry.area ? (
                      <span className="text-muted-foreground"> · {entry.area}</span>
                    ) : null}
                  </TableCell>
                  <TableCell variant="muted">{entry.method}</TableCell>
                  <TableCell variant="muted">{entry.season ?? "Toute l’année"}</TableCell>
                  <TableCell variant="numeric">
                    {entry.minLevel === entry.maxLevel
                      ? entry.minLevel
                      : `${entry.minLevel}–${entry.maxLevel}`}
                  </TableCell>
                  <TableCell variant="numeric">{entry.rate} %</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <SectionEmpty>
            Ce Pokémon n’apparaît dans aucune table de rencontre sauvage : il s’obtient autrement
            (évolution, don, échange, événement).
          </SectionEmpty>
        )}
      </SectionContent>
    </Section>
  );
}
