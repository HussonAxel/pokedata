import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pokedata/ui/components/table";
import { Fragment, useState } from "react";

import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionPanel,
  SectionTitle,
} from "@/components/section";
import { formatDamageClass } from "@/features/encyclopedia/format";
import {
  LEVEL_UP_METHOD,
  formatLearnLevel,
  formatMoveMethod,
} from "@/features/pokedex/detail-format";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { VERSION_GROUPS, VersionGroupBadge } from "@/features/pokedex/game-version";
import { Chip } from "@/features/pokedex/pokemon-filters";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";

type MoveRow = { move: Move; versionGroupIds: number[] };

/**
 * Attaques apprises, un encart par façon de les apprendre : ce qui vient en montant de niveau
 * d'abord, le reste ensuite.
 */
export function MovesSection() {
  // Le jeu se choisit dans l'en-tête de la fiche.
  const { pokemon, gen, game: activeGroup } = usePokemonDetail();
  const [method, setMethod] = useState<number | null>(null);
  const moves = pokemon.moves.filter(
    (move) => activeGroup === null || move.versionGroupId === activeGroup,
  );
  const groups = [...groupMoves(moves)].sort(([a], [b]) => a - b);
  const activeMethod = groups.some(([id]) => id === method) ? method : null;

  if (!groups.length) {
    return (
      <SectionPanel>
        <SectionContent>
          <SectionEmpty>
            {pokemon.isAvailableInGeneration
              ? "Aucune attaque renseignée pour cette génération."
              : `Ce Pokémon n’est répertorié dans aucun jeu de la génération ${gen}. Il ne peut donc pas y être transféré depuis Pokémon HOME.`}
          </SectionEmpty>
        </SectionContent>
      </SectionPanel>
    );
  }

  return (
    <>
      {groups.length > 1 ? (
        <div role="group" aria-label="Filtrer par méthode" className="flex flex-wrap gap-1.5">
          <Chip pressed={activeMethod === null} onClick={() => setMethod(null)}>
            Toutes
          </Chip>
          {groups.map(([id, rows]) => (
            <Chip key={id} pressed={activeMethod === id} onClick={() => setMethod(id)}>
              {formatMoveMethod(id)} <span className="tabular-nums opacity-70">{rows.length}</span>
            </Chip>
          ))}
        </div>
      ) : null}
      {groups
        .filter(([id]) => activeMethod === null || id === activeMethod)
        .map(([id, rows]) => {
          // Un jeu commun à tout l'encart se dit une fois, dans son en-tête.
          const games = [...new Set(rows.flatMap((row) => row.versionGroupIds))];
          return (
            <Section key={id} id={`attaques-${id}`}>
              <SectionHeader>
                <SectionTitle>{formatMoveMethod(id)}</SectionTitle>
                <SectionDescription>
                  {rows.length} attaque{rows.length > 1 ? "s" : ""}
                  {games.length === 1 ? ` · ${VERSION_GROUPS[games[0]!]?.name}` : null}
                </SectionDescription>
              </SectionHeader>
              <SectionContent>
                <MoveTable
                  rows={rows}
                  gen={gen}
                  games={games.length}
                  byLevel={id === LEVEL_UP_METHOD}
                />
              </SectionContent>
            </Section>
          );
        })}
    </>
  );
}

/**
 * Une ligne par attaque, niveau et valeurs (Hypnose est moins précise dès Platine), dans chaque
 * méthode ; les jeux qui partagent la ligne sont rassemblés.
 */
function groupMoves(moves: Move[]) {
  const methods = new Map<number, Map<string, MoveRow>>();
  for (const move of moves) {
    const key = [move.id, move.level, move.typeIdentifier, move.power, move.pp, move.accuracy].join(
      "-",
    );
    const rows = methods.get(move.methodId) ?? new Map<string, MoveRow>();
    const row = rows.get(key);
    if (row) row.versionGroupIds.push(move.versionGroupId);
    else rows.set(key, { move, versionGroupIds: [move.versionGroupId] });
    methods.set(move.methodId, rows);
  }
  return new Map([...methods].map(([id, rows]) => [id, [...rows.values()]] as const));
}

function MoveTable({
  rows,
  gen,
  games,
  byLevel,
}: {
  rows: readonly MoveRow[];
  gen: number;
  /** Nombre de jeux couverts : une attaque commune à tous ne les répète pas. */
  games: number;
  /** Le niveau ne concerne que les attaques apprises en montant de niveau. */
  byLevel: boolean;
}) {
  return (
    <Table className="min-w-[40rem] table-fixed">
      <TableHeader>
        <TableRow>
          {byLevel ? <TableHead className="w-24">Niveau</TableHead> : null}
          <TableHead>Attaque</TableHead>
          <TableHead className="w-36">Type</TableHead>
          <TableHead className="w-16">Cat.</TableHead>
          <TableHead className="w-24 text-right">Puissance</TableHead>
          <TableHead className="w-24 text-right">Précision</TableHead>
          <TableHead className="w-16 text-right">PP</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ move, versionGroupIds }) => (
          <Fragment key={`${move.id}-${move.level}-${versionGroupIds.join()}`}>
            <TableRow variant={move.description ? "annotated" : "default"}>
              {byLevel ? (
                <TableCell variant="muted">{formatLearnLevel(move.level)}</TableCell>
              ) : null}
              <TableCell variant="label">
                <div className="flex flex-col items-start gap-1">
                  <Link
                    to="/encyclopedie/attaques/$attaqueId"
                    params={{ attaqueId: move.identifier }}
                    search={{ gen }}
                    className="hover:underline"
                  >
                    {move.name}
                  </Link>
                  {versionGroupIds.length < games ? (
                    <div className="flex flex-wrap gap-1">
                      {versionGroupIds.map((id) => (
                        <VersionGroupBadge key={id} versionGroupId={id} />
                      ))}
                    </div>
                  ) : null}
                </div>
              </TableCell>
              <TableCell>
                <TypeBadgeLink identifier={move.typeIdentifier} />
              </TableCell>
              <TableCell>
                <MoveCategoryIcon damageClass={move.damageClass} />
              </TableCell>
              <TableCell variant="numeric">{move.power ?? "—"}</TableCell>
              <TableCell variant="numeric">{move.accuracy ?? "—"}</TableCell>
              <TableCell variant="numeric">{move.pp ?? "—"}</TableCell>
            </TableRow>
            {move.description ? (
              <TableRow>
                {byLevel ? <TableCell /> : null}
                <TableCell variant="note" colSpan={6}>
                  {/* Reste lisible sans faire défiler le tableau sur un petit écran. */}
                  <p className="sticky left-2 w-fit max-w-[75cqw]">{move.description}</p>
                </TableCell>
              </TableRow>
            ) : null}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}

type Move = ReturnType<typeof usePokemonDetail>["pokemon"]["moves"][number];

/** Pictogramme physique / spéciale / statut (public/move-categories). */
export function MoveCategoryIcon({ damageClass }: { damageClass: string | null }) {
  if (!damageClass) return "—";
  const label = formatDamageClass(damageClass);
  return (
    <img
      src={`/move-categories/${damageClass}.svg`}
      alt={label}
      title={label}
      width={32}
      height={16}
      className="h-4 w-8 shrink-0"
    />
  );
}
