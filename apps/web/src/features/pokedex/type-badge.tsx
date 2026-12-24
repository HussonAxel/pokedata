import { Link } from "@tanstack/react-router";

const TYPE_LABELS: Record<string, string> = {
  normal: "Normal",
  fighting: "Combat",
  flying: "Vol",
  poison: "Poison",
  ground: "Sol",
  rock: "Roche",
  bug: "Insecte",
  ghost: "Spectre",
  steel: "Acier",
  fire: "Feu",
  water: "Eau",
  grass: "Plante",
  electric: "Électrik",
  psychic: "Psy",
  ice: "Glace",
  dragon: "Dragon",
  dark: "Ténèbres",
  fairy: "Fée",
  stellar: "Stellaire",
};

export function TypeBadge({ identifier, label }: { identifier: string; label?: string }) {
  const name = label ?? TYPE_LABELS[identifier] ?? identifier;

  return (
    <img
      src={`/pokemon-types/${identifier}.svg`}
      alt={name}
      title={name}
      width={24}
      height={24}
      decoding="async"
      className="size-6 shrink-0 object-contain"
    />
  );
}

/**
 * Lien autonome : pastille icône et nom, teintée du type. Dans une ligne déjà cliquable, utiliser
 * TypeBadge.
 */
export function TypeBadgeLink({
  identifier,
  label,
  note,
}: {
  identifier: string;
  label?: string;
  /** Précision après le nom : « ×4 ». */
  note?: string;
}) {
  const name = label ?? TYPE_LABELS[identifier] ?? identifier;

  return (
    <Link
      to="/encyclopedie/types/$typeId"
      params={{ typeId: identifier }}
      aria-label={note ? `Voir le type ${name}, ${note}` : `Voir le type ${name}`}
      data-type={identifier}
      className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full pr-2.5 pl-1.5 text-xs font-semibold outline-none type-pill transition duration-150 hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none pointer-coarse:h-8"
    >
      <img
        src={`/pokemon-types/${identifier}.svg`}
        alt=""
        width={18}
        height={18}
        decoding="async"
        className="size-4.5 shrink-0 object-contain"
      />
      {name}
      {note ? <span className="font-bold tabular-nums">{note}</span> : null}
    </Link>
  );
}
