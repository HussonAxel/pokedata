import { Link } from "@tanstack/react-router";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { formatMultiplier } from "@/features/pokedex/multiplier";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";

type Matchup = { identifier: string; name: string; multiplier: number };
type Direction = "defense" | "offense";

/** Multiplicateurs regroupés comme on en parle ; le premier de chaque groupe est l'exception. */
const GROUPS = [
  { multipliers: [4, 2], defense: "Craint", offense: "Efficace contre" },
  { multipliers: [0.25, 0.5], defense: "Résiste à", offense: "Peu efficace contre" },
  { multipliers: [0], defense: "Insensible à", offense: "Sans effet sur" },
];

/** Seules les exceptions sont listées : un type absent est neutre. */
function RelationList({ matchups, direction }: { matchups: Matchup[]; direction: Direction }) {
  return (
    <dl className="flex flex-col gap-4">
      {GROUPS.map((group) => {
        const usual = group.multipliers.at(-1)!;
        const entries = group.multipliers.flatMap((multiplier) =>
          matchups.filter((entry) => entry.multiplier === multiplier),
        );
        if (!entries.length) return null;
        return (
          <div key={group.defense} className="flex flex-col gap-2">
            <dt className="caption">
              {group[direction]}{" "}
              <span className="text-muted-foreground tabular-nums">{formatMultiplier(usual)}</span>
            </dt>
            <dd>
              <ul className="flex flex-wrap gap-1.5">
                {entries.map((entry) => (
                  <li key={entry.identifier}>
                    <TypeBadgeLink
                      identifier={entry.identifier}
                      label={entry.name}
                      note={
                        entry.multiplier === usual ? undefined : formatMultiplier(entry.multiplier)
                      }
                    />
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function TypeRelations({
  defense,
  offense,
  gen,
}: {
  defense: Matchup[];
  offense: Matchup[];
  gen: number;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Tabs defaultValue="defense" variant="segment">
        <TabsList aria-label="Sens des relations" className="bg-muted">
          <TabsTrigger value="defense">En défense</TabsTrigger>
          <TabsTrigger value="offense">En attaque</TabsTrigger>
        </TabsList>
        {/* Les deux sens partagent la même case : la carte garde sa hauteur en passant de l'un à l'autre. */}
        <div className="mt-4 grid">
          <TabsContent value="defense" preserveLayout className="col-start-1 row-start-1">
            <RelationList matchups={defense} direction="defense" />
          </TabsContent>
          <TabsContent value="offense" preserveLayout className="col-start-1 row-start-1">
            <RelationList matchups={offense} direction="offense" />
          </TabsContent>
        </div>
      </Tabs>
      <Link
        to="/encyclopedie/types"
        search={{ gen }}
        className="self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Table des types
      </Link>
    </div>
  );
}
