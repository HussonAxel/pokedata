import { Button } from "@pokedata/ui/components/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@pokedata/ui/components/input-group";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CheckCheckIcon, SearchIcon, Undo2Icon } from "lucide-react";
import { useDeferredValue, useMemo, useState, type CSSProperties } from "react";
import { toast } from "sonner";

import { NumberTicker } from "@/components/motion/number-ticker";
import { Deferred } from "@/components/deferred";
import { PageTitle } from "@/components/page-header";
import { SectionEmpty } from "@/components/section";
import {
  filterBoxes,
  nationalSlots,
  toBoxes,
  type Box,
  type DexSlot,
} from "@/features/collection/boxes";
import type { CollectionSearch } from "@/features/collection/search";
import { useCollection } from "@/features/collection/use-collection";
import { formatDexNumber } from "@/features/pokedex/dex-number";
import { LATEST_GENERATION } from "@/features/pokedex/generation";
import { Chip } from "@/features/pokedex/pokemon-filters";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { pokedexIndexOptions, regionalDexDetailOptions } from "@/features/pokedex/queries";
import { matchesSearch, normalizeSearch, searchText } from "@/lib/text-search";

export const nationalDexOptions = () =>
  pokedexIndexOptions({ locale: "fr", generationId: LATEST_GENERATION });

type ViewProps = {
  /** Partie suivie : son jeu, ou `null` pour le Pokédex national. */
  game: number | null;
  gameName: string;
  /** Génération des fiches ouvertes depuis les cases. */
  gen: number;
  search: CollectionSearch;
  onSearch: (patch: Partial<CollectionSearch>) => void;
};

/** Pokédex d'une région, à compléter dans sa partie. */
export function RegionalCollection({ dex, ...props }: ViewProps & { dex: string }) {
  const { data } = useSuspenseQuery(regionalDexDetailOptions(dex));
  const slots = useMemo<DexSlot[]>(
    () =>
      (data?.entries ?? []).map(({ number, pokemonId, identifier, name }) => ({
        number,
        id: pokemonId,
        identifier,
        name,
      })),
    [data],
  );
  return <DexCollection {...props} slots={slots} />;
}

/** Pokédex national, toutes parties confondues. */
export function NationalCollection(props: ViewProps) {
  const { data } = useSuspenseQuery(nationalDexOptions());
  const slots = useMemo(() => nationalSlots(data.entries), [data]);
  return <DexCollection {...props} slots={slots} />;
}

const STATUS = [
  [undefined, "Tous"],
  ["captures", "Capturés"],
  ["manquants", "Manquants"],
] as const;

function DexCollection({
  slots,
  game,
  gameName,
  gen,
  search: { q, statut },
  onSearch,
}: ViewProps & { slots: DexSlot[] }) {
  const { caught, ready, member, setCaught } = useCollection(game);
  const national = useCollection(null);
  const count = useMemo(() => slots.filter((slot) => caught.has(slot.id)).length, [slots, caught]);
  const missing = slots.length - count;
  const progress = slots.length ? count / slots.length : 0;

  // Le filtre s'applique à l'état d'arrivée : une case qu'on coche dans « Manquants » reste sous
  // la main tant qu'on ne change pas de vue.
  const view = `${statut}:${ready}:${game}:${slots[0]?.id}`;
  const [arrival, setArrival] = useState({ view, caught });
  if (arrival.view !== view) setArrival({ view, caught });

  const needle = normalizeSearch(useDeferredValue(q ?? ""));
  const boxes = useMemo(() => toBoxes(slots), [slots]);
  const shown = useMemo(
    () =>
      filterBoxes(
        boxes,
        (slot) =>
          (!ready ||
            statut === undefined ||
            arrival.caught.has(slot.id) === (statut === "captures")) &&
          (!needle || matchesSearch(searchText(slot.name, formatDexNumber(slot.number)), needle)),
      ),
    [boxes, ready, statut, arrival.caught, needle],
  );

  /** Coche ou décoche en lot, avec de quoi revenir exactement en arrière. */
  const setMany = (group: DexSlot[], value: boolean) => {
    const changed = group.map((slot) => slot.id).filter((id) => caught.has(id) !== value);
    if (!changed.length) return;
    // Cocher dans une partie coche aussi le Pokédex national : l'annulation défait les deux.
    const nationalOnly = value ? changed.filter((id) => !national.caught.has(id)) : [];
    setCaught(changed, value);
    toast(`${changed.length} Pokémon ${value ? "de plus" : "de moins"} dans la collection`, {
      action: {
        label: "Annuler",
        onClick: () => {
          setCaught(changed, !value);
          if (game !== null) national.setCaught(nationalOnly, false);
        },
      },
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-3 py-2 @2xl:py-4">
        <PageTitle className="text-xl @2xl:text-2xl">{gameName}</PageTitle>
        <p className="flex items-center gap-2">
          <span className="inline-flex text-5xl leading-none display tabular-nums">
            {ready ? (
              <NumberTicker
                value={count}
                startOnView={false}
                duration={0.28}
                stagger={0}
                format={(n) => n.toLocaleString("fr-FR")}
              />
            ) : (
              "…"
            )}
          </span>
          <span className="text-xl font-semibold">
            / {slots.length.toLocaleString("fr-FR")} capturés
          </span>
        </p>
        <div
          role="progressbar"
          aria-label="Pokédex complété"
          aria-valuemin={0}
          aria-valuemax={slots.length}
          aria-valuenow={count}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full w-(--progress) rounded-full bg-foreground transition-all duration-500 motion-reduce:transition-none"
            style={{ "--progress": `${progress * 100}%` } as CSSProperties}
          />
        </div>
        <p className="text-sm">
          {!ready
            ? "Chargement de votre collection…"
            : missing === 0
              ? "Pokédex complet. Bravo !"
              : `Encore ${missing.toLocaleString("fr-FR")} à trouver.`}
          {ready && !member ? (
            <>
              {" "}
              Votre progression est enregistrée sur cet appareil.{" "}
              <Link
                to="/login"
                search={{ redirect: "/collection" }}
                className="font-semibold underline underline-offset-4"
              >
                Connectez-vous
              </Link>{" "}
              pour la retrouver partout.
            </>
          ) : null}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="w-full @2xl:w-72">
          <InputGroupAddon align="inline-start">
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={q ?? ""}
            placeholder="Nom ou numéro"
            aria-label="Chercher dans la collection"
            onChange={(event) => onSearch({ q: event.target.value || undefined })}
          />
        </InputGroup>
        <div role="group" aria-label="Afficher" className="flex gap-1.5">
          {STATUS.map(([value, label]) => (
            <Chip
              key={label}
              pressed={statut === value}
              onClick={() => onSearch({ statut: value })}
            >
              {label}
            </Chip>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="@2xl:ml-auto"
          disabled={!ready || missing === 0}
          onClick={() => setMany(slots, true)}
        >
          <CheckCheckIcon data-icon="inline-start" />
          Tout le Pokédex est capturé
        </Button>
      </div>

      {shown.length ? (
        <ul className="grid gap-4 @5xl:grid-cols-2">
          {shown.map((box) => (
            <li key={box.index} className="min-w-0">
              <Deferred
                force={box === shown[0] || box === shown[1]}
                className="h-160 rounded-3xl bg-card/60"
              >
                <BoxCard
                  box={box}
                  gen={gen}
                  caught={caught}
                  ready={ready}
                  onToggle={(slot) => setCaught([slot.id], !caught.has(slot.id))}
                  onSet={(value) => setMany(box.slots, value)}
                />
              </Deferred>
            </li>
          ))}
        </ul>
      ) : (
        <SectionEmpty>
          {needle
            ? "Aucun Pokémon de ce Pokédex ne correspond à cette recherche."
            : statut === "manquants"
              ? "Il ne manque personne."
              : "Rien de coché pour l’instant : touchez un Pokémon pour l’ajouter."}
        </SectionEmpty>
      )}
    </div>
  );
}

function BoxCard({
  box,
  gen,
  caught,
  ready,
  onToggle,
  onSet,
}: {
  box: Box;
  gen: number;
  caught: ReadonlySet<number>;
  ready: boolean;
  onToggle: (slot: DexSlot) => void;
  onSet: (value: boolean) => void;
}) {
  const count = box.slots.filter((slot) => caught.has(slot.id)).length;
  const full = count === box.slots.length;

  return (
    <section
      aria-label={`Boîte ${box.index + 1}`}
      className="flex h-full flex-col gap-3 rounded-3xl bg-card p-3 elevated sm:p-4"
    >
      <header className="flex items-center justify-between gap-2 px-1">
        <h2 className="flex items-center gap-2 text-lg display">
          Boîte {box.index + 1}
          <span className="font-sans text-sm font-normal tracking-normal text-muted-foreground tabular-nums">
            {formatDexNumber(box.first)}–{formatDexNumber(box.last)}
          </span>
        </h2>
        <span className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">
            {ready ? count : "–"}/{box.slots.length}
          </span>
          <Button variant="secondary" size="sm" disabled={!ready} onClick={() => onSet(!full)}>
            {full ? (
              <Undo2Icon data-icon="inline-start" />
            ) : (
              <CheckCheckIcon data-icon="inline-start" />
            )}
            {full ? "Vider" : "Tout cocher"}
          </Button>
        </span>
      </header>
      <ul className="grid grid-cols-4 gap-1.5 @lg:grid-cols-6">
        {box.slots.map((slot) => {
          const isCaught = caught.has(slot.id);
          return (
            <li
              key={`${slot.number}-${slot.id}`}
              className="group/slot relative flex min-w-0 flex-col items-center"
            >
              <button
                type="button"
                aria-pressed={isCaught}
                aria-label={slot.name}
                disabled={!ready}
                data-cuelume-toggle=""
                onClick={() => onToggle(slot)}
                className="relative grid h-18 w-full cursor-pointer place-items-center rounded-2xl border-2 border-transparent bg-muted transition-colors outline-none hover:border-border focus-visible:border-ring aria-pressed:bg-success/15 [&_img]:opacity-70 [&_img]:grayscale [&_img]:transition aria-pressed:[&_img]:opacity-100 aria-pressed:[&_img]:grayscale-0"
              >
                <PokemonSprite pokemonId={slot.id} />
                {isCaught ? <CaughtMark /> : null}
              </button>
              <Link
                to="/pokedex/$pokemonId"
                params={{ pokemonId: slot.identifier }}
                search={{ gen }}
                className="w-full truncate rounded-md px-1 py-1 text-center text-xs underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="sr-only">Fiche de </span>
                {slot.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CaughtMark() {
  return (
    <span
      aria-hidden="true"
      className="absolute top-1.5 right-1.5 grid size-4.5 place-items-center rounded-full bg-success text-card"
    >
      <CheckCheckIcon className="size-3" />
    </span>
  );
}
