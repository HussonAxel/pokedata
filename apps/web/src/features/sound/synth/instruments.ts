import type { NoiseColor } from "./buffers";
import { clamp } from "./math";

export interface ToneOptions {
  freq: number;
  glideTo?: number;
  glideTime?: number;
  detune?: number;
  waveform?: OscillatorType;
  attack: number;
  decay: number;
  peak: number;
  offset?: number;
  pan?: number;
}

export interface NoiseOptions {
  color?: NoiseColor;
  filterType: BiquadFilterType;
  freq: number;
  glideTo?: number;
  glideTime?: number;
  q?: number;
  attack: number;
  decay: number;
  peak: number;
  offset?: number;
  pan?: number;
}

export interface ChimeOptions {
  freq: number;
  peak: number;
  decay: number;
  attack?: number;
  offset?: number;
  pan?: number;
  brightness?: number;
  mallet?: number;
  shimmer?: boolean;
}

export interface WoodOptions {
  freq: number;
  peak: number;
  decay: number;
  attack?: number;
  offset?: number;
  pan?: number;
  mallet?: number;
}

// Les deux générateurs de base, branchés sur la voix en cours.
export interface Generators {
  tone(options: ToneOptions): void;
  noise(options: NoiseOptions): void;
}

export interface Instruments extends Generators {
  chime(options: ChimeOptions): void;
  wood(options: WoodOptions): void;
}

export function createInstruments({ tone, noise }: Generators): Instruments {
  return {
    tone,
    noise,

    chime({
      freq,
      peak,
      decay,
      attack = 0.003,
      offset = 0,
      pan = 0,
      brightness = 1,
      mallet = 0.04,
      shimmer = false,
    }) {
      // Fondamentale chaleureuse + harmoniques acoustiques ouvertes jusqu'à ~12 kHz.
      tone({ freq, attack, decay, peak, offset, pan });
      tone({
        freq: freq * 2,
        attack,
        decay: decay * 0.56,
        peak: peak * 0.28 * brightness,
        offset,
        pan: clamp(pan * 0.85, -1, 1),
      });
      tone({
        freq: freq * 3,
        attack: Math.max(0.002, attack * 0.85),
        decay: decay * 0.3,
        peak: peak * 0.11 * brightness,
        offset,
        pan: clamp(pan + 0.06, -1, 1),
      });
      tone({
        freq: freq * 4,
        attack: 0.002,
        decay: decay * 0.18,
        peak: peak * 0.055 * brightness,
        offset,
        pan: clamp(pan - 0.06, -1, 1),
      });
      if (shimmer) {
        tone({
          freq: freq * 2,
          detune: 4.5,
          attack: attack + 0.008,
          decay: decay * 0.65,
          peak: peak * 0.09,
          offset,
          pan: clamp(pan + 0.18, -1, 1),
        });
        tone({
          freq: freq * 2,
          detune: -4.5,
          attack: attack + 0.008,
          decay: decay * 0.65,
          peak: peak * 0.09,
          offset,
          pan: clamp(pan - 0.18, -1, 1),
        });
      }
      if (mallet > 0) {
        noise({
          color: "pink",
          filterType: "bandpass",
          freq: clamp(freq * 4.5, 3200, 7200),
          q: 1.1,
          attack: 0.001,
          decay: 0.0055,
          peak: mallet,
          offset,
          pan,
        });
      }
    },

    wood({ freq, peak, decay, attack = 0.0025, offset = 0, pan = 0, mallet = 0.06 }) {
      // Lame de bois / marimba accordée : fondamentale souple + partiel caractéristique 3.98x.
      tone({
        freq: freq * 1.045,
        glideTo: freq,
        glideTime: 0.015,
        attack,
        decay,
        peak,
        offset,
        pan,
      });
      tone({
        freq: freq * 2,
        attack,
        decay: decay * 0.42,
        peak: peak * 0.14,
        offset,
        pan,
      });
      tone({
        freq: freq * 3.98,
        attack: 0.0018,
        decay: decay * 0.24,
        peak: peak * 0.17,
        offset,
        pan: clamp(pan * 0.7, -1, 1),
      });
      if (mallet > 0) {
        noise({
          color: "pink",
          filterType: "bandpass",
          freq: 2900,
          q: 1.0,
          attack: 0.001,
          decay: 0.007,
          peak: mallet,
          offset,
          pan,
        });
      }
    },
  };
}
