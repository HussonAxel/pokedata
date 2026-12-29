import type { CueKey } from "./cues/types";
import type { Voice } from "./synth/voice";

const MAX_VOICES = 20;

interface ActiveVoice extends Voice {
  key: CueKey;
  ctx: BaseAudioContext;
  ended: boolean;
  fading: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

const active = new Set<ActiveVoice>();
const latest = new Map<CueKey, ActiveVoice>();

function cancelAndFade(param: AudioParam, at: number, duration: number) {
  if (typeof param.cancelAndHoldAtTime === "function") {
    param.cancelAndHoldAtTime(at);
  } else {
    param.cancelScheduledValues(at);
    param.setValueAtTime(param.value, at);
  }
  param.linearRampToValueAtTime(0, at + duration);
}

function release(voice: ActiveVoice) {
  if (voice.ended) return;
  voice.ended = true;
  clearTimeout(voice.timer);
  for (const node of voice.nodes) {
    try {
      node.disconnect();
    } catch {
      // Déjà déconnecté.
    }
  }
  active.delete(voice);
  if (latest.get(voice.key) === voice) latest.delete(voice.key);
}

function releaseAt(voice: ActiveVoice, time: number, minimumMs: number) {
  const delay = Math.max(minimumMs, (time - voice.ctx.currentTime) * 1000);
  clearTimeout(voice.timer);
  voice.timer = setTimeout(() => release(voice), delay);
}

function fadeOut(voice: ActiveVoice, at: number, duration: number) {
  if (voice.ended || voice.fading) return;
  voice.fading = true;
  cancelAndFade(voice.gain.gain, at, duration);
  const stopAt = at + duration + 0.015;
  for (const source of voice.sources) {
    try {
      source.stop(stopAt);
    } catch {
      // Source déjà arrêtée.
    }
  }
  releaseAt(voice, stopAt + 0.08, 0);
}

export const hasActiveVoices = () => active.size > 0;

// Un nouveau contexte audio ne connaît plus les voix de l’ancien.
export function forgetVoices() {
  active.clear();
  latest.clear();
}

export function track(ctx: BaseAudioContext, key: CueKey, voice: Voice) {
  const tracked: ActiveVoice = { ...voice, key, ctx, ended: false, fading: false };
  active.add(tracked);
  latest.set(key, tracked);
  releaseAt(tracked, voice.endAt + 0.12, 40);
}

export function fadeLatest(key: CueKey, at: number, duration: number) {
  const voice = latest.get(key);
  if (voice) fadeOut(voice, at, duration);
}

// Garde de la marge sans compresseur quand beaucoup de sons se chevauchent.
export function makeRoom(at: number) {
  const playing = [...active].filter((voice) => !voice.fading);
  if (playing.length >= MAX_VOICES) fadeOut(playing[0], at, 0.018);
}

export function stopAllVoices() {
  for (const voice of active) fadeOut(voice, voice.ctx.currentTime, 0.018);
}
