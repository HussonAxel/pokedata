import { LN_1000, seeded } from "./math";

export type NoiseColor = "white" | "pink";

export function buildNoiseBuffer(ctx: BaseAudioContext, color: NoiseColor): AudioBuffer {
  const length = Math.max(1, Math.floor(0.5 * ctx.sampleRate));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const random = seeded(color === "white" ? 101 : 211);

  if (color === "white") {
    for (let i = 0; i < length; i++) data[i] = random() * 2 - 1;
    return buffer;
  }

  // Filtre de Paul Kellet pour un bruit rose doux et homogène.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return buffer;
}

export function buildRoomImpulse(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate;
  const decay = 0.38;
  const predelay = 0.009;
  const length = Math.max(1, Math.ceil((decay + predelay) * rate));
  const buffer = ctx.createBuffer(2, length, rate);
  const start = Math.floor(predelay * rate);
  const fall = LN_1000 / decay;
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  for (let channel = 0; channel < 2; channel++) {
    const data = channel === 0 ? left : right;
    const random = seeded(73 + channel * 7919);
    let low = 0;
    for (let i = start; i < length; i++) {
      const t = (i - start) / rate;
      const damping = Math.exp((-4.2 * t) / decay);
      low += damping * (random() * 2 - 1 - low);
      data[i] = low * Math.exp(-fall * t);
    }

    // Premières réflexions courtes pour donner de l'air sans effet caverneux.
    const taps = 8;
    for (let tap = 0; tap < taps; tap++) {
      const at = start + Math.floor(((tap + 0.3 + random() * 0.5) / taps) * 0.038 * rate);
      if (at < length) {
        data[at] += (random() * 2 - 1) * 0.55 * (1 - tap / (taps + 1));
      }
    }

    let energy = 0;
    for (let i = 0; i < length; i++) energy += data[i] * data[i];
    const scale = energy > 0 ? 1 / Math.sqrt(energy) : 0;
    for (let i = 0; i < length; i++) data[i] *= scale;
  }

  // Largeur stéréo naturelle (85 %) sans exagération au casque.
  for (let i = 0; i < length; i++) {
    const l = left[i];
    const r = right[i];
    const mid = (l + r) * 0.5;
    left[i] = mid + (l - mid) * 0.85;
    right[i] = mid + (r - mid) * 0.85;
  }

  return buffer;
}
