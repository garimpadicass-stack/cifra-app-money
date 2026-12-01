import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { dict, type Key as BaseKey } from "./i18n-dict";
import { extra, type XKey } from "./i18n-extra";
import { LOCALES, getLang, isLang, setCurrentLang, type Lang } from "./locale";

export type Key = BaseKey | XKey;
export function t(k: Key, vars?: Record<string, string | number>): string {
  const l = getLang();
  let s: string = (dict[l] as Record<string, string>)[k] ?? (extra[l] as Record<string, string>)[k] ?? (dict.pt as Record<string, string>)[k] ?? k;
  if (vars) for (const [n, v] of Object.entries(vars)) s = s.split(`{${n}}`).join(String(v));
  return s;
}

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "pt", setLang: () => {} });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setL] = useState<Lang>("pt");
  const setLang = useCallback((l: Lang) => {
    setCurrentLang(l); setL(l);
    localStorage.setItem("cifra-idioma", l);
    document.documentElement.lang = LOCALES[l];
  }, []);
  useEffect(() => { const s = localStorage.getItem("cifra-idioma"); if (isLang(s)) setLang(s); }, [setLang]);
  return <Ctx.Provider value={{ lang, setLang }}><div key={lang} className="contents">{children}</div></Ctx.Provider>;
}
export const useLang = () => useContext(Ctx);
