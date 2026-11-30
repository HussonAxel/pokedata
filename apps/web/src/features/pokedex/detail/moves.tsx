import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pokedata/ui/components/table";
import { useState } from "react";

import {
  Section,
  SectionContent,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { formatDamageClass } from "@/features/encyclopedia/format";
import { formatMoveMethod } from "@/features/pokedex/detail-format";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { VERSION_GROUPS, VersionGroupBadge } from "@/features/pokedex/game-version";
import { Chip } from "@/features/pokedex/pokemon-filters";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";

export function MovesSection() {
  const { pokemon, gen } = usePokemonDetail();
  const [group, setGroup] = useState<number | null>(null);
  const groups = [...new Set(pokemon.moves.map((move) => move.versionGroupId))].sort(
    (a, b) => a - b,
  );
  // Filtre absent de cette génération (changement de génération) : retour à tous.
  const activeGroup = group !== null && groups.includes(group) ? group : null;
  const [method, setMethod] = useState<number | null>(null);
  // Méthodes du jeu choisi seulement : aucune puce ne mène à une table vide.
  const methods = [
    ...new Set(
      pokemon.moves
        .filter((move) => activeGroup === null || move.versionGroupId === activeGroup)
        .map((move) => move.methodId),
    ),
  ].sort((a, b) => a - b);
  const activeMethod = method !== null && methods.includes(method) ? method : null;
  // Une ligne par attaque, méthode et niveau ; sans filtre de jeu, les jeux ne sont listés
  // que s'ils ne couvrent pas toute la génération.
  const rows = new Map<string, { move: Move; versionGroupIds: number[] }>();
  for (const move of pokemon.moves) {
    if (activeMethod !== null && move.methodId !== activeMethod) continue;
    if (activeGroup !== null && move.versionGroupId !== activeGroup) continue;
    const key = `${move.id}-${move.methodId}-${move.level}`;
    const row = rows.get(key);
    if (row) row.versionGroupIds.push(move.versionGroupId);
    else rows.set(key, { move, versionGroupIds: [move.versionGroupId] });
  }

  return (
    <Section id="attaques">
      <SectionHeader>
        <SectionTitle>Attaques apprises</SectionTitle>
      </SectionHeader>
      <SectionContent>
        {pokemon.moves.length ? (
          <div className="flex flex-col gap-4">
            {groups.length > 1 ? (
              <div role="group" aria-label="Filtrer par jeu" className="flex flex-wrap gap-1.5">
                <Chip pressed={activeGroup === null} onClick={() => setGroup(null)}>
                  Tous les jeux
                </Chip>
                {groups.map((id) => (
                  <Chip key={id} pressed={activeGroup === id} onClick={() => setGroup(id)}>
                    {VERSION_GROUPS[id]?.name ?? `Groupe ${id}`}
                  </Chip>
                ))}
              </div>
            ) : null}
            {methods.length > 1 ? (
              <div role="group" aria-label="Filtrer par méthode" className="flex flex-wrap gap-1.5">
                <Chip pressed={activeMethod === null} onClick={() => setMethod(null)}>
                  Toutes
                </Chip>
                {methods.map((id) => (
                  <Chip key={id} pressed={activeMethod === id} onClick={() => setMethod(id)}>
                    {formatMoveMethod(id)}
                  </Chip>
                ))}
              </div>
            ) : null}
            <Table className="min-w-[48rem]">
              <TableHeader>
                <TableRow>
                  <TableHead>Attaque</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Cat.</TableHead>
                  <TableHead>Méthode</TableHead>
                  <TableHead className="text-right">Niveau</TableHead>
                  <TableHead className="text-right">Puissance</TableHead>
                  <TableHead className="text-right">PP</TableHead>
                  <TableHead className="text-right">Précision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...rows].map(([key, { move, versionGroupIds }]) => (
                  <TableRow key={key}>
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
                        {activeGroup === null && versionGroupIds.length < groups.length ? (
                          <div className="flex flex-wrap gap-1">
                            {versionGroupIds.map((id) => (
                              <VersionGroupBadge key={id} versionGroupId={id} />
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      {move.typeIdentifier ? (
                        <TypeBadgeLink identifier={move.typeIdentifier} />
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <MoveCategoryIcon damageClass={move.damageClass} />
                    </TableCell>
                    <TableCell variant="muted">{formatMoveMethod(move.methodId)}</TableCell>
                    <TableCell variant="numeric">{formatMoveLevel(move)}</TableCell>
                    <TableCell variant="numeric">{move.power ?? "—"}</TableCell>
                    <TableCell variant="numeric">{move.pp ?? "—"}</TableCell>
                    <TableCell variant="numeric">{move.accuracy ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <SectionEmpty>
            {pokemon.isAvailableInGeneration
              ? "Aucune attaque renseignée pour cette génération."
              : `Ce Pokémon n’est répertorié dans aucun jeu de la génération ${gen}. Il ne peut donc pas y être transféré depuis Pokémon HOME.`}
          </SectionEmpty>
        )}
      </SectionContent>
    </Section>
  );
}

type Move = ReturnType<typeof usePokemonDetail>["pokemon"]["moves"][number];

const LEVEL_UP = 1;

/** Niveau 1 : attaque de départ ; niveau 0 en montée de niveau : apprise en évoluant. */
function formatMoveLevel({ methodId, level }: Move) {
  if (methodId !== LEVEL_UP) return "—";
  if (level === 0) return "Évolution";
  if (level === 1) return "Départ";
  return level;
}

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
      className="h-4 w-8"
    />
  );
}
