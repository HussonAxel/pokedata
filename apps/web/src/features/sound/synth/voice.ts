import type { CueParams, CueSpec } from "../cues/types";
import { createInstruments, type NoiseOptions, type ToneOptions } from "./instruments";
import { clamp, LN_1000 } from "./math";
import type { OutputBus } from "./output";

export interface Voice {
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  endAt: number;
}

// Programme toutes les notes d’un son à partir de `startAt`.
export function scheduleVoice(
  ctx: BaseAudioContext,
  output: OutputBus,
  params: CueParams,
  startAt: number,
  spec: CueSpec,
): Voice {
  const random = params.random ?? Math.random;
  const maxFreq = ctx.sampleRate * 0.44;

  const cueGain = ctx.createGain();
  cueGain.gain.value = 1;
  cueGain.connect(output.dry);

  const nodes: AudioNode[] = [cueGain];
  if (spec.room > 0) {
    const send = ctx.createGain();
    send.gain.value = spec.room;
    cueGain.connect(send).connect(output.room);
    nodes.push(send);
  }

  const sources: AudioScheduledSourceNode[] = [];
  let endAt = startAt;

  function connectWithPan(node: AudioNode, pan?: number) {
    if (pan && typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      node.connect(panner).connect(cueGain);
      nodes.push(panner);
    } else {
      node.connect(cueGain);
    }
  }

  function scheduleEnvelope(
    gain: GainNode,
    peak: number,
    t0: number,
    attack: number,
    decay: number,
    source: AudioScheduledSourceNode,
  ) {
    const safeAttack = Math.max(0.001, attack);
    const safeDecay = Math.max(0.003, decay);
    const tau = safeDecay / LN_1000;
    const tailAt = t0 + safeAttack + safeDecay;
    const zeroAt = tailAt + 0.012;
    const stopAt = zeroAt + 0.012;

    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + safeAttack);
    gain.gain.setTargetAtTime(0, t0 + safeAttack, tau);
    gain.gain.setValueAtTime(peak * 0.001, tailAt);
    gain.gain.linearRampToValueAtTime(0, zeroAt);

    source.stop(stopAt);
    sources.push(source);
    if (stopAt > endAt) endAt = stopAt;
  }

  function tone({
    freq,
    glideTo,
    glideTime,
    detune,
    waveform = "sine",
    attack,
    decay,
    peak,
    offset = 0,
    pan,
  }: ToneOptions) {
    if (peak <= 0 || freq > maxFreq) return;
    const t0 = startAt + offset;
    const osc = ctx.createOscillator();
    osc.type = waveform;
    const startFreq = clamp(freq, 20, maxFreq);
    osc.frequency.setValueAtTime(startFreq, t0);
    if (glideTo !== undefined) {
      const targetFreq = clamp(glideTo, 20, maxFreq);
      const dur = Math.max(0.002, glideTime ?? attack + decay);
      osc.frequency.exponentialRampToValueAtTime(targetFreq, t0 + dur);
    }
    if (detune) osc.detune.value = detune;

    const amp = ctx.createGain();
    osc.connect(amp);
    connectWithPan(amp, pan);
    nodes.push(osc, amp);

    osc.start(t0);
    scheduleEnvelope(amp, peak, t0, attack, decay, osc);
  }

  function noise({
    color = "white",
    filterType,
    freq,
    glideTo,
    glideTime,
    q = 1,
    attack,
    decay,
    peak,
    offset = 0,
    pan,
  }: NoiseOptions) {
    if (peak <= 0) return;
    const t0 = startAt + offset;
    const buffer = output.noise[color];
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    const startFreq = clamp(freq, 30, maxFreq);
    filter.frequency.setValueAtTime(startFreq, t0);
    if (glideTo !== undefined) {
      const targetFreq = clamp(glideTo, 30, maxFreq);
      const dur = Math.max(0.002, glideTime ?? attack + decay);
      filter.frequency.exponentialRampToValueAtTime(targetFreq, t0 + dur);
    }

    const amp = ctx.createGain();
    src.connect(filter).connect(amp);
    connectWithPan(amp, pan);
    nodes.push(src, filter, amp);

    src.start(t0, random() * buffer.duration);
    scheduleEnvelope(amp, peak, t0, attack, decay, src);
  }

  spec.build(createInstruments({ tone, noise }), random);

  return { gain: cueGain, sources, nodes, endAt };
}
