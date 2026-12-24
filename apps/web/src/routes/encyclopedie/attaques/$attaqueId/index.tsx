import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { Fact, FactList } from "@/components/fact-list";
import { EntryBanner } from "@/components/entry-banner";
import { PageContainer } from "@/components/page-container";
import { PageMeta, PageTitle, PageTitleNote } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { EffectSection } from "@/features/encyclopedia/effect-section";
import { formatDamageClass, formatValue } from "@/features/encyclopedia/format";
import { moveDetailOptions, moveListOptions } from "@/features/encyclopedia/queries";
import { encyclopediaSearchSchema } from "@/features/encyclopedia/search";
import { missingEntry } from "@/features/played-game/missing-entry";
import {
  LEVEL_UP_METHOD,
  MOVE_METHOD_COLORS,
  formatLearnLevel,
  formatMoveMethod,
} from "@/features/pokedex/detail-format";
import { ColorPill } from "@/features/pokedex/game-version";
import { MoveCategoryIcon } from "@/features/pokedex/detail/moves";
import { PokemonLinkCard } from "@/features/pokedex/pokemon-link-card";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";

export const Route = createFileRoute("/encyclopedie/attaques/$attaqueId/")({
  validateSearch: encyclopediaSearchSchema,
  staticData: { itemsColumn: "attaques", detail: true },
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, params, deps }) => {
    const scope = { locale: "fr" as const, generationId: deps.gen };
    const [detail] = await Promise.all([
      context.queryClient.ensureQueryData(
        moveDetailOptions({ identifier: params.attaqueId, ...scope }),
      ),
      context.queryClient.ensureQueryData(moveListOptions(scope)),
    ]);
    if (!detail) throw missingEntry(deps.gen);
    return { name: detail.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name} · Attaques · Pokedata` : "Attaque · Pokedata" },
    ],
  }),
  component: Page,
});

function Page() {
  const { attaqueId } = Route.useParams();
  const { gen } = Route.useSearch();
  const { data } = useSuspenseQuery(
    moveDetailOptions({ identifier: attaqueId, locale: "fr", generationId: gen }),
  );
  if (!data) return null;

  return (
    <PageContainer className="max-w-5xl">
      <EntryBanner type={data.type.identifier}>
        <PageTitle>
          {data.name} <PageTitleNote>Gen {gen}</PageTitleNote>
        </PageTitle>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <TypeBadgeLink identifier={data.type.identifier} label={data.type.name} />
          <MoveCategoryIcon damageClass={data.damageClass} />
        </div>
        <PageMeta>Apparue en génération {data.introducedIn}</PageMeta>
      </EntryBanner>

      <Section id="caracteristiques">
        <SectionHeader>
          <SectionTitle>Caractéristiques</SectionTitle>
        </SectionHeader>
        <SectionContent>
          <div className="flex flex-col gap-5">
            {data.description ? (
              <p className="text-lg/relaxed text-pretty">{data.description}</p>
            ) : null}
            <FactList className="grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]">
              <Fact label="Type">{data.type.name}</Fact>
              <Fact label="Catégorie">{formatDamageClass(data.damageClass)}</Fact>
              <Fact label="Puissance">{formatValue(data.power)}</Fact>
              <Fact label="Précision">{formatValue(data.accuracy, " %")}</Fact>
              <Fact label="PP">{formatValue(data.pp)}</Fact>
              <Fact label="Priorité">
                {data.priority ? (data.priority > 0 ? `+${data.priority}` : data.priority) : "0"}
              </Fact>
              {data.effectChance ? <Fact label="Chance d’effet">{data.effectChance} %</Fact> : null}
            </FactList>
          </div>
        </SectionContent>
      </Section>

      {data.effect ? <EffectSection effect={data.effect} /> : null}

      <Section id="apprentissage">
        <SectionHeader>
          <SectionTitle>Pokémon qui l’apprennent</SectionTitle>
          <SectionDescription>
            {data.learners.length} Pokémon dans les jeux de la génération {gen}. Le niveau indiqué
            est le plus bas niveau d’apprentissage par montée de niveau.
          </SectionDescription>
        </SectionHeader>
        <SectionContent>
          {data.learners.length ? (
            <CardGrid>
              {data.learners.map((learner) => (
                <CardGridItem key={learner.id}>
                  <PokemonLinkCard
                    pokemonId={learner.id}
                    identifier={learner.identifier}
                    dexNumber={learner.dexNumber}
                    name={learner.name}
                    gen={gen}
                  >
                    <span className="flex flex-wrap gap-1">
                      {learner.methods.map((method) => (
                        <ColorPill
                          key={method}
                          color={MOVE_METHOD_COLORS[method]}
                          name={
                            method === LEVEL_UP_METHOD && learner.level !== null
                              ? `${learner.level > 1 ? "Niv. " : ""}${formatLearnLevel(learner.level)}`
                              : formatMoveMethod(method)
                          }
                        />
                      ))}
                    </span>
                  </PokemonLinkCard>
                </CardGridItem>
              ))}
            </CardGrid>
          ) : (
            <SectionEmpty>Aucun Pokémon n’apprend cette attaque en génération {gen}.</SectionEmpty>
          )}
        </SectionContent>
      </Section>
    </PageContainer>
  );
}
