// Durée, en unités de décroissance, pour perdre 60 dB.
export const LN_1000 = Math.log(1000);

export const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
export const semitoneRatio = (semitones: number) => 2 ** (semitones / 12);
export const vary = (amount: number, random: () => number) => 1 + (random() * 2 - 1) * amount;

export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
