/**
 * locales/index.ts, i18next initialization with bundled translations.
 *
 * All translations are imported synchronously so the UI is ready on
 * first render without any loading flicker.
 */
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import de from "./de.json";
import en from "./en.json";
import fr from "./fr.json";
import es from "./es.json";
import ja from "./ja.json";
import it from "./it.json";
import pt from "./pt.json";

// useI18n() exposes t() with plain string keys and optional variables, so the
// per-key variable check i18next enables by default since v27 cannot apply.
declare module "i18next" {
  interface CustomTypeOptions {
    strictInterpolationChecks: false;
  }
}

/** Languages where translations are machine-generated and not human-verified. */
export const MACHINE_TRANSLATED_LOCALES = new Set(["en", "fr", "es", "ja", "it", "pt"]);

export type Locale = "de" | "en" | "fr" | "es" | "ja" | "it" | "pt";

export const LOCALES: { code: Locale; label: string; flag: string; machineTranslated: boolean }[] =
  [
    { code: "de", label: "Deutsch", flag: "🇩🇪", machineTranslated: false },
    { code: "en", label: "English", flag: "🇬🇧", machineTranslated: true },
    { code: "fr", label: "Français", flag: "🇫🇷", machineTranslated: true },
    { code: "es", label: "Español", flag: "🇪🇸", machineTranslated: true },
    { code: "it", label: "Italiano", flag: "🇮🇹", machineTranslated: true },
    { code: "pt", label: "Português", flag: "🇵🇹", machineTranslated: true },
    { code: "ja", label: "日本語", flag: "🇯🇵", machineTranslated: true },
  ];

const saved = typeof localStorage === "undefined" ? null : localStorage.getItem("encounty-locale");
const validLocales = LOCALES.map((l) => l.code);
const fallbackLng = "de";

/**
 * Picks the start language. The setting lives in the app's own localStorage, so
 * an overlay opened in OBS or an external browser never sees it. Overlay routes
 * therefore follow the browser language instead of dropping to German.
 */
export function initialLocale(
  savedLocale: string | null,
  pathname: string,
  browserLanguage: string,
): Locale {
  const isLocale = (l: string | null): l is Locale => validLocales.includes(l as Locale);
  if (isLocale(savedLocale)) return savedLocale;
  if (!/^\/overlay(\/|$)/.test(pathname)) return fallbackLng;
  const browserLocale = browserLanguage.slice(0, 2).toLowerCase();
  return isLocale(browserLocale) ? browserLocale : "en";
}

i18n.use(initReactI18next).init({
  resources: {
    de: { translation: de },
    en: { translation: en },
    fr: { translation: fr },
    es: { translation: es },
    it: { translation: it },
    pt: { translation: pt },
    ja: { translation: ja },
  },
  lng: initialLocale(
    saved,
    globalThis.location?.pathname ?? "",
    globalThis.navigator?.language ?? "",
  ),
  fallbackLng,
  keySeparator: false,
  nsSeparator: false,
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
