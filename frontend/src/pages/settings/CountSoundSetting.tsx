/**
 * CountSoundSetting.tsx: Row choosing when a sound plays on a counted
 * encounter, which one and how loud. Local (per-device) preference, see utils/countSound.
 */
import { useRef, useState, type ChangeEvent } from "react";
import {
  clearSoundFile,
  getCountSound,
  getSoundFileName,
  playCountSound,
  setCountSound,
  setSoundFile,
  type CountSound,
  type CountSoundMode,
} from "../../utils/countSound";

const MODES: readonly CountSoundMode[] = ["off", "detector", "all"];

/** Renders the mode selector and, unless it is off, the volume and the file choice. */
export function CountSoundSetting({ t }: Readonly<{ t: (key: string) => string }>) {
  const [sound, setSound] = useState(getCountSound);

  const [fileName, setFileName] = useState(getSoundFileName);
  const [error, setError] = useState<"tooLarge" | "unreadable" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const pickFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so that choosing the same file again fires another change event.
    e.target.value = "";
    if (!file) return;
    const refused = await setSoundFile(file);
    setError(refused);
    if (refused) return;
    setFileName(file.name);
    preview();
  };

  const update = (patch: Partial<CountSound>) => {
    const next = { ...sound, ...patch };
    setSound(next);
    setCountSound(next);
  };
  const preview = () => void playCountSound(sound.volume);

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm text-text-primary">{t("settings.countSound")}</p>
        <p className="text-xs text-text-muted mt-0.5 max-w-sm">{t("settings.countSoundDesc")}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <select
          value={sound.mode}
          onChange={(e) => {
            const mode = e.target.value as CountSoundMode;
            update({ mode });
            if (mode !== "off") preview();
          }}
          aria-label={t("settings.countSound")}
          className="bg-bg-primary border border-border-input rounded-md px-2 py-1 text-sm text-text-primary outline-none focus:border-accent-blue/50"
        >
          {MODES.map((mode) => (
            <option key={mode} value={mode}>
              {t(`settings.countSound_${mode}`)}
            </option>
          ))}
        </select>
        {sound.mode !== "off" && (
          <>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sound.volume}
              onChange={(e) => update({ volume: Number(e.target.value) })}
              onPointerUp={preview}
              onKeyUp={preview}
              aria-label={t("settings.countSoundVolume")}
              title={t("settings.countSoundVolume")}
              className="w-36"
            />
            <div className="flex items-center gap-2 text-xs whitespace-nowrap">
              <span className="max-w-40 truncate text-text-muted" title={fileName ?? undefined}>
                {fileName ?? t("settings.countSoundDefault")}
              </span>
              {fileName && (
                <button
                  type="button"
                  onClick={() => {
                    clearSoundFile();
                    setFileName(null);
                    preview();
                  }}
                  className="min-h-6 px-2 rounded-md text-text-muted hover:text-text-primary transition-colors"
                >
                  {t("settings.countSoundReset")}
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="min-h-6 px-2 py-1 rounded-md bg-bg-primary border border-border-input text-text-primary hover:bg-bg-hover transition-colors"
              >
                {t("settings.countSoundChoose")}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="audio/*"
                hidden
                onChange={(e) => void pickFile(e)}
                data-testid="count-sound-file"
              />
            </div>
            {error && (
              <p role="alert" className="text-xs text-accent-red">
                {t(`settings.countSound_${error}`)}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
