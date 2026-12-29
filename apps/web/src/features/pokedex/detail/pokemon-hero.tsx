import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@pokedata/ui/components/select";
import { Toggle } from "@pokedata/ui/components/toggle";
import { Link, useNavigate } from "@tanstack/react-router";
import { SparklesIcon } from "lucide-react";

import { EntryHero } from "@/components/entry-hero";
import { Fact, FactList } from "@/components/fact-list";
import { GenerationSelect } from "@/components/generation-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/motion/popover";
import { PageTitle } from "@/components/page-header";
import { PokemonMemberActions } from "@/features/member/pokemon-actions";
import { formatMeasurement } from "@/features/pokedex/detail-format";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { formatDexNumber } from "@/features/pokedex/dex-number";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";
import { PokemonArtwork } from "@/features/pokedex/pokemon-artwork";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { LATEST_GENERATION } from "@/features/pokedex/search";
import { illustrationUrl, preloadImage } from "@/features/pokedex/sprites";
import { describePokemon } from "@/features/pokedex/summary";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";

const ROUTE = "/pokedex/$pokemonId/";

/**
 * En-tête de la fiche : le Pokémon, et ce qu'on vient chercher en
 * premier — qui il est, ce qu'il craint, ses formes, et s'il est capturé.
 */
export function PokemonHero() {
  const { pokemon, shiny, setShiny } = usePokemonDetail();
  const preloadOpposite = () => preloadImage(illustrationUrl(pokemon.id, "hero", !shiny));

  return (
    <EntryHero
      artwork={
        <div className="flex flex-col items-center gap-2">
          <PokemonArtwork
            pokemonId={pokemon.id}
            shiny={shiny}
            surface="none"
            className="size-36 @3xl:size-72 @5xl:size-80"
          />
          <Toggle
            variant="outline"
            size="sm"
            pressed={shiny}
            onPressedChange={setShiny}
            onPointerEnter={preloadOpposite}
            onFocus={preloadOpposite}
            title={shiny ? "Afficher la version normale" : "Afficher la version chromatique"}
            data-sound="select"
          >
            <SparklesIcon aria-hidden="true" />
            Chromatique
          </Toggle>
        </div>
      }
      settings={
        <>
          <PokemonGenerationSelect />
          <PokemonGameSelect />
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="caption text-muted-foreground">
            <span className="sr-only">Numéro </span>
            {formatDexNumber(pokemon.dexNumber)}
            {pokemon.genus ? ` · ${pokemon.genus}` : null}
          </p>
          <PageTitle>
            <PokemonNames />
          </PageTitle>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap gap-1.5">
            {pokemon.types.map((entry) => (
              <TypeBadgeLink key={entry.slot} identifier={entry.identifier} label={entry.name} />
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="sr-only">Taille et poids : </span>
            {formatMeasurement(pokemon.height, "m")} · {formatMeasurement(pokemon.weight, "kg")}
          </p>
        </div>
        <p className="text-base/relaxed text-pretty">
          {describePokemon(
            pokemon.stats.map((line) => ({ identifier: line.identifier, value: line.baseStat })),
            pokemon.matchups,
          )}
        </p>
        <PokemonMemberActions
          pokemonId={pokemon.id}
          speciesPokemonId={pokemon.varieties.find((entry) => entry.isDefault)?.id ?? pokemon.id}
          name={pokemon.name}
        />
        <FormSwitcher />
      </div>
    </EntryHero>
  );
}

/** Méga-évolutions, formes régionales… : passer de l'une à l'autre sans quitter la partie lue. */
function FormSwitcher() {
  const { pokemon, shiny } = usePokemonDetail();
  if (pokemon.varieties.length < 2) return null;

  return (
    <nav aria-label={`Formes de ${pokemon.speciesName}`} className="border-t pt-4">
      <ul className="-m-1 no-scrollbar flex gap-1 overflow-x-auto p-1 @3xl:max-h-23 @3xl:flex-wrap @3xl:overflow-y-auto">
        {pokemon.varieties.map((entry) => (
          <li key={entry.id} className="shrink-0">
            <Link
              from={ROUTE}
              to="/pokedex/$pokemonId"
              params={{ pokemonId: entry.identifier }}
              search={(previous) => ({ ...previous, onglet: undefined })}
              resetScroll={false}
              data-sound="select"
              aria-current={entry.id === pokemon.id ? "page" : undefined}
              className="flex h-9 items-center gap-0.5 rounded-full border border-transparent pr-2.5 pl-1 text-sm font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:type-surface pointer-coarse:h-11 [&_img]:size-7"
            >
              <PokemonSprite pokemonId={entry.id} shiny={shiny} />
              {entry.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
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
          data-sound="tap"
          className="cursor-pointer rounded-sm text-left underline decoration-transparent decoration-dotted decoration-2 underline-offset-8 transition-colors outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring"
        >
          {pokemon.name}
        </button>
      </PopoverTrigger>
      <PopoverContent aria-label="Noms du Pokémon" className="p-4">
        <FactList className="font-sans text-sm tracking-normal">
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

/** Génération consultée : change la fiche entière, la partie lue est conservée. */
function PokemonGenerationSelect() {
  const { pokemon, gen } = usePokemonDetail();
  const navigate = useNavigate({ from: ROUTE });

  return (
    <GenerationSelect
      hideLabel
      size="sm"
      value={gen}
      generations={pokemon.availableGenerations
        .map((entry) => entry.id)
        .filter((id) => id <= LATEST_GENERATION)}
      onValueChange={(next) =>
        // Les jeux changent avec la génération : le choix de jeu ne la suit pas.
        void navigate({
          search: (previous) => ({ ...previous, gen: next, jeu: undefined }),
          resetScroll: false,
        })
      }
    />
  );
}

/** Jeu consulté dans la génération : filtre les attaques et les conditions d'évolution. */
function PokemonGameSelect() {
  const { games, game } = usePokemonDetail();
  const navigate = useNavigate({ from: ROUTE });

  if (games.length < 2) return null;
  const items = [
    { value: 0, label: "Tous les jeux" },
    ...games.map((id) => ({ value: id, label: VERSION_GROUPS[id]?.name ?? `Groupe ${id}` })),
  ];
  // Le sélecteur fermé montre le sigle (DEPS, EB…) ; la liste garde le nom complet.
  const shortLabel = (value: number) =>
    VERSION_GROUPS[value]?.short ?? items.find((item) => item.value === value)?.label;

  return (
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
      <SelectTrigger size="sm" aria-label="Jeu consulté">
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
  );
}
