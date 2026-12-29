import { motion, useReducedMotion } from "motion/react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@pokedata/ui/lib/utils";

import { SPRING_LAYOUT } from "@/lib/ease";

/** Un seul fond de survol pour toute la liste, également pilotable au clavier. */
export function SharedLayoutBg<T extends { path: string }>({
  items,
  children,
  className,
  highlightClassName,
  layoutId,
}: {
  items: readonly T[];
  children: (item: T) => ReactNode;
  className?: string;
  highlightClassName?: string;
  /** Le même que celui d'un fond voisin : le fond glisse de l'un à l'autre. */
  layoutId?: string;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState<string>();
  const [focused, setFocused] = useState<string>();

  return (
    <ul className={className} onMouseLeave={() => setHovered(undefined)}>
      {items.map((item) => (
        <li
          key={item.path}
          className="relative isolate"
          onMouseEnter={() => setHovered(item.path)}
          onFocus={() => setFocused(item.path)}
          onBlur={() => setFocused(undefined)}
        >
          {(hovered ?? focused) === item.path && (
            <motion.span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 -z-10 rounded-xl bg-muted",
                highlightClassName,
              )}
              layoutId={reduce ? undefined : (layoutId ?? id)}
              layoutCrossfade={false}
              transition={SPRING_LAYOUT}
            />
          )}
          {children(item)}
        </li>
      ))}
    </ul>
  );
}
