import { move, moveStat, versionGroup } from "@pokedata/db/schema/catalog";
import { and, eq, sql } from "drizzle-orm";

/**
 * Jeux à part de la série principale : leurs attaques peuvent avoir des valeurs
 * qui leur sont propres (Lance-Soleil à 200 dans Let's Go), qu'une génération
 * entière ne doit pas reprendre.
 */
const SIDE_GAMES = [
  "colosseum",
  "xd",
  "lets-go-pikachu-lets-go-eevee",
  "legends-arceus",
  "legends-za",
  "mega-dimension",
  "champions",
];

/**
 * Jointure de `move` vers ses valeurs à une génération : celles de son dernier jeu
 * principal. Quand le jeu est connu, joindre `move_stat` sur ce jeu à la place.
 */
export function moveStatAt(generationId: number) {
  return and(
    eq(moveStat.moveId, move.id),
    eq(
      moveStat.versionGroupId,
      sql`(
        select ${versionGroup.id}
        from ${versionGroup}
        where ${versionGroup.generationId} = ${generationId}
          and ${versionGroup.identifier} not in ${SIDE_GAMES}
        order by ${versionGroup.order} desc
        limit 1
      )`,
    ),
  );
}
