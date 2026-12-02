import { useEffect, useEffectEvent } from "react";

/** `/` ou `Ctrl`/`⌘` + `K` ouvrent la recherche, sauf `/` pendant une saisie. */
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

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
