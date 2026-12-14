// Translations are keyed by the English text. Missing keys fall back to English.
import ms from "./locales/ms.json";
import zh from "./locales/zh.json";
import hi from "./locales/hi.json";
import ta from "./locales/ta.json";
export { LANGS, LANG_COOKIE } from "./i18n-langs";

export const DICTS = { en: {}, ms, zh, hi, ta };
export const makeT = (lang) => {
  const d = DICTS[lang] || {};
  return (s) => d[s] ?? s;
};
