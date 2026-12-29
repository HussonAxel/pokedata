import { semitoneRatio, vary } from "../synth/math";
import type { CueParams, CueSpec } from "./types";

export function toggle(): CueSpec {
  return {
    room: 0.1,
    retrigger: "replace",
    replaceFade: 0.015,
    build(b) {
      // Déclic franc + micro-accord montant pour confirmer le retour du son.
      b.tone({
        freq: 480,
        glideTo: 300,
        glideTime: 0.012,
        attack: 0.0015,
        decay: 0.026,
        peak: 0.21,
      });
      b.noise({
        color: "white",
        filterType: "bandpass",
        freq: 3800,
        q: 1.6,
        attack: 0.001,
        decay: 0.005,
        peak: 0.14,
      });
      b.chime({
        freq: 880,
        peak: 0.24,
        decay: 0.1,
        attack: 0.002,
        offset: 0.008,
        pan: -0.08,
        brightness: 0.8,
        mallet: 0,
      });
      b.chime({
        freq: 1174.66,
        peak: 0.27,
        decay: 0.16,
        attack: 0.002,
        offset: 0.04,
        pan: 0.08,
        brightness: 0.85,
        mallet: 0,
      });
    },
  };
}

export function select(params: CueParams): CueSpec {
  const dir = params.direction ?? 0;
  const dirShift = dir < 0 ? 0.6 : dir > 0 ? -0.6 : 0;
  return {
    room: 0.05,
    retrigger: "replace",
    replaceFade: 0.01,
    minIntervalMs: 26,
    build(b, random) {
      const pitch = semitoneRatio(dirShift) * vary(0.01, random);
      const level = vary(0.04, random);
      b.tone({
        freq: 960 * pitch,
        glideTo: 780 * pitch,
        glideTime: 0.01,
        attack: 0.0015,
        decay: 0.045,
        peak: 0.2 * level,
      });
      b.tone({
        freq: 2060 * pitch,
        attack: 0.0015,
        decay: 0.028,
        peak: 0.058 * level,
      });
      b.noise({
        color: "white",
        filterType: "bandpass",
        freq: 4400,
        q: 1.5,
        attack: 0.001,
        decay: 0.004,
        peak: 0.105 * level,
      });
    },
  };
}

export function tap(): CueSpec {
  return {
    room: 0.05,
    retrigger: "replace",
    replaceFade: 0.01,
    minIntervalMs: 22,
    build(b, random) {
      const pitch = vary(0.015, random);
      const level = vary(0.04, random);
      // Contact sec + petite résonance verre/bois : discret mais distinct.
      b.tone({
        freq: 520 * pitch,
        glideTo: 330 * pitch,
        glideTime: 0.013,
        attack: 0.0015,
        decay: 0.04,
        peak: 0.18 * level,
      });
      b.tone({
        freq: 1240 * pitch,
        attack: 0.002,
        decay: 0.072,
        peak: 0.072 * level,
      });
      b.tone({
        freq: 3410 * pitch,
        attack: 0.0015,
        decay: 0.028,
        peak: 0.022 * level,
      });
      b.noise({
        color: "white",
        filterType: "bandpass",
        freq: 4600,
        q: 1.4,
        attack: 0.001,
        decay: 0.004,
        peak: 0.1 * level,
      });
    },
  };
}
