/**
 * CountSoundSetting.tsx: Row choosing when a tone plays on a counted encounter,
 * and how loud. Local (per-device) preference, see utils/countSound.
 */
import { useState } from "react";
import {
  getCountSound,
  playCountTone,
  setCountSound,
  type CountSound,
  type CountSoundMode,
} from "../../utils/countSound";

const MODES: readonly CountSoundMode[] = ["off", "detector", "all"];

/** Renders the tone selector and, unless it is off, the volume slider. */
export function CountSoundSetting({ t }: Readonly<{ t: (key: string) => string }>) {
  const [sound, setSound] = useState(getCountSound);

  const update = (patch: Partial<CountSound>) => {
    const next = { ...sound, ...patch };
    setSound(next);
    setCountSound(next);
  };
  const preview = () => void playCountTone(sound.volume);

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm text-text-primary">{t("settings.countSound")}</p>
        <p className="text-xs text-text-muted mt-0.5 max-w-sm">{t("settings.countSoundDesc")}</p>
      </div>
      <div className="flex flex-col items-end gap-2">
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
        )}
      </div>
    </div>
  );
}
