import { cn } from "@pokedata/ui/lib/utils";
import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Barre d'onglets d'une fiche, qui reste en haut pendant le défilement. Une fois l'en-tête
 * sorti de l'écran, elle rappelle de quelle fiche il s'agit (`reminder`).
 *
 * À placer en premier dans un `<Tabs className="relative …">` : le repère invisible se
 * cale sur son haut.
 */
export function StickyTabsBar({
  tab,
  reminder,
  children,
}: {
  /** Onglet ouvert : en changer ramène au début du nouveau panneau. */
  tab: string;
  /** Purement visuel, le titre de la page le dit déjà aux lecteurs d'écran. */
  reminder: ReactNode;
  children: ReactNode;
}) {
  const top = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const stuckRef = useRef(false);

  useEffect(() => {
    const target = top.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      // Hors de l'écran par le haut seulement : plus bas, la barre n'est pas encore atteinte.
      const next = !entry.isIntersecting && entry.boundingClientRect.top < window.innerHeight / 2;
      stuckRef.current = next;
      setStuck(next);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  // Sans cela, un onglet choisi au milieu d'une longue page s'ouvrirait en plein milieu.
  useLayoutEffect(() => {
    if (stuckRef.current) top.current?.scrollIntoView({ block: "start" });
  }, [tab]);

  return (
    <>
      <div ref={top} aria-hidden="true" className="absolute top-0 h-px w-px" />
      {/* `layoutRoot` : la pastille de l'onglet actif se mesure dans la barre, qui défile
          autrement que le reste. */}
      <motion.div
        layoutRoot
        data-stuck={stuck || undefined}
        className={cn(
          "sticky top-0 z-20 -mx-3 flex items-center gap-3 rounded-b-xl px-3 py-2",
          stuck && "bg-popover ring-1 ring-border",
        )}
      >
        <div className="min-w-0 flex-1">{children}</div>
        {stuck ? (
          <div
            aria-hidden="true"
            className="flex shrink-0 animate-in items-center gap-2 font-heading text-lg font-medium duration-150 fade-in-0 motion-reduce:animate-none"
          >
            {reminder}
          </div>
        ) : null}
      </motion.div>
    </>
  );
}
