import {
  cancelSuspend,
  ensureContext,
  isCurrent,
  isWarming,
  primePipeline,
  resumeContext,
} from "./context";
import { specFor } from "./cues";
import type { CueKey, CueParams, CueSpec } from "./cues/types";
import { soundEnabled } from "./preference";
import { nowMs } from "./synth/math";
import type { OutputBus } from "./synth/output";
import { scheduleVoice } from "./synth/voice";
import { fadeLatest, makeRoom, track } from "./voices";

// Un son part toujours un peu dans le futur, sinon son attaque serait tronquée.
const LEAD_MIN = 0.012;
const LEAD_MARGIN = 0.006;
const LEAD_WAKE_EXTRA = 0.016;
// Au-delà, un son retardé par le réveil de la sortie tomberait à contretemps.
const RESUME_FRESHNESS_MS = 700;

const lastTriggeredAt = new Map<CueKey, number>();

function playNow(
  ctx: AudioContext,
  output: OutputBus,
  params: CueParams,
  spec: CueSpec,
  justWoke: boolean,
) {
  if (!soundEnabled() || ctx.state !== "running") return;
  cancelSuspend();
  primePipeline(ctx);

  const warming = justWoke || ctx.currentTime < 0.04 || isWarming();
  const lead = Math.max(LEAD_MIN, (ctx.baseLatency || 0.01) + LEAD_MARGIN);
  const startAt = ctx.currentTime + lead + (warming ? LEAD_WAKE_EXTRA : 0);

  if (spec.retrigger === "replace") fadeLatest(params.key, startAt, spec.replaceFade ?? 0.015);
  makeRoom(startAt);
  track(ctx, params.key, scheduleVoice(ctx, output, params, startAt, spec));
}

function tooSoon({ minIntervalMs = 0 }: CueSpec, key: CueKey) {
  if (!minIntervalMs) return false;
  const now = nowMs();
  if (now - (lastTriggeredAt.get(key) ?? -Infinity) < minIntervalMs) return true;
  lastTriggeredAt.set(key, now);
  return false;
}

export function play(params: CueParams) {
  if (!soundEnabled()) return;
  const spec = specFor(params);
  if (tooSoon(spec, params.key)) return;
  const ready = ensureContext();
  if (!ready) return;
  const { ctx, bus } = ready;

  if (ctx.state === "running") {
    playNow(ctx, bus, params, spec, false);
    return;
  }
  const requestedAt = nowMs();
  void resumeContext(ctx).then((running) => {
    if (!running || !isCurrent(ctx)) return;
    if (nowMs() - requestedAt > RESUME_FRESHNESS_MS) return;
    playNow(ctx, bus, params, spec, true);
  });
}
