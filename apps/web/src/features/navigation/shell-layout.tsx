import { createContext, use, useState, type ReactNode } from "react";

type ShellLayoutContextValue = {
  state: {
    /** Choix du visiteur ; `null` tant qu'il n'a rien demandé : chaque liste a son réglage. */
    listOpen: boolean | null;
  };
  actions: { setListOpen: (open: boolean) => void };
};

const ShellLayoutContext = createContext<ShellLayoutContextValue | null>(null);

/**
 * État d'affichage de la coquille, partagé entre la liste et la barre d'outils d'une fiche.
 * Seul ce fournisseur sait comment il est stocké.
 */
export function ShellLayoutProvider({ children }: { children: ReactNode }) {
  const [listOpen, setListOpen] = useState<boolean | null>(null);

  return (
    <ShellLayoutContext value={{ state: { listOpen }, actions: { setListOpen } }}>
      {children}
    </ShellLayoutContext>
  );
}

export function useShellLayout() {
  const context = use(ShellLayoutContext);
  if (!context) throw new Error("useShellLayout s'utilise sous un <ShellLayoutProvider>.");
  return context;
}
