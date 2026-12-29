import type { Instruments } from "../synth/instruments";

export type CueKey = "tap" | "select" | "toggle" | "error" | "success";

export interface CueParams {
  key: CueKey;
  direction?: -1 | 1;
  random?: () => number;
}

export interface CueSpec {
  // Part du son envoyée dans la réverbération.
  room: number;
  // Une répétition remplace le son précédent ou s’y ajoute.
  retrigger: "replace" | "stack";
  replaceFade?: number;
  minIntervalMs?: number;
  build: (b: Instruments, random: () => number) => void;
}
