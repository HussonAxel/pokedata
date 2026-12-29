import { soundEnabled } from "./preference";
import { nowMs } from "./synth/math";
import { createOutputBus, type OutputBus } from "./synth/output";
import { forgetVoices, hasActiveVoices } from "./voices";

const WAKE_SETTLE_MS = 45;
const HIDDEN_SUSPEND_MS = 15_000;

let context: AudioContext | null = null;
let bus: OutputBus | null = null;
let resumeInFlight: Promise<boolean> | null = null;
let wokeAt = -Infinity;
let primed = false;
let hiddenTimer: ReturnType<typeof setTimeout> | undefined;

export const isCurrent = (ctx: AudioContext) => ctx === context;

// La sortie matérielle vient de se réveiller : le début d’un son serait coupé.
export const isWarming = () => nowMs() - wokeAt < WAKE_SETTLE_MS;

function createContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const scope = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Constructor = scope.AudioContext ?? scope.webkitAudioContext;
  if (!Constructor) return null;
  try {
    return new Constructor({ latencyHint: "interactive" });
  } catch {
    try {
      return new Constructor();
    } catch {
      return null;
    }
  }
}

export function ensureContext(): { ctx: AudioContext; bus: OutputBus } | null {
  if (context && context.state !== "closed" && bus) return { ctx: context, bus };
  const created = createContext();
  if (!created) return null;

  context = created;
  bus = createOutputBus(created);
  forgetVoices();
  resumeInFlight = null;
  primed = false;
  wokeAt = created.state === "running" ? nowMs() : -Infinity;

  created.addEventListener?.("statechange", () => {
    if (!isCurrent(created)) return;
    if (created.state === "running") wokeAt = nowMs();
    else primed = false;
  });
  return { ctx: created, bus };
}

// Un échantillon silencieux réveille la sortie matérielle avant le premier vrai son.
export function primePipeline(ctx: AudioContext) {
  if (primed || ctx.state !== "running") return;
  primed = true;
  try {
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    source.connect(ctx.destination);
    source.start(0);
    source.onended = () => source.disconnect();
  } catch {
    // Le contexte a pu être suspendu entre-temps.
  }
}

export function resumeContext(ctx: AudioContext): Promise<boolean> {
  if (ctx.state === "running") {
    if (!Number.isFinite(wokeAt)) wokeAt = nowMs();
    primePipeline(ctx);
    return Promise.resolve(true);
  }
  resumeInFlight ??= ctx
    .resume()
    .then(() => {
      const running = ctx.state === "running";
      if (running) {
        wokeAt = nowMs();
        primePipeline(ctx);
      }
      return running;
    })
    .catch(() => false)
    .finally(() => {
      resumeInFlight = null;
    });
  return resumeInFlight;
}

export function cancelSuspend() {
  clearTimeout(hiddenTimer);
  hiddenTimer = undefined;
}

// Les navigateurs n’autorisent le son qu’après un geste : on prépare la sortie dès le premier.
function warmUp() {
  if (!soundEnabled()) return;
  cancelSuspend();
  const ready = ensureContext();
  if (ready) void resumeContext(ready.ctx);
}

function suspendWhenIdle() {
  hiddenTimer = undefined;
  if (document.hidden && !hasActiveVoices() && context?.state === "running") {
    void context.suspend().catch(() => {});
  }
}

function onVisibilityChange() {
  cancelSuspend();
  if (document.hidden) {
    if (context?.state === "running") {
      hiddenTimer = setTimeout(suspendWhenIdle, HIDDEN_SUSPEND_MS);
    }
  } else if (soundEnabled() && context?.state === "suspended") {
    void resumeContext(context);
  }
}

export function bindAudioContext(signal: AbortSignal) {
  for (const type of ["pointerdown", "keydown", "touchstart"] as const) {
    window.addEventListener(type, warmUp, { capture: true, passive: true, signal });
  }
  document.addEventListener("visibilitychange", onVisibilityChange, { signal });
  signal.addEventListener("abort", cancelSuspend, { once: true });
}
