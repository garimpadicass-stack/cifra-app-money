export type Lang = "pt" | "en" | "es";
export const LOCALES: Record<Lang, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };
export const FLAGS: Record<Lang, string> = { pt: "🇧🇷", en: "🇺🇸", es: "🇪🇸" };
let current: Lang = "pt";
export const getLang = () => current;
export const getLocale = () => LOCALES[current];
export function setCurrentLang(l: Lang) { current = l; }
export const isLang = (v: unknown): v is Lang => v === "pt" || v === "en" || v === "es";
