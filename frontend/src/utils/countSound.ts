/**
 * countSound.ts: optional short tone when the counter goes up.
 *
 * The preference is stored per device in localStorage and is off by default.
 * The default tone is synthesized, so there is no audio file to ship; the user
 * can replace it with a file of their own. It is played by the app window only,
 * never by the /overlay browser source.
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

const FILE_KEY = "encounty-count-sound-file";

/** Upper bound for a custom file, since localStorage holds about 5 MB in total. */
export const MAX_SOUND_BYTES = 1024 * 1024;

/** A custom sound as stored: its display name and base64 content. */
interface StoredFile {
  name: string;
  data: string;
}

let context: AudioContext | null = null;
/** Decoded custom file, kept so counting does not decode it every time. */
let decoded: AudioBuffer | null = null;
let playing: AudioBufferSourceNode | null = null;

function getFile(): StoredFile | null {
  try {
    const file = JSON.parse(localStorage.getItem(FILE_KEY) ?? "null") as StoredFile | null;
    return typeof file?.name === "string" && typeof file.data === "string" ? file : null;
  } catch {
    return null;
  }
}

/** Name of the chosen custom file, or null while the default tone is used. */
export function getSoundFileName(): string | null {
  return getFile()?.name ?? null;
}

/**
 * Use a custom file instead of the default tone. Returns why it was refused, or
 * null once it is stored. A refused file leaves the current choice in place.
 */
export async function setSoundFile(file: File): Promise<"tooLarge" | "unreadable" | null> {
  if (file.size > MAX_SOUND_BYTES) return "tooLarge";
  let buffer: AudioBuffer;
  let data = "";
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    for (const byte of bytes) data += String.fromCharCode(byte);
    context ??= new AudioContext();
    // decodeAudioData takes ownership of the buffer, so it runs last.
    buffer = await context.decodeAudioData(bytes.buffer);
  } catch {
    return "unreadable";
  }
  try {
    localStorage.setItem(FILE_KEY, JSON.stringify({ name: file.name, data: btoa(data) }));
  } catch {
    return "tooLarge";
  }
  decoded = buffer;
  return null;
}

/** Return to the default tone. */
export function clearSoundFile(): void {
  localStorage.removeItem(FILE_KEY);
  decoded = null;
}

/** Decode the stored custom file, or return null to use the default tone. */
async function loadSoundFile(ctx: AudioContext): Promise<AudioBuffer | null> {
  const file = getFile();
  if (!file) return null;
  try {
    decoded ??= await ctx.decodeAudioData(
      Uint8Array.from(atob(file.data), (char) => char.charCodeAt(0)).buffer,
    );
    return decoded;
  } catch {
    return null;
  }
}

/** Play the chosen sound once. A missing audio device must never disturb counting. */
export async function playCountSound(volume: number): Promise<void> {
  if (volume <= 0) return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") await context.resume();
    const buffer = await loadSoundFile(context);
    const gain = context.createGain();
    gain.connect(context.destination);
    if (buffer) {
      // Restart instead of layering: several hunts counting at once would
      // otherwise pile up copies of a longer file.
      playing?.stop();
      playing = context.createBufferSource();
      playing.buffer = buffer;
      gain.gain.value = volume;
      playing.connect(gain);
      playing.start();
      return;
    }
    const start = context.currentTime;
    // Fade out instead of cutting off, which would be heard as a click. The
    // factor keeps full volume comfortable next to a video.
    gain.gain.setValueAtTime(volume * 0.4, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    const tone = context.createOscillator();
    tone.frequency.value = 880;
    tone.connect(gain);
    tone.start(start);
    tone.stop(start + 0.18);
  } catch (err) {
    console.warn("[CountSound] Could not play the sound:", err);
  }
}

/** Play the sound for a counted encounter if the preference asks for it. */
export function notifyCount(detected: boolean): void {
  const { mode, volume } = getCountSound();
  if (mode === "all" || (mode === "detector" && detected)) void playCountSound(volume);
}
