import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getCountSound, notifyCount, setCountSound } from "./countSound";

const start = vi.fn();

/** Minimal AudioContext stand-in, jsdom has none. */
class FakeAudioContext {
  state = "running";
  currentTime = 0;
  destination = {};
  createGain() {
    return {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    };
  }
  createOscillator() {
    return { frequency: { value: 0 }, connect: (n: unknown) => n, start, stop: vi.fn() };
  }
}

describe("countSound", () => {
  beforeEach(() => {
    localStorage.clear();
    start.mockClear();
    vi.stubGlobal("AudioContext", FakeAudioContext);
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["nothing stored", null, true, 0],
    ["off", { mode: "off", volume: 1 }, true, 0],
    ["detector, detected", { mode: "detector", volume: 1 }, true, 1],
    ["detector, by hand", { mode: "detector", volume: 1 }, false, 0],
    ["all, by hand", { mode: "all", volume: 1 }, false, 1],
    ["all, muted", { mode: "all", volume: 0 }, false, 0],
  ] as const)("%s", (_name, sound, detected, plays) => {
    if (sound) setCountSound(sound);
    notifyCount(detected);
    expect(start).toHaveBeenCalledTimes(plays);
  });

  it.each(["{broken", "null", '{"mode":"loud","volume":7}'])("treats %s as off", (stored) => {
    localStorage.setItem("encounty-count-sound", stored);
    expect(getCountSound()).toEqual({ mode: "off", volume: 0.5 });
  });
});
