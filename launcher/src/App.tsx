import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { BookmarkMenu } from "./components/BookmarkMenu";
import { AboutPage } from "./components/AboutPage";
import { PageArtwork } from "./components/PageArtwork";
import { SetupWizard } from "./components/SetupWizard";
import { TitleBar } from "./components/TitleBar";
import { useLauncherStore } from "./store/launcher";

export default function App() {
  const page = useLauncherStore((s) => s.page);
  const status = useLauncherStore((s) => s.status);
  const setupStatus = useLauncherStore((s) => s.setupStatus);
  const setupJustCompleted = useLauncherStore((s) => s.setupJustCompleted);
  const notice = useLauncherStore((s) => s.notice);
  const launchState = useLauncherStore((s) => s.launchState);
  const settings = useLauncherStore((s) => s.settings);
  const refreshStatus = useLauncherStore((s) => s.refreshStatus);
  const refreshSetupStatus = useLauncherStore((s) => s.refreshSetupStatus);
  const refreshSaves = useLauncherStore((s) => s.refreshSaves);
  const startGame = useLauncherStore((s) => s.startGame);
  const [showGrid, setShowGrid] = useState(() => new URLSearchParams(window.location.search).get("grid") === "1");
  const [setupBooted, setSetupBooted] = useState(false);

  useEffect(() => {
    void Promise.all([refreshStatus(), refreshSetupStatus()]).finally(() => setSetupBooted(true));
    if (useLauncherStore.getState().page === "saves") void refreshSaves();
  }, [refreshSaves, refreshSetupStatus, refreshStatus]);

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
    <div className={`fresh-shell ${settings.reduceMotion ? "reduce-motion" : ""}`}>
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
          <b>正在翻开第一页…</b>
          <small>检查本机是否已经完成首次装订</small>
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
          <span>ScarletNX {showSetup ? "等待首次装订" : running ? "故事进行中" : ready ? "准备就绪" : "等待配置"}</span>
        </div>
        <div className="fresh-footer__center">
          <div className="project-credit">本项目基于 ScarletNX 打造 · 作者：旧时尘与土</div>
        </div>
        <div className="fresh-footer__group fresh-footer__group--right">
          <span>{status?.gpu ?? "Vulkan · 桌面 GPU"}</span>
          <i />
          <span>{settings.runtime === "main" ? "自定义按键 已接入" : "nightly 默认键位"}</span>
        </div>
      </footer>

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
