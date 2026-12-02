import { useEffect, useEffectEvent } from "react";

const OPEN_EVENT = "pokedata:open-search";

/** Ouvre la palette de recherche depuis n'importe quel bouton du site. */
export function openSearchPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/**
 * `/` ou `Ctrl`/`⌘` + `K` ouvrent la recherche, sauf `/` pendant une saisie ;
 * `openSearchPalette()` aussi.
 */
export function useSearchShortcut(open: () => void) {
  const onShortcut = useEffectEvent(open);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      const shortcut =
        (event.key === "/" && !typing) ||
        (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey));
      if (!shortcut) return;
      event.preventDefault();
      onShortcut();
    };

    const onOpen = () => onShortcut();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);
}
