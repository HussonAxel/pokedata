import { cn } from "@pokedata/ui/lib/utils";
import type { CSSProperties } from "react";

/**
 * Part d'usage en barre, de 0 à `max` (1 par défaut) ; le chiffre est toujours écrit à côté. Elle
 * prend la teinte du type de la page, s'il y en a un.
 */
export function ShareBar({
  share,
  max = 1,
  className,
}: {
  share: number;
  max?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("block h-1.5 overflow-hidden rounded-full bg-muted", className)}
    >
      <span
        className="block h-full w-(--share) rounded-full type-bar"
        style={{ "--share": `${Math.min(share / max, 1) * 100}%` } as CSSProperties}
      />
    </span>
  );
}
