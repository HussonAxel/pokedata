import { cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { SoundToggle } from "./sound-toggle";
import { sounds } from "./sounds";
import { useInterfaceSounds } from "./use-interface-sounds";

beforeEach(() => {
  vi.useFakeTimers();
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("joue seulement le son du contrôle actif le plus proche et retire les écouteurs au démontage", () => {
  const tap = vi.spyOn(sounds, "tap").mockImplementation(() => {});
  const select = vi.spyOn(sounds, "select").mockImplementation(() => {});
  const { unmount } = renderHook(useInterfaceSounds);
  render(
    <div data-sound="tap">
      <button data-sound="select">
        <span>Génération 9</span>
      </button>
      <button disabled data-sound="select">
        Indisponible
      </button>
      <button aria-disabled="true" data-sound="tap">
        Inactif
      </button>
      <span>Pokédex</span>
    </div>,
  );
  const option = screen.getByText("Génération 9");
  fireEvent.mouseOver(option);
  fireEvent.keyDown(option, { key: "a" });
  fireEvent.click(screen.getByText("Indisponible"));
  fireEvent.click(screen.getByText("Inactif"));
  expect(tap).not.toHaveBeenCalled();
  expect(select).not.toHaveBeenCalled();

  fireEvent.click(option);
  fireEvent.click(screen.getByText("Pokédex"));
  unmount();
  fireEvent.click(option);
  expect(select).toHaveBeenCalledTimes(1);
  expect(tap).toHaveBeenCalledTimes(1);
});

it("synchronise les deux boutons et conserve le réglage sans Web Audio", () => {
  render(
    <>
      <SoundToggle />
      <SoundToggle />
    </>,
  );
  fireEvent.click(screen.getAllByRole("button", { name: "Couper les sons" })[0]);
  expect(localStorage.getItem("pokedata:sons")).toBe("off");
  const muted = screen.getAllByRole("button", { name: "Activer les sons" });
  expect(muted).toHaveLength(2);
  fireEvent.click(muted[1]);
  expect(localStorage.getItem("pokedata:sons")).toBe("on");
  expect(screen.getAllByRole("button", { name: "Couper les sons" })).toHaveLength(2);
});

// Les nœuds simulent la planification Web Audio sans sortie matérielle dans jsdom.
class AudioNodeStub {
  value = 0;
  gain = this;
  frequency = this;
  detune = this;
  pan = this;
  Q = this;
  connect(target: AudioNodeStub) {
    return target;
  }
  disconnect() {}
  start() {}
  stop() {}
  setValueAtTime(value: number) {
    this.value = value;
  }
  cancelScheduledValues() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
}

async function setupAudio(state: AudioContextState = "running") {
  vi.resetModules();
  const notes: { frequency: number; time: number }[] = [];
  const contexts: Context[] = [];
  class Context extends EventTarget {
    constructor() {
      super();
      contexts.push(this);
    }
    state = state;
    sampleRate = 48_000;
    currentTime = 0.5;
    baseLatency = 0.01;
    destination = new AudioNodeStub();
    createGain() {
      return new AudioNodeStub();
    }
    createBiquadFilter() {
      return new AudioNodeStub();
    }
    createStereoPanner() {
      return new AudioNodeStub();
    }
    createConvolver() {
      return new AudioNodeStub();
    }
    createBufferSource() {
      return new AudioNodeStub();
    }
    createBuffer(_: number, length: number) {
      return { duration: length / this.sampleRate, getChannelData: () => new Float32Array(length) };
    }
    createOscillator() {
      const node = new AudioNodeStub();
      node.start = (time = 0) => notes.push({ frequency: node.frequency.value, time });
      return node;
    }
    async suspend() {
      this.state = "suspended";
    }
    async resume() {
      this.state = "running";
    }
  }
  vi.stubGlobal("AudioContext", Context);
  const { sounds } = await import("./sounds");
  const { useInterfaceSounds } = await import("./use-interface-sounds");
  renderHook(useInterfaceSounds);
  return { contexts, notes, sounds };
}

it("respecte la préférence existante dès le premier geste et ne sonne qu’à la réactivation", async () => {
  localStorage.setItem("pokedata:sons", "off");
  const { contexts, notes, sounds } = await setupAudio();
  fireEvent.pointerDown(document.body);
  sounds.select();
  sounds.error();
  expect(contexts).toHaveLength(0);
  sounds.toggle();
  expect(notes.length).toBeGreaterThan(0);
  notes.length = 0;
  sounds.toggle();
  sounds.success();
  expect(notes).toHaveLength(0);
});

it("prépare la sortie sans son, distingue les deux sens et filtre les sélections en rafale", async () => {
  const { contexts, notes, sounds } = await setupAudio();
  expect(contexts).toHaveLength(0);
  fireEvent.keyDown(document.body);
  expect(contexts).toHaveLength(1);
  expect(notes).toHaveLength(0);
  sounds.select(-1);
  const previous = notes[0];
  expect(previous.time).toBeGreaterThan(0.51);
  notes.length = 0;
  sounds.select(1);
  expect(notes).toHaveLength(0);
  await vi.advanceTimersByTimeAsync(40);
  sounds.select(1);
  expect(notes[0].frequency).toBeLessThan(previous.frequency);
  expect(contexts).toHaveLength(1);
});

it("annule les sons en attente quand le visiteur coupe le son pendant la reprise", async () => {
  const { notes, sounds } = await setupAudio("suspended");
  sounds.success();
  sounds.toggle();
  await vi.advanceTimersByTimeAsync(1);
  expect(notes).toHaveLength(0);
});

it("suspend la sortie masquée au repos puis la réveille au retour", async () => {
  const { contexts, notes, sounds } = await setupAudio();
  sounds.error();
  expect(notes.length).toBeGreaterThan(0);
  const ctx = contexts[0];
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(15_000);
  expect(ctx.state).toBe("suspended");
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  expect(ctx.state).toBe("running");
});
