import { Button } from "@pokedata/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useMatch, useNavigate } from "@tanstack/react-router";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { EntryHero, EntryHeroFacts } from "@/components/entry-hero";
import { Fact, FactList } from "@/components/fact-list";
import { GenerationSelect } from "@/components/generation-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/motion/popover";
import { PageHeader, PageTitle } from "@/components/page-header";
import { formatMeasurement } from "@/features/pokedex/detail-format";
import { PokemonMemberActions } from "@/features/member/pokemon-actions";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { DexNumber, formatDexNumber } from "@/features/pokedex/dex-number";
import { PokemonArtwork } from "@/features/pokedex/pokemon-artwork";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { pokedexIndexOptions } from "@/features/pokedex/queries";
import { LATEST_GENERATION, type PokemonSearch } from "@/features/pokedex/search";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";
import { play } from "cuelume";
import { useId, type ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@pokedata/ui/components/select";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";

const ROUTE = "/pokedex/$pokemonId/";

/**
 * Pokémon précédent et suivant dans l'ordre du Pokédex, filtres conservés.
 * Rendu dans la barre du shell, hors de la fiche : lit la route au lieu du contexte.
 */
// Type de retour explicite : `ITEMS_COLUMNS` l'importe, qui type à son tour l'arbre des routes.
export function PokemonPager(): ReactNode {
  const match = useMatch({ from: ROUTE, shouldThrow: false });
  return match ? (
    <PokemonPagerLinks identifier={match.params.pokemonId} search={match.search} />
  ) : null;
}

function PokemonPagerLinks({ identifier, search }: { identifier: string; search: PokemonSearch }) {
  const { data: index } = useSuspenseQuery(
    pokedexIndexOptions({ locale: "fr", generationId: search.gen }),
  );
  const position = index.entries.findIndex((entry) => entry.identifier === identifier);
  const previous = position > 0 ? index.entries[position - 1] : undefined;
  const next = position >= 0 ? index.entries[position + 1] : undefined;

  return (
    <nav
      aria-label="Pokémon précédent et suivant"
      className="flex min-w-0 flex-1 items-center justify-between gap-2"
    >
      {previous ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-auto min-w-0 shrink @max-lg:[&_img]:size-9 @lg:[&_img]:size-12"
          nativeButton={false}
          render={
            <Link
              from={ROUTE}
              to="/pokedex/$pokemonId"
              params={{ pokemonId: previous.identifier }}
              search={search}
              onClick={() => play("navigate", { direction: "back", emphasis: "subtle" })}
            />
          }
        >
          <ChevronLeftIcon data-icon="inline-start" />
          <PokemonSprite pokemonId={previous.id} />
          <span className="truncate">{previous.name}</span>
        </Button>
      ) : (
        <span />
      )}
      {next ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-auto min-w-0 shrink @max-lg:[&_img]:size-9 @lg:[&_img]:size-12"
          nativeButton={false}
          render={
            <Link
              from={ROUTE}
              to="/pokedex/$pokemonId"
              params={{ pokemonId: next.identifier }}
              search={search}
              onClick={() => play("navigate", { direction: "forward", emphasis: "subtle" })}
            />
          }
        >
          <span className="truncate">{next.name}</span>
          <PokemonSprite pokemonId={next.id} />
          <ChevronRightIcon data-icon="inline-end" />
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}

/** En-tête de la fiche : illustration, identité, types et mensurations, puis les réglages. */
export function PokemonHero() {
  const { pokemon } = usePokemonDetail();
  const primaryType = pokemon.types[0]?.identifier;

  return (
    <EntryHero
      type={primaryType}
      watermark={formatDexNumber(pokemon.dexNumber)}
      artwork={
        <PokemonArtwork
          pokemonId={pokemon.id}
          type={primaryType}
          surface="mobile"
          className="size-24 @lg:size-44 @4xl:size-56"
        />
      }
      facts={
        <EntryHeroFacts>
          <Fact label="Pokédex">
            <DexNumber
              value={pokemon.dexNumber}
              className="font-sans font-medium tracking-normal"
            />
          </Fact>
          <Fact label="Taille">{formatMeasurement(pokemon.height, "m")}</Fact>
          <Fact label="Poids">{formatMeasurement(pokemon.weight, "kg")}</Fact>
          <Fact label="Gen">{pokemon.introducedIn}</Fact>
        </EntryHeroFacts>
      }
      actions={
        /* Sur mobile, les réglages et le suivi tiennent sur une seule ligne. */
        <div className="flex w-full items-end gap-2 @lg:w-auto @lg:flex-col @lg:items-end @lg:gap-3">
          <div className="flex min-w-0 flex-1 gap-2 @lg:flex-none @lg:justify-end @lg:gap-3">
            <PokemonGenerationSelect />
            <PokemonGameSelect />
          </div>
          <PokemonMemberActions pokemonId={pokemon.id} name={pokemon.name} />
        </div>
      }
    >
      <PageHeader>
        <PageTitle className="text-3xl leading-none @lg:text-4xl @4xl:text-5xl">
          <PokemonNames />
        </PageTitle>
        {pokemon.genus ? <p className="text-muted-foreground">{pokemon.genus}</p> : null}
        <div className="flex flex-wrap gap-2">
          {pokemon.types.map((entry) => (
            <TypeBadgeLink key={entry.slot} identifier={entry.identifier} label={entry.name} />
          ))}
        </div>
      </PageHeader>
    </EntryHero>
  );
}

const NAME_LANGUAGES = [
  { code: "fr", label: "Français" },
  { code: "en", label: "Anglais" },
  { code: "ja", label: "Japonais" },
];

/** Le nom ouvre ses traductions ; le japonais n'existe qu'après un `ingest:transform` récent. */
function PokemonNames() {
  const { pokemon } = usePokemonDetail();
  const nameIn = (language: string) =>
    pokemon.names.find((entry) => entry.language === language)?.name;
  const romaji = nameIn("ja-roma");

  return (
    <Popover side="bottom" align="start">
      <PopoverTrigger>
        <button
          type="button"
          title="Voir le nom dans d’autres langues"
          data-cuelume-open=""
          className="cursor-pointer rounded-sm text-left underline decoration-muted-foreground/30 decoration-dotted decoration-2 underline-offset-8 transition-colors outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {pokemon.name}
        </button>
      </PopoverTrigger>
      <PopoverContent aria-label="Noms du Pokémon" className="p-4">
        <FactList className="font-sans text-sm">
          {NAME_LANGUAGES.map(({ code, label }) => {
            const name = nameIn(code);
            if (!name) return null;
            return (
              <Fact key={code} label={label}>
                {name}
                {code === "ja" && romaji ? (
                  <span className="text-muted-foreground"> · {romaji}</span>
                ) : null}
              </Fact>
            );
          })}
        </FactList>
      </PopoverContent>
    </Popover>
  );
}

/** Génération consultée : change la fiche entière, l'onglet ouvert est conservé. */
function PokemonGenerationSelect() {
  const { pokemon, gen } = usePokemonDetail();
  const navigate = useNavigate({ from: ROUTE });

  return (
    <GenerationSelect
      hideLabel="narrow"
      value={gen}
      generations={pokemon.availableGenerations
        .map((entry) => entry.id)
        .filter((id) => id <= LATEST_GENERATION)}
      onValueChange={(next) =>
        // Les jeux changent avec la génération : le choix de jeu ne la suit pas.
        void navigate({ search: (previous) => ({ ...previous, gen: next, jeu: undefined }) })
      }
    />
  );
}

/** Jeu consulté dans la génération : filtre les attaques et les conditions d'évolution. */
function PokemonGameSelect() {
  const { games, game } = usePokemonDetail();
  const navigate = useNavigate({ from: ROUTE });
  const labelId = useId();

  if (games.length < 2) return null;
  const items = [
    { value: 0, label: "Tous les jeux" },
    ...games.map((id) => ({ value: id, label: VERSION_GROUPS[id]?.name ?? `Groupe ${id}` })),
  ];
  // Le sélecteur fermé montre le sigle (DEPS, EB…) ; la liste garde le nom complet.
  const shortLabel = (value: number) =>
    VERSION_GROUPS[value]?.short ?? items.find((item) => item.value === value)?.label;

  return (
    <div className="flex min-w-0 flex-col gap-2 @max-lg:flex-1">
      <span id={labelId} className="label-mono text-muted-foreground @max-lg:sr-only">
        Jeu
      </span>
      <Select
        items={items}
        value={game ?? 0}
        onValueChange={(next) =>
          void navigate({
            // 0 (« Tous les jeux ») s'écrit aussi : absent, le jeu de « ma partie » reviendrait.
            search: (previous) => ({ ...previous, jeu: next ?? 0 }),
            replace: true,
            resetScroll: false,
          })
        }
      >
        <SelectTrigger aria-labelledby={labelId} className="w-full @lg:min-w-40">
          <SelectValue>{(value: number) => shortLabel(value)}</SelectValue>
        </SelectTrigger>
        <SelectContent
          alignItemWithTrigger={false}
          align="end"
          className="w-auto min-w-(--anchor-width)"
        >
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
