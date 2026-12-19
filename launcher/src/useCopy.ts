import { useEffect } from "react";
import { getCopy, type Copy, type Language } from "./i18n";
import { useLauncherStore } from "./store/launcher";

export function useLanguage(): Language {
  return useLauncherStore((state) => state.settings.language);
}

export function useCopy(): Copy {
  const language = useLanguage();
  return getCopy(language);
}

/** Keeps the WebView's language metadata in sync for assistive technology. */
export function useDocumentLanguage(language: Language): void {
  useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
  }, [language]);
}
