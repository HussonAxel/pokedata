import { createContext, use, useState, type ReactNode } from "react";

type ShellLayoutContextValue = {
  state: { listHidden: boolean };
  actions: { toggleList: () => void };
};

const ShellLayoutContext = createContext<ShellLayoutContextValue | null>(null);

/**
 * État d'affichage de la coquille, partagé entre le rail, les colonnes et la
 * barre d'outils d'une fiche. Seul ce fournisseur sait comment il est stocké.
 */
export function ShellLayoutProvider({ children }: { children: ReactNode }) {
  const [listHidden, setListHidden] = useState(false);

  return (
    <ShellLayoutContext
      value={{
        state: { listHidden },
        actions: {
          toggleList: () => setListHidden((value) => !value),
        },
      }}
    >
      {children}
    </ShellLayoutContext>
  );
}

export function useShellLayout() {
  const context = use(ShellLayoutContext);
  if (!context) throw new Error("useShellLayout s'utilise sous un <ShellLayoutProvider>.");
  return context;
}
