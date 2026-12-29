import { vary } from "../synth/math";
import type { CueSpec } from "./types";

export function success(): CueSpec {
  const base = 523.25;
  return {
    room: 0.15,
    retrigger: "stack",
    build(b) {
      // Quinte montante claire et cristalline.
      b.chime({
        freq: base,
        peak: 0.38,
        decay: 0.48,
        pan: -0.14,
        brightness: 1.0,
        mallet: 0.078,
      });
      b.chime({
        freq: base * 1.5,
        peak: 0.35,
        decay: 0.58,
        offset: 0.062,
        pan: 0.16,
        brightness: 1.05,
        mallet: 0.068,
        shimmer: true,
      });
    },
  };
}

export function error(): CueSpec {
  return {
    room: 0.07,
    retrigger: "replace",
    replaceFade: 0.018,
    // Chaque nouvelle tentative rejoue l'attaque immédiatement, même en rafale.
    minIntervalMs: 0,
    build(b, random) {
      const pitch = vary(0.018, random);
      const level = vary(0.03, random);
      // Double pulsation bois/marimba descendante : ferme, lisible, sans agressivité.
      b.tone({
        freq: 165 * pitch,
        glideTo: 102 * pitch,
        glideTime: 0.034,
        attack: 0.002,
        decay: 0.065,
        peak: 0.19 * level,
      });
      b.wood({
        freq: 330 * pitch,
        peak: 0.34 * level,
        decay: 0.16,
        pan: -0.08,
        mallet: 0.11 * level,
      });
      b.wood({
        freq: 247 * pitch,
        peak: 0.36 * level,
        decay: 0.22,
        offset: 0.076,
        pan: 0.08,
        mallet: 0.1 * level,
      });
    },
  };
}
