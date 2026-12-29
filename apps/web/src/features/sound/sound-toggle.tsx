import { Button } from "@pokedata/ui/components/button";
import { Volume2Icon, VolumeXIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import { sounds } from "./sounds";

/** Couper ou rétablir les sons d'interface. */
export function SoundToggle() {
  const enabled = useSyncExternalStore(sounds.subscribe, sounds.enabled, () => true);
  const label = enabled ? "Couper les sons" : "Activer les sons";

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      aria-pressed={enabled}
      onClick={sounds.toggle}
    >
      {enabled ? <Volume2Icon /> : <VolumeXIcon />}
    </Button>
  );
}
