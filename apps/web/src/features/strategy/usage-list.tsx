import type { AppRouterOutputs } from "@pokedata/api/routers/index";
import { Link } from "@tanstack/react-router";

import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { formatShare } from "@/features/strategy/format";
import { ShareBar } from "@/features/strategy/share-bar";

type Usage = NonNullable<AppRouterOutputs["strategy"]["usage"]>;
export type UsageEntry = Usage["entries"][number];
export type Duo = Usage["duos"][number];

/** Classement d'usage : la barre est relative au premier, le chiffre est la part des équipes. */
export function UsageList({ formatId, entries }: { formatId: string; entries: UsageEntry[] }) {
  const max = entries[0]?.usage ?? 1;

  return (
    <ol className="-my-1 flex flex-col">
      {entries.map((entry) => (
        <li key={entry.id}>
          <Link
            to="/strategie/formats/$formatId/pokemon/$pokemonId"
            params={{ formatId, pokemonId: entry.identifier }}
            className="group -mx-2 flex items-center gap-3 rounded-2xl px-2 py-1 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring [&_img]:size-11"
          >
            <span className="w-7 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
              {entry.rank}
            </span>
            <PokemonSprite pokemonId={entry.id} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-semibold">{entry.name}</span>
                <span className="text-sm tabular-nums">{formatShare(entry.usage)}</span>
              </span>
              <ShareBar share={entry.usage} max={max} />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Duos : les deux Pokémon côte à côte, et la part des équipes qui jouent les deux. */
export function DuoList({
  formatId,
  duos,
  entries,
  className,
}: {
  formatId: string;
  duos: Duo[];
  entries: UsageEntry[];
  className?: string;
}) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));

  return (
    <ol className={className}>
      {duos.map(({ members, share }) => (
        <li key={members.join("-")} className="flex min-w-0 items-center gap-3 py-1.5">
          <span aria-hidden="true" className="flex shrink-0 -space-x-3 [&_img]:size-12">
            {members.map((id) => (
              <PokemonSprite key={id} pokemonId={id} />
            ))}
          </span>
          <span className="min-w-0 flex-1 font-semibold">
            {members.map((id, index) => {
              const entry = byId.get(id);
              return entry ? (
                <span key={id}>
                  {index ? <span className="font-normal text-muted-foreground"> + </span> : null}
                  <Link
                    to="/strategie/formats/$formatId/pokemon/$pokemonId"
                    params={{ formatId, pokemonId: entry.identifier }}
                    className="underline-offset-4 hover:underline"
                  >
                    {entry.name}
                  </Link>
                </span>
              ) : null;
            })}
          </span>
          <span className="text-sm tabular-nums">{formatShare(share)}</span>
        </li>
      ))}
    </ol>
  );
}
