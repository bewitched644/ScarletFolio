import { windowControls } from "../api";
import { useLauncherStore } from "../store/launcher";
import { useCopy, useLanguage } from "../useCopy";

interface TitleBarProps {
  build: string;
  ready: boolean;
  running: boolean;
}

export function TitleBar({ build, ready, running }: TitleBarProps) {
  const copy = useCopy();
  const language = useLanguage();
  const updateSettings = useLauncherStore((state) => state.updateSettings);

  return (
    <header className="fresh-titlebar" data-tauri-drag-region>
      <div className="fresh-brand" data-tauri-drag-region>
        <span className="fresh-brand__mark" aria-hidden="true" data-tauri-drag-region>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M4.5 8.2c4.1-1.5 7.9-1.1 11.5 1.2v15c-3.6-2.3-7.4-2.7-11.5-1.2Z" fill="#fff8df" stroke="#2f6652" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M27.5 8.2c-4.1-1.5-7.9-1.1-11.5 1.2v15c3.6-2.3 7.4-2.7 11.5-1.2Z" fill="#fffdf3" stroke="#2f6652" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M16 9.4v15" stroke="#2f6652" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M20.5 10v8.5l2.6-1.8 2.6 1.8V9.2" fill="#e2b75b" stroke="#987035" strokeWidth="1.1" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="fresh-brand__name" data-tauri-drag-region>ScarletFolio</span>
        <span className="fresh-brand__sub" data-tauri-drag-region>Cereza's storybook</span>
      </div>
      <div className="fresh-titlebar__right">
        <div className="fresh-language" role="group" aria-label={copy.titlebar.languageLabel}>
          <button
            type="button"
            className={language === "zh" ? "is-active" : ""}
            aria-pressed={language === "zh"}
            aria-label={copy.titlebar.switchToChinese}
            title={copy.titlebar.switchToChinese}
            onClick={() => updateSettings({ language: "zh" })}
          >
            {copy.titlebar.chinese}
          </button>
          <button
            type="button"
            className={language === "en" ? "is-active" : ""}
            aria-pressed={language === "en"}
            aria-label={copy.titlebar.switchToEnglish}
            title={copy.titlebar.switchToEnglish}
            onClick={() => updateSettings({ language: "en" })}
          >
            {copy.titlebar.english}
          </button>
        </div>
        <span className={`fresh-status ${running ? "is-running" : ready ? "is-ready" : "is-off"}`} data-tauri-drag-region>
          <i />
          {running ? copy.titlebar.running : ready ? copy.titlebar.ready : copy.titlebar.unconfigured}
          <small>{build.replace("main ", "main · ")}</small>
        </span>
        <button type="button" className="fresh-win-btn" aria-label={copy.titlebar.minimize} title={copy.titlebar.minimize} onClick={() => void windowControls.minimize()}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.5 9h9" /></svg>
        </button>
        <button type="button" className="fresh-win-btn fresh-win-btn--close" aria-label={copy.titlebar.close} title={copy.titlebar.close} onClick={() => void windowControls.close()}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="m5.5 5.5 7 7M12.5 5.5l-7 7" /></svg>
        </button>
      </div>
    </header>
  );
}
