import { useHydrated } from "@tanstack/react-router";
import { useTheme } from "next-themes";

import { Within } from "@/components/ui/within";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // Le serveur ignore le thème choisi : on ne le reflète qu'après l'hydratation.
  const isDark = useHydrated() && resolvedTheme === "dark";

  return (
    <Within
      aria-label="Thème sombre"
      aria-pressed={isDark}
      data-cuelume-toggle=""
      title={isDark ? "Passer au thème clair" : "Passer au thème sombre"}
      className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-full text-lg text-foreground transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:bg-accent pointer-coarse:size-10"
      onClick={() => setTheme(isDark ? "light" : "dark")}
    />
  );
}
