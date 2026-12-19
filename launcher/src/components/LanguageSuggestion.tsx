import { motion } from "motion/react";
import { useEffect } from "react";
import type { Language } from "../i18n";
import { useLauncherStore } from "../store/launcher";
import { useCopy } from "../useCopy";
import { Icon } from "./Icon";

interface LanguageSuggestionProps {
  target: Language;
  reduceMotion: boolean;
}

export function LanguageSuggestion({ target, reduceMotion }: LanguageSuggestionProps) {
  const copy = useCopy();
  const text = copy.languageSuggestion;
  const accept = useLauncherStore((state) => state.acceptLanguageSuggestion);
  const dismiss = useLauncherStore((state) => state.dismissLanguageSuggestion);
  const languageName = target === "en" ? "English" : "中文";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      dismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dismiss]);

  return (
    <motion.div
      className="language-suggestion"
      role="dialog"
      aria-modal="false"
      aria-labelledby="language-suggestion-title"
      aria-label={text.aria}
      data-language-suggestion={target}
      initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.985 }}
      transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="language-suggestion__icon" aria-hidden="true">
        <Icon name="about" size={18} />
      </span>
      <div className="language-suggestion__copy">
        <b id="language-suggestion-title">{text.title(languageName)}</b>
        <p>{text.body(languageName)}</p>
      </div>
      <div className="language-suggestion__actions">
        <button type="button" className="language-suggestion__accept" onClick={accept}>
          {text.accept(languageName)}
        </button>
        <button type="button" className="language-suggestion__dismiss" onClick={dismiss}>
          {text.dismiss}
        </button>
      </div>
    </motion.div>
  );
}
