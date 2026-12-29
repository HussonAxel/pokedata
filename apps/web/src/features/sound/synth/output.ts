import { buildNoiseBuffer, buildRoomImpulse, type NoiseColor } from "./buffers";

export interface OutputBus {
  dry: GainNode;
  room: GainNode;
  master: GainNode;
  noise: Record<NoiseColor, AudioBuffer>;
}

// Chaîne linéaire sans compresseur ni écrêteur : zéro latence lookahead, zéro pompage.
export function createOutputBus(ctx: BaseAudioContext): OutputBus {
  const dry = ctx.createGain();
  const room = ctx.createGain();
  const master = ctx.createGain();

  const dcBlock = ctx.createBiquadFilter();
  dcBlock.type = "highpass";
  dcBlock.frequency.value = 24;
  dcBlock.Q.value = 0.5;

  const roomTone = ctx.createBiquadFilter();
  roomTone.type = "lowpass";
  roomTone.frequency.value = 7800;
  roomTone.Q.value = 0.5;

  const convolver = ctx.createConvolver();
  convolver.normalize = false;
  convolver.buffer = buildRoomImpulse(ctx);

  dry.connect(dcBlock);
  room.connect(roomTone).connect(convolver).connect(dcBlock);
  dcBlock.connect(master).connect(ctx.destination);

  return {
    dry,
    room,
    master,
    noise: {
      white: buildNoiseBuffer(ctx, "white"),
      pink: buildNoiseBuffer(ctx, "pink"),
    },
  };
}
