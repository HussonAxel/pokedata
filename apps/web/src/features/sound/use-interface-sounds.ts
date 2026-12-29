import { useEffect } from "react";

import { bindAudioContext } from "./context";
import { sounds } from "./sounds";

// Un seul son par clic, y compris dans les menus rendus dans un portail.
function playClick(event: MouseEvent) {
  if (!(event.target instanceof Element) || event.button !== 0) return;
  const control = event.target.closest("[data-sound]");
  if (!control || control.matches(':disabled, [aria-disabled="true"], [data-disabled]')) return;

  const cue = control.getAttribute("data-sound");
  if (cue === "tap" || cue === "select") sounds[cue]();
}

export function useInterfaceSounds() {
  useEffect(() => {
    const controller = new AbortController();
    bindAudioContext(controller.signal);
    // En capture, le bouton existe encore même si son action ferme le menu.
    document.addEventListener("click", playClick, { capture: true, signal: controller.signal });
    return () => controller.abort();
  }, []);
}
