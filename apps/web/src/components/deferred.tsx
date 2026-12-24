import { cn } from "@pokedata/ui/lib/utils";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Distance à laquelle un bloc se prépare avant d'entrer dans l'écran. */
const MARGIN = "800px 0px";

/**
 * Bloc lourd qui n'est construit qu'à l'approche de l'écran. Jusque-là, il réserve à peu près sa
 * place (`className`) pour que la barre de défilement ne saute pas.
 */
export function Deferred({
  force = false,
  className,
  children,
}: {
  /** Construit le bloc tout de suite, où qu'il soit. */
  force?: boolean;
  /** Hauteur réservée : `min-h-96`… */
  className?: string;
  children: ReactNode;
}) {
  const placeholder = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const shown = near || force;

  useEffect(() => {
    const target = placeholder.current;
    if (!target || shown) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setNear(true);
      },
      { root: target.closest("[data-scroll-restoration-id]"), rootMargin: MARGIN },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [shown]);

  return shown ? (
    children
  ) : (
    <div ref={placeholder} aria-hidden="true" className={cn("w-full", className)} />
  );
}
