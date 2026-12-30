/**
 * countSound.ts: optional short tone when the counter goes up.
 *
 * The preference is stored per device in localStorage and is off by default.
 * The tone is synthesized, so there is no audio file to ship. It is played by
 * the app window only, never by the /overlay browser source.
 */

/** When the tone plays: never, on auto-detected encounters, or on every one. */
export type CountSoundMode = "off" | "detector" | "all";

/** Stored tone preference. Volume runs from 0 to 1. */
export interface CountSound {
  mode: CountSoundMode;
  volume: number;
}

const KEY = "encounty-count-sound";
const DEFAULT: CountSound = { mode: "off", volume: 0.5 };

/** Read the stored preference, falling back to "off" for anything unreadable. */
export function getCountSound(): CountSound {
  try {
    const { mode, volume } = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<CountSound>;
    return {
      mode: mode === "detector" || mode === "all" ? mode : DEFAULT.mode,
      volume: typeof volume === "number" && volume >= 0 && volume <= 1 ? volume : DEFAULT.volume,
    };
  } catch {
    return DEFAULT;
  }
}

/** Store the preference for this device. */
export function setCountSound(sound: CountSound): void {
  localStorage.setItem(KEY, JSON.stringify(sound));
}

let context: AudioContext | null = null;

/** Play the tone once. A missing audio device must never disturb counting. */
export async function playCountTone(volume: number): Promise<void> {
  if (volume <= 0) return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") await context.resume();
    const start = context.currentTime;
    const gain = context.createGain();
    // Fade out instead of cutting off, which would be heard as a click. The
    // factor keeps full volume comfortable next to a video.
    gain.gain.setValueAtTime(volume * 0.4, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    const tone = context.createOscillator();
    tone.frequency.value = 880;
    tone.connect(gain).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.18);
  } catch (err) {
    console.warn("[CountSound] Could not play the tone:", err);
  }
}

/** Play the tone for a counted encounter if the preference asks for it. */
export function notifyCount(detected: boolean): void {
  const { mode, volume } = getCountSound();
  if (mode === "all" || (mode === "detector" && detected)) void playCountTone(volume);
}
