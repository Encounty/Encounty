import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  MAX_SOUND_BYTES,
  clearSoundFile,
  getCountSound,
  getSoundFileName,
  notifyCount,
  playCountSound,
  setCountSound,
  setSoundFile,
} from "./countSound";

const start = vi.fn();
const startFile = vi.fn();

/** Minimal AudioContext stand-in, jsdom has none. */
class FakeAudioContext {
  state = "running";
  currentTime = 0;
  destination = {};
  decodeAudioData(data: ArrayBuffer) {
    return data.byteLength > 2 ? Promise.resolve({}) : Promise.reject(new Error("no audio"));
  }
  createBufferSource() {
    return { buffer: null, connect: vi.fn(), start: startFile, stop: vi.fn() };
  }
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
    clearSoundFile();
    start.mockClear();
    startFile.mockClear();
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
  ] as const)("%s", async (_name, sound, detected, plays) => {
    if (sound) setCountSound(sound);
    notifyCount(detected);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(start).toHaveBeenCalledTimes(plays);
  });

  it.each(["{broken", "null", '{"mode":"loud","volume":7}'])("treats %s as off", (stored) => {
    localStorage.setItem("encounty-count-sound", stored);
    expect(getCountSound()).toEqual({ mode: "off", volume: 0.5 });
  });

  it("plays a custom file until it is reset", async () => {
    expect(await setSoundFile(new File(["abcd"], "ding.wav"))).toBeNull();
    expect(getSoundFileName()).toBe("ding.wav");
    await playCountSound(1);
    expect(startFile).toHaveBeenCalledTimes(1);
    expect(start).not.toHaveBeenCalled();

    clearSoundFile();
    await playCountSound(1);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("refuses unusable files and keeps the current one", async () => {
    await setSoundFile(new File(["abcd"], "ding.wav"));
    expect(await setSoundFile(new File(["x"], "text.txt"))).toBe("unreadable");
    const large = new File([new Uint8Array(MAX_SOUND_BYTES + 1)], "song.mp3");
    expect(await setSoundFile(large)).toBe("tooLarge");
    expect(getSoundFileName()).toBe("ding.wav");
  });
});
