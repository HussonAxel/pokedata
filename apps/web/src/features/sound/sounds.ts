import { play } from "./play";
import { setSoundEnabled, soundEnabled, subscribe } from "./preference";
import { stopAllVoices } from "./voices";

export const sounds = {
  enabled: soundEnabled,
  subscribe,
  toggle() {
    setSoundEnabled(!soundEnabled());
    if (soundEnabled()) play({ key: "toggle" });
    else stopAllVoices();
    return soundEnabled();
  },
  error: () => play({ key: "error" }),
  success: () => play({ key: "success" }),
  select: (direction?: -1 | 1) => play({ key: "select", direction }),
  tap: () => play({ key: "tap" }),
};
