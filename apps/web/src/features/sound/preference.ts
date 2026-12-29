const key = "pokedata:sons";

let enabled = true;
try {
  if (typeof window !== "undefined") enabled = window.localStorage.getItem(key) !== "off";
} catch {
  // Les sons restent utilisables si le stockage est bloqué.
}

const listeners = new Set<() => void>();

export const soundEnabled = () => enabled;

export function setSoundEnabled(value: boolean) {
  enabled = value;
  try {
    window.localStorage.setItem(key, enabled ? "on" : "off");
  } catch {
    // Dans ce cas, le réglage ne vaut que pour la session en cours.
  }
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
