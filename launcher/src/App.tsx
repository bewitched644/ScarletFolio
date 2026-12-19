import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { BookmarkMenu } from "./components/BookmarkMenu";
import { AboutPage } from "./components/AboutPage";
import { LanguageSuggestion } from "./components/LanguageSuggestion";
import { PageArtwork } from "./components/PageArtwork";
import { SetupWizard } from "./components/SetupWizard";
import { TitleBar } from "./components/TitleBar";
import { useLauncherStore } from "./store/launcher";
import { useCopy, useDocumentLanguage } from "./useCopy";

export default function App() {
  const page = useLauncherStore((s) => s.page);
  const status = useLauncherStore((s) => s.status);
  const setupStatus = useLauncherStore((s) => s.setupStatus);
  const setupJustCompleted = useLauncherStore((s) => s.setupJustCompleted);
  const notice = useLauncherStore((s) => s.notice);
  const launchState = useLauncherStore((s) => s.launchState);
  const settings = useLauncherStore((s) => s.settings);
  const languageSuggestion = useLauncherStore((s) => s.languageSuggestion);
  const copy = useCopy();
  useDocumentLanguage(settings.language);
  const refreshStatus = useLauncherStore((s) => s.refreshStatus);
  const refreshSetupStatus = useLauncherStore((s) => s.refreshSetupStatus);
  const refreshSaves = useLauncherStore((s) => s.refreshSaves);
  const initializeLanguageSuggestion = useLauncherStore((s) => s.initializeLanguageSuggestion);
  const startGame = useLauncherStore((s) => s.startGame);
  const [showGrid, setShowGrid] = useState(() => new URLSearchParams(window.location.search).get("grid") === "1");
  const [setupBooted, setSetupBooted] = useState(false);

  useEffect(() => {
    void initializeLanguageSuggestion();
    void Promise.all([refreshStatus(), refreshSetupStatus()]).finally(() => setSetupBooted(true));
    if (useLauncherStore.getState().page === "saves") void refreshSaves();
  }, [initializeLanguageSuggestion, refreshSaves, refreshSetupStatus, refreshStatus]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "g" && event.ctrlKey) {
        event.preventDefault();
        setShowGrid((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const previewSetupDone =
    !("__TAURI_INTERNALS__" in window) && new URLSearchParams(window.location.search).get("setup") === "done";
  const showSetup = setupBooted && Boolean(setupStatus?.needsSetup || setupJustCompleted || previewSetupDone);
  const ready = setupBooted && Boolean(setupStatus?.complete) && (status?.ready ?? true);
  const running = status?.gameRunning || launchState === "running";
  const launching = launchState === "launching";

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => void refreshStatus(), 2000);
    return () => window.clearInterval(timer);
  }, [refreshStatus, running]);

  return (
    <div className={`fresh-shell lang-${settings.language} ${languageSuggestion ? "has-language-suggestion" : ""} ${settings.reduceMotion ? "reduce-motion" : ""}`}>
      <div className="fresh-backdrop" aria-hidden="true">
        <span className="fresh-blob fresh-blob--mint" />
        <span className="fresh-blob fresh-blob--sky" />
        <span className="fresh-blob fresh-blob--peach" />
        <svg viewBox="0 0 960 600" preserveAspectRatio="none">
          <path d="M-20 458 C118 402 203 476 345 443 C504 406 581 508 747 446 C833 415 909 418 982 436" />
        </svg>
      </div>

      <TitleBar build={status?.build ?? "main 0f24754"} ready={ready} running={running} />

      {!setupBooted ? (
        <main className="fresh-main setup-booting">
          <span className="setup-booting__leaf">✦</span>
          <b>{copy.boot.title}</b>
          <small>{copy.boot.subtitle}</small>
        </main>
      ) : showSetup ? (
        <SetupWizard reduceMotion={settings.reduceMotion} />
      ) : page === "about" ? (
        <main className="fresh-main fresh-main--about">
          <AboutPage />
        </main>
      ) : (
        <main className="fresh-main">
          <PageArtwork
            page={page}
            reduceMotion={settings.reduceMotion}
            launching={launching}
            status={status}
            onLaunch={() => void startGame()}
          />
          <BookmarkMenu />
        </main>
      )}

      <footer className="fresh-footer">
        <div className="fresh-footer__group">
          <span className={`fresh-dot ${running ? "is-running" : ""}`} />
          <span>ScarletNX {showSetup ? copy.footer.setup : running ? copy.footer.running : ready ? copy.footer.ready : copy.footer.unconfigured}</span>
        </div>
        <div className="fresh-footer__center">
          <div className="project-credit">{copy.footer.credit}</div>
        </div>
        <div className="fresh-footer__group fresh-footer__group--right">
          <span>{!status?.gpu || status.gpu === "Vulkan · 桌面 GPU" ? copy.footer.desktopGpu : status.gpu}</span>
          <i />
          <span>{settings.runtime === "main" ? copy.footer.customInput : copy.footer.nightlyInput}</span>
        </div>
      </footer>

      <AnimatePresence>
        {languageSuggestion && <LanguageSuggestion key={languageSuggestion} target={languageSuggestion} reduceMotion={settings.reduceMotion} />}
      </AnimatePresence>

      <AnimatePresence>
        {notice && (
          <motion.div
            key={notice}
            className="fresh-toast"
            role="status"
            aria-live="polite"
            initial={settings.reduceMotion ? false : { opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={settings.reduceMotion ? undefined : { opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: settings.reduceMotion ? 0 : 0.22 }}
          >
            <span />
            {notice}
          </motion.div>
        )}
      </AnimatePresence>

      {showGrid && (
        <div className="fresh-grid" aria-hidden="true">
          <span>8pt grid · center guides</span>
        </div>
      )}
    </div>
  );
}
