import { windowControls } from "../api";

interface TitleBarProps {
  build: string;
  ready: boolean;
  running: boolean;
}

export function TitleBar({ build, ready, running }: TitleBarProps) {
  return (
    <header className="fresh-titlebar" data-tauri-drag-region>
      <div className="fresh-brand" data-tauri-drag-region>
        <span className="fresh-brand__mark" aria-hidden="true" data-tauri-drag-region>
          <img src="/app-icon.png" alt="" draggable={false} data-tauri-drag-region />
        </span>
        <span className="fresh-brand__name" data-tauri-drag-region>ScarletFolio</span>
        <span className="fresh-brand__sub" data-tauri-drag-region>Cereza's storybook</span>
      </div>
      <div className="fresh-titlebar__right">
        <span className={`fresh-status ${running ? "is-running" : ready ? "is-ready" : "is-off"}`} data-tauri-drag-region>
          <i />
          {running ? "故事进行中" : ready ? "准备就绪" : "等待配置"}
          <small>{build.replace("main ", "main · ")}</small>
        </span>
        <button type="button" className="fresh-win-btn" aria-label="最小化" onClick={() => void windowControls.minimize()}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.5 9h9" /></svg>
        </button>
        <button type="button" className="fresh-win-btn fresh-win-btn--close" aria-label="关闭" onClick={() => void windowControls.close()}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="m5.5 5.5 7 7M12.5 5.5l-7 7" /></svg>
        </button>
      </div>
    </header>
  );
}
