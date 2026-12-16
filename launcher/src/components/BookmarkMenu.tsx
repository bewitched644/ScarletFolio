import { AnimatePresence, motion } from "motion/react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  openPath,
  windowControls,
  type AspectMode,
  type DisplayMode,
  type FrameRate,
  type FramePacing,
  type PromptLayout,
  type RenderScale,
  type SaveFileInfo,
  type WindowSize,
} from "../api";
import { useLauncherStore, type MenuId } from "../store/launcher";
import { Icon } from "./Icon";
import { InputBindingsPanel } from "./InputBindingsPanel";

type IconName = ComponentProps<typeof Icon>["name"];

interface MenuEntry {
  id: MenuId;
  no: string;
  zh: string;
  en: string;
  note: string;
  icon: IconName;
}

const MENU: MenuEntry[] = [
  { id: "continue", no: "01", zh: "继续故事", en: "Continue", note: "和 Cheshire 一起出发", icon: "play" },
  { id: "prepare", no: "02", zh: "书页预热", en: "Shader atelier", note: "把 Shader 提前编译成册", icon: "quill" },
  { id: "saves", no: "03", zh: "书签存档", en: "Bookmarks", note: "查看 0 / 1 双缓冲", icon: "bookmark" },
  { id: "settings", no: "04", zh: "绘本设置", en: "Reading mood", note: "画质、节奏与动态效果", icon: "settings" },
  { id: "mods", no: "05", zh: "林间小物", en: "Forest curios", note: "等待新灵感长出来", icon: "leaf" },
  { id: "about", no: "06", zh: "卷末手记", en: "Afterword", note: "书后的项目小记与作者名片", icon: "about" },
  { id: "exit", no: "07", zh: "合上故事", en: "Close book", note: "挥挥手，下次再见", icon: "close" },
];

export function BookmarkMenu() {
  const page = useLauncherStore((s) => s.page);
  const activeMenu = useLauncherStore((s) => s.activeMenu);
  const setActiveMenu = useLauncherStore((s) => s.setActiveMenu);
  const setPage = useLauncherStore((s) => s.setPage);
  const setNotice = useLauncherStore((s) => s.setNotice);
  const launchState = useLauncherStore((s) => s.launchState);
  const settings = useLauncherStore((s) => s.settings);
  const reduceMotion = settings.reduceMotion;
  const menuRef = useRef<HTMLDivElement>(null);

  const activate = (id: MenuId) => {
    setActiveMenu(id);
    switch (id) {
      case "continue":
        void useLauncherStore.getState().startGame();
        break;
      case "prepare":
        setPage("prepare");
        void useLauncherStore.getState().refreshPrepareStatus();
        break;
      case "saves":
        setPage("saves");
        void useLauncherStore.getState().refreshSaves();
        break;
      case "settings":
        setPage("settings");
        break;
      case "mods":
        setPage("mods");
        break;
      case "about":
        setPage("about");
        break;
      case "exit":
        if ("__TAURI_INTERNALS__" in window) void windowControls.close();
        else setNotice("浏览器预览：已请求合上故事");
        break;
    }
  };

  useEffect(() => {
    if (page !== "menu") return;
    const onKey = (event: KeyboardEvent) => {
      if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
      event.preventDefault();
      const index = MENU.findIndex((item) => item.id === activeMenu);
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const next = MENU[(Math.max(index, 0) + delta + MENU.length) % MENU.length];
      setActiveMenu(next.id);
      menuRef.current?.querySelector<HTMLButtonElement>(`[data-menu="${next.id}"]`)?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeMenu, page, setActiveMenu]);

  useEffect(() => {
    if (page === "menu") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPage("menu");
      setActiveMenu("continue");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, setActiveMenu, setPage]);

  return (
    <aside className="nav-panel" aria-label="启动器菜单">
      <AnimatePresence mode="wait" initial={false}>
        {page === "menu" ? (
          <motion.div
            key="menu"
            className="nav-view nav-view--menu"
            initial={reduceMotion ? false : { opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: reduceMotion ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="nav-heading">
              <span>Storybook menu</span>
              <h2>今天读哪一页？</h2>
            </header>

            <div className="fresh-menu" ref={menuRef} role="menu" aria-label="故事书签">
              {MENU.map((item, index) => {
                const active = item.id === activeMenu;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    data-menu={item.id}
                    className={`fresh-menu-item tone-${index + 1} ${active ? "is-active" : ""}`}
                    whileHover={reduceMotion ? undefined : { x: 4 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.985 }}
                    transition={{ type: "spring", stiffness: 420, damping: 28 }}
                    onMouseEnter={() => setActiveMenu(item.id)}
                    onFocus={() => setActiveMenu(item.id)}
                    onClick={() => activate(item.id)}
                  >
                    {active && (
                      <motion.span
                        className="fresh-menu-item__wash"
                        layoutId="menu-wash"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                    <span className="fresh-menu-item__icon">
                      <Icon name={item.icon} size={18} />
                    </span>
                    <span className="fresh-menu-item__copy">
                      <b>{item.zh}</b>
                      <small>{active ? item.note : item.en}</small>
                    </span>
                    <span className="fresh-menu-item__meta">
                      <em>{item.no}</em>
                      <i aria-hidden="true">↗</i>
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <footer className="nav-footer">
              <span>
                <i className={`fresh-dot ${launchState === "running" ? "is-running" : ""}`} />
                ScarletNX {launchState === "running" ? "running" : "ready"}
              </span>
              <span>v0.5.4 · ScarletFolio</span>
            </footer>
          </motion.div>
        ) : (
          <motion.div
            key={page}
            className="nav-view nav-view--page"
            initial={reduceMotion ? false : { opacity: 0, x: 22, rotate: 0.45 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: -12, rotate: -0.35 }}
            transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <SubPageHeader page={page} />
            {page === "prepare" && <PreparePage reduceMotion={reduceMotion} />}
            {page === "saves" && <SavesPage reduceMotion={reduceMotion} />}
            {page === "settings" && <SettingsPage reduceMotion={reduceMotion} />}
            {page === "mods" && <ModsPage reduceMotion={reduceMotion} />}
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}

function SubPageHeader({ page }: { page: string }) {
  const setPage = useLauncherStore((s) => s.setPage);
  const setActiveMenu = useLauncherStore((s) => s.setActiveMenu);
  const copy =
    page === "saves"
      ? ["Bookmarks & saves", "书签存档"]
      : page === "settings"
        ? ["Reading mood", "绘本设置"]
        : page === "prepare"
          ? ["Ink & shaders", "书页预热"]
          : page === "mods"
            ? ["Forest curios", "林间小物"]
            : ["Afterword", "卷末手记"];

  return (
    <header className="subpage-header">
      <button
        type="button"
        className="back-chip"
        onClick={() => {
          setPage("menu");
          setActiveMenu("continue");
        }}
      >
        <Icon name="back" size={15} /> 返回
      </button>
      <div>
        <span>{copy[0]}</span>
        <h2>{copy[1]}</h2>
      </div>
    </header>
  );
}

const PREPARE_STEPS = [
  { id: "reading", zh: "翻阅记录", en: "Read" },
  { id: "translating", zh: "翻译着色器", en: "Translate" },
  { id: "compiling", zh: "编译管线", en: "Compile" },
  { id: "recording", zh: "装订缓存", en: "Bind" },
] as const;

const PREPARE_PHASE_LABEL: Record<string, string> = {
  idle: "书页还没开始装订",
  starting: "正在点亮墨水瓶…",
  reading: "正在翻阅本机记录",
  translating: "正在把着色器译成画稿",
  compiling: "正在编译图形管线",
  recording: "正在把结果装订成册",
  ready: "这一册已经准备好了",
  interrupted: "上一次准备没有做完",
};

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function PreparePage({ reduceMotion }: { reduceMotion: boolean }) {
  const status = useLauncherStore((s) => s.prepareStatus);
  const busy = useLauncherStore((s) => s.prepareBusy);
  const gameRunning = useLauncherStore((s) => Boolean(s.status?.gameRunning) || s.launchState === "running");
  const refresh = useLauncherStore((s) => s.refreshPrepareStatus);
  const startPrepare = useLauncherStore((s) => s.startPrepare);
  const cancelPrepare = useLauncherStore((s) => s.cancelPrepare);
  const setNotice = useLauncherStore((s) => s.setNotice);
  const wasRunning = useRef(false);
  const [openingCache, setOpeningCache] = useState(false);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), status?.running || busy ? 250 : 1400);
    return () => window.clearInterval(timer);
  }, [busy, refresh, status?.running]);

  useEffect(() => {
    if (wasRunning.current && !status?.running && status?.done) setNotice(null);
    wasRunning.current = Boolean(status?.running);
  }, [setNotice, status?.done, status?.running]);

  const phase = status?.phase ?? "idle";
  const percent = Math.max(0, Math.min(100, status?.percent ?? 0));
  const running = Boolean(status?.running || busy);
  const ready = Boolean(status?.done);
  const activeStep =
    phase === "starting" || phase === "reading"
      ? 0
      : phase === "translating"
        ? 1
        : phase === "compiling"
          ? 2
          : phase === "recording"
            ? 3
            : ready
              ? 4
              : -1;
  const ringStyle = { "--ink-progress": `${percent * 3.6}deg` } as CSSProperties;

  const openCache = async () => {
    if (!status?.cacheDir) return;
    setOpeningCache(true);
    try {
      await openPath(status.cacheDir);
    } finally {
      setOpeningCache(false);
    }
  };

  return (
    <div className="prepare-layout">
      <p className="soft-note prepare-note">
        <Icon name="quill" size={15} />
        <span>准备的是本机已经记录过的 Shader 与 Pipeline。第一次遇到全新场景时，仍会增量补充。</span>
      </p>

      <motion.section
        className={`prepare-card ${running ? "is-running" : ""} ${ready ? "is-ready" : ""}`}
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.24 }}
      >
        <div className="prepare-ring" style={ringStyle} aria-label={`准备进度 ${percent}%`}>
          <div className="prepare-ring__inner">
            <b>{percent}%</b>
            <span>{ready ? "READY" : running ? "INKING" : "WAITING"}</span>
          </div>
          <i className="prepare-ring__leaf prepare-ring__leaf--one" />
          <i className="prepare-ring__leaf prepare-ring__leaf--two" />
        </div>

        <div className="prepare-card__copy">
          <span>Shader atelier · main</span>
          <h3>{PREPARE_PHASE_LABEL[phase] ?? "正在整理书页"}</h3>
          <p>
            {ready
              ? `已装订 ${status?.pipelinesMade ?? 0} 条管线，用时 ${status?.elapsedMs ?? 0} ms。`
              : running
                ? `已编译 ${status?.pipelinesMade ?? 0} / ${status?.pipelinesTotal ?? 0} 条管线`
                : "点击“开始准备”，让 ScarletNX 只完成缓存准备，不启动游戏。"}
          </p>
          <div className="prepare-meter" aria-hidden="true">
            <motion.span
              initial={false}
              animate={{ width: `${percent}%` }}
              transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 170, damping: 26 }}
            />
          </div>
        </div>
      </motion.section>

      <div className="prepare-steps" aria-label="准备阶段">
        {PREPARE_STEPS.map((step, index) => {
          const done = ready || index < activeStep;
          const active = !ready && index === activeStep && (running || phase === "interrupted");
          return (
            <div key={step.id} className={`prepare-step ${done ? "is-done" : ""} ${active ? "is-active" : ""}`}>
              <span className="prepare-step__seed">{done ? "✓" : index + 1}</span>
              <b>{step.zh}</b>
              <small>{step.en}</small>
            </div>
          );
        })}
      </div>

      <div className="prepare-stats">
        <div>
          <span>已缓存着色器</span>
          <b>{status?.shaders ?? 0}</b>
          <small>从本机历史记录恢复</small>
        </div>
        <div>
          <span>图形管线</span>
          <b>
            {status?.pipelinesMade ?? 0}
            <em> / {status?.pipelinesTotal ?? 0}</em>
          </b>
          <small>本次完成 / 待准备总数</small>
        </div>
        <div>
          <span>缓存书匣</span>
          <b>{formatMegabytes(status?.cacheBytes ?? 0)}</b>
          <small>不清理已有场景记录</small>
        </div>
      </div>

      {phase === "interrupted" && (
        <p className="prepare-warning">上次准备被中断，已完成的结果仍在缓存中；可以继续重新准备。</p>
      )}

      <div className="prepare-actions">
        <button
          type="button"
          className="prepare-primary"
          disabled={running || gameRunning}
          onClick={() => void startPrepare()}
        >
          <Icon name={running ? "refresh" : "quill"} size={15} />
          {running ? "正在准备…" : ready ? "重新准备" : "开始准备"}
        </button>
        <button type="button" className="prepare-secondary" disabled={!status?.cacheDir || openingCache} onClick={() => void openCache()}>
          <Icon name="folder" size={15} />
          打开缓存
        </button>
        {running && (
          <button type="button" className="prepare-cancel" onClick={() => void cancelPrepare()}>
            停止
          </button>
        )}
      </div>
    </div>
  );
}

function SavesPage({ reduceMotion }: { reduceMotion: boolean }) {
  const saves = useLauncherStore((s) => s.saves);
  const saveBusy = useLauncherStore((s) => s.saveBusy);
  const makeBackup = useLauncherStore((s) => s.makeBackup);
  const refreshSaves = useLauncherStore((s) => s.refreshSaves);
  const [selectedSlot, setSelectedSlot] = useState("1");
  const groups = useMemo(() => {
    const map = new Map<string, SaveFileInfo[]>();
    for (const file of saves?.files ?? []) {
      const list = map.get(file.slot) ?? [];
      list.push(file);
      map.set(file.slot, list);
    }
    return [...map.entries()].sort(([a], [b]) => Number(a) - Number(b));
  }, [saves]);

  return (
    <div className="saves-layout">
      <div className="subpage-scroll saves-scroll">
        <p className="soft-note">
          <Icon name="bookmark" size={15} />
          <span>ScarletNX 用 0 保存上次提交，用 1 保存当前进度。</span>
        </p>
        <div className="save-stack">
          {groups.length === 0 ? (
            <div className="empty-card">
              <Icon name="leaf" size={24} />
              <b>还没找到书签</b>
              <span>点击“刷新”再检查一次 ScarletNX 存档目录。</span>
            </div>
          ) : (
            groups.map(([slot, files], index) => {
              const selected = selectedSlot === slot;
              return (
                <motion.button
                  type="button"
                  className={`save-card tone-${index + 3} ${selected ? "is-selected" : ""}`}
                  key={slot}
                  aria-pressed={selected}
                  onClick={() => setSelectedSlot(slot)}
                  whileHover={reduceMotion ? undefined : { x: -3, rotate: index === 0 ? -0.35 : 0.35 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                >
                  <span className="save-card__head">
                    <i>{slot}</i>
                    <b>{slot === "0" ? "上一次提交" : "当前工作副本"}</b>
                    <small>{files.length} 个文件</small>
                  </span>
                  {files.map((file, fileIndex) => (
                    <span className="save-file" key={`${slot}-${file.file}`}>
                      <i style={{ background: ["#73ad8c", "#e9bd6d", "#e3918e"][fileIndex % 3] }} />
                      <span>{file.file}</span>
                      <small>{(file.bytes / 1024).toFixed(1)} KB</small>
                    </span>
                  ))}
                </motion.button>
              );
            })
          )}
        </div>
      </div>
      <div className="save-actions">
        <button type="button" className="pill-btn pill-btn--primary" disabled={saveBusy} onClick={() => void makeBackup()}>
          <Icon name="shield" size={15} /> {saveBusy ? "备份中…" : "备份"}
        </button>
        <button type="button" className="pill-btn" onClick={() => void refreshSaves()}>
          <Icon name="refresh" size={15} /> 刷新
        </button>
        <button type="button" className="pill-btn" onClick={() => saves && void openPath(saves.path)}>
          <Icon name="folder" size={15} /> 打开
        </button>
      </div>
    </div>
  );
}

type WindowShape = "16:9" | "21:9" | "32:9";

const WINDOW_SIZES_BY_SHAPE: Record<WindowShape, { value: WindowSize; label: string }[]> = {
  "16:9": [
    { value: "1280x720", label: "1280 × 720" },
    { value: "1600x900", label: "1600 × 900" },
    { value: "1920x1080", label: "1920 × 1080" },
    { value: "2560x1440", label: "2560 × 1440" },
    { value: "3840x2160", label: "3840 × 2160" },
  ],
  "21:9": [
    { value: "2560x1080", label: "2560 × 1080" },
    { value: "3440x1440", label: "3440 × 1440" },
  ],
  "32:9": [{ value: "3840x1080", label: "3840 × 1080" }],
};

const PREFERRED_SIZE_BY_SHAPE: Record<WindowShape, WindowSize> = {
  "16:9": "2560x1440",
  "21:9": "2560x1080",
  "32:9": "3840x1080",
};

function windowShape(size: WindowSize): WindowShape {
  for (const [shape, sizes] of Object.entries(WINDOW_SIZES_BY_SHAPE) as [WindowShape, { value: WindowSize }[]][]) {
    if (sizes.some((item) => item.value === size)) return shape;
  }
  return "16:9";
}

const RENDER_SCALES: { value: RenderScale; label: string }[] = [
  { value: 0.4, label: "360p · 0.4×" },
  { value: 0.5, label: "450p · 0.5×" },
  { value: 0.6, label: "540p · 0.6×" },
  { value: 0.75, label: "675p · 0.75×" },
  { value: 0.8, label: "720p · 0.8×" },
  { value: 1, label: "900p · 1.0×" },
  { value: 1.2, label: "1080p · 1.2×" },
  { value: 1.6, label: "1440p · 1.6×" },
  { value: 2, label: "1800p · 2.0×" },
  { value: 2.4, label: "2160p · 2.4×" },
  { value: 3, label: "2700p · 3.0×" },
];

const FRAME_PACINGS: { value: FramePacing; label: string }[] = [
  { value: 0, label: "定时" },
  { value: 1, label: "显示" },
  { value: 2, label: "等待" },
];

function SettingsPage({ reduceMotion }: { reduceMotion: boolean }) {
  const settings = useLauncherStore((s) => s.settings);
  const update = useLauncherStore((s) => s.updateSettings);
  const currentShape = windowShape(settings.windowSize);
  const [tab, setTab] = useState<"display" | "performance" | "prompts" | "controls">(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    return requested === "performance" || requested === "prompts" || requested === "controls" ? requested : "display";
  });

  return (
    <div className="settings-layout">
      <div className="settings-tabs" role="tablist" aria-label="设置分类">
        {(["display", "performance", "prompts", "controls"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={tab === item ? "is-active" : ""}
            onClick={() => setTab(item)}
          >
            {item === "display" ? "画面" : item === "performance" ? "性能" : item === "prompts" ? "提示" : "按键"}
            {tab === item && (
              <motion.span
                className="settings-tabs__ink"
                layoutId="settings-tab-ink"
                transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 34 }}
              />
            )}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          className="subpage-scroll settings-scroll"
          role="tabpanel"
          initial={reduceMotion ? false : { opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, x: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.2 }}
        >
          {tab === "display" ? (
            <>
              <SettingRow icon="settings" label="显示模式" hint="窗口方便切换应用；全屏更沉浸">
                <Segmented
                  group="display-mode"
                  reduceMotion={reduceMotion}
                  value={settings.displayMode}
                  onChange={(displayMode: DisplayMode) => update({ displayMode })}
                  options={[
                    { value: "windowed", label: "窗口" },
                    { value: "fullscreen", label: "全屏" },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="settings" label="窗口画幅" hint="实验性，目前不完善">
                <Segmented
                  group="window-shape"
                  reduceMotion={reduceMotion}
                  value={currentShape}
                  onChange={(shape: WindowShape) =>
                    update({
                      windowSize: PREFERRED_SIZE_BY_SHAPE[shape],
                      aspectMode: shape === "16:9" ? settings.aspectMode : "window",
                    })
                  }
                  options={[
                    { value: "16:9", label: "16:9" },
                    { value: "21:9", label: "21:9" },
                    { value: "32:9", label: "32:9" },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="folder" label="窗口分辨率" hint="仅列出当前画幅可选尺寸；main 构建生效">
                <CycleValue
                  values={WINDOW_SIZES_BY_SHAPE[currentShape]}
                  value={settings.windowSize}
                  onChange={(windowSize: WindowSize) => update({ windowSize })}
                  label="窗口分辨率"
                />
              </SettingRow>
              <SettingRow icon="quill" label="画面比例" hint="跟随窗口：原生 Hor+ 扩展视野；保持 16:9 会留黑边">
                <Segmented
                  group="aspect-mode"
                  reduceMotion={reduceMotion}
                  value={settings.aspectMode}
                  onChange={(aspectMode: AspectMode) => update({ aspectMode })}
                  options={[
                    { value: "window", label: "跟随窗口" },
                    { value: "16:9", label: "保持 16:9" },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="play" label="垂直同步" hint="开启可避免撕裂；竞技测试时可关闭">
                <Toggle checked={settings.vsync} onChange={(vsync) => update({ vsync })} label="垂直同步" />
              </SettingRow>
              <SettingRow icon="quill" label="渲染倍数" hint="360p 到 2700p，900p 为原始高度；提高会更清晰也更吃配置">
                <CycleValue
                  values={RENDER_SCALES}
                  value={settings.resolution}
                  onChange={(resolution: RenderScale) => update({ resolution })}
                  label="渲染倍数"
                />
              </SettingRow>
              <SettingRow icon="bookmark" label="减少动态" hint="关闭启动器视差、轻摆和页面转场">
                <Toggle checked={settings.reduceMotion} onChange={(reduceMotion) => update({ reduceMotion })} label="减少动态" />
              </SettingRow>
            </>
          ) : tab === "performance" ? (
            <>
              <SettingRow icon="leaf" label="ScarletNX 版本" hint="main 为当前自维护构建">
                <Segmented
                  group="runtime"
                  reduceMotion={reduceMotion}
                  value={settings.runtime}
                  onChange={(runtime) => update({ runtime })}
                  options={[
                    { value: "main", label: "main" },
                    { value: "nightly", label: "nightly" },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="settings" label="游戏帧率" hint="30 为原生节奏；60 使用 origins_tuning 实验模块">
                <Segmented
                  group="frame-rate"
                  reduceMotion={reduceMotion}
                  value={settings.frameRate}
                  onChange={(frameRate: FrameRate) => update({ frameRate })}
                  options={[
                    { value: "30", label: "30 帧" },
                    { value: "60", label: "60 帧" },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="play" label="异步 Pipeline" hint="未就绪 Shader 先跳过，避免新场景整帧等待">
                <Toggle
                  checked={settings.asyncPipelines}
                  onChange={(asyncPipelines) => update({ asyncPipelines })}
                  label="异步 Pipeline"
                />
              </SettingRow>
              <SettingRow icon="quill" label="ASTC 贴图" hint="近似会后台转码；精确用更多显存换稳定">
                <Segmented
                  group="astc"
                  reduceMotion={reduceMotion}
                  value={settings.astcTextures}
                  onChange={(astcTextures) => update({ astcTextures })}
                  options={[
                    { value: 0, label: "近似" },
                    { value: 1, label: "精确" },
                    { value: 2, label: "载入" },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="settings" label="帧节奏" hint="通常选“显示”；“等待”更严格但可能降低吞吐">
                <Segmented
                  group="frame-pacing"
                  reduceMotion={reduceMotion}
                  value={settings.framePacing}
                  onChange={(framePacing: FramePacing) => update({ framePacing })}
                  options={FRAME_PACINGS}
                />
              </SettingRow>
              <SettingRow icon="folder" label="性能叠加层" hint="在游戏画面角落显示 FPS、帧时间与显存">
                <Toggle
                  checked={settings.statsOverlay}
                  onChange={(statsOverlay) => update({ statsOverlay })}
                  label="性能叠加层"
                />
              </SettingRow>
            </>
          ) : tab === "prompts" ? (
            <>
              <SettingRow icon="quill" label="按键提示" hint="Xbox 使用 A/B/X/Y 与 LT/RT；键鼠按 Storybook 默认键位生成键帽">
                <Segmented
                  group="prompt-layout"
                  reduceMotion={reduceMotion}
                  value={settings.promptLayout}
                  onChange={(promptLayout: PromptLayout) => update({ promptLayout })}
                  options={[
                    { value: "xbox", label: "Xbox" },
                    { value: "keyboard", label: "键鼠" },
                    { value: "switch", label: "原版" },
                  ]}
                />
              </SettingRow>
              <div className="prompt-preview">
                <span className="prompt-preview__caps">
                  <i>W</i><i>A</i><i>S</i><i>D</i>
                </span>
                <div>
                  <b>{settings.promptLayout === "xbox" ? "Xbox 提示布局" : settings.promptLayout === "keyboard" ? "键鼠键帽布局" : "Switch 原版提示"}</b>
                  <small>
                    {settings.promptLayout === "xbox"
                      ? "A 在下方确认；LB / RB 与 LT / RT 替换原肩键和扳机图示。"
                      : settings.promptLayout === "keyboard"
                        ? "显示 WASD、IJKL、Space、LMB / RMB 等实际键位。"
                        : "保留游戏原始的 Switch 按钮图示。"}
                  </small>
                </div>
                <span className="prompt-preview__pad">
                  <i>{settings.promptLayout === "xbox" ? "A" : settings.promptLayout === "keyboard" ? "SPC" : "A"}</i>
                </span>
              </div>
              <p className="soft-note soft-note--small">
                <Icon name="shield" size={14} />
                <span>提示布局只改变按钮图案；要调整键鼠或手柄的实际输入，请到“按键”标签重新绑定。</span>
              </p>
            </>
          ) : (
            <InputBindingsPanel
              profile={settings.inputProfile}
              onChange={(inputProfile) => update({ inputProfile })}
            />
          )}
        </motion.div>
      </AnimatePresence>
      <p className="settings-footnote">
        {tab === "controls" ? "键位保存后下次启动生效 · 支持键盘、鼠标键与标准手柄" : "宽屏采用原生 Hor+；60 帧为实验适配 · FSR 暂未接入"}
      </p>
    </div>
  );
}

const MOD_CATEGORIES = [
  { id: "theme", icon: "quill" as IconName, title: "主题书衣", text: "换一套配色、字体和页面装饰，让每次打开都有新鲜感。" },
  { id: "texture", icon: "settings" as IconName, title: "贴图小物", text: "管理可选的纹理覆盖与画质调整，支持一键停用。" },
  { id: "audio", icon: "play" as IconName, title: "声音风景", text: "为不同页面挑一段轻音乐或翻页音效，可独立开关。" },
];

function ModsPage({ reduceMotion }: { reduceMotion: boolean }) {
  const [category, setCategory] = useState("theme");
  const current = MOD_CATEGORIES.find((item) => item.id === category) ?? MOD_CATEGORIES[0];
  return (
    <div className="mods-layout">
      <div className="mod-tabs" role="tablist" aria-label="小物分类">
        {MOD_CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={category === item.id}
            className={category === item.id ? "is-active" : ""}
            onClick={() => setCategory(item.id)}
          >
            {item.title.slice(0, 2)}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={category}
          className="mod-feature"
          role="tabpanel"
          initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -7 }}
          transition={{ duration: reduceMotion ? 0 : 0.22 }}
        >
          <span className="mod-feature__icon"><Icon name={current.icon} size={24} /></span>
          <b>{current.title}</b>
          <p>{current.text}</p>
          <span className="mod-feature__tag">正在发芽 · 下一阶段接入</span>
        </motion.div>
      </AnimatePresence>
      <p className="soft-note soft-note--small">
        <Icon name="folder" size={14} />
        <span>计划使用独立目录管理，启用失败可随时回滚。</span>
      </p>
    </div>
  );
}

function SettingRow({
  icon,
  label,
  hint,
  children,
}: {
  icon: IconName;
  label: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <div className="setting-row">
      <span className="setting-row__icon"><Icon name={icon} size={16} /></span>
      <span className="setting-row__copy">
        <b>{label}</b>
        <small>{hint}</small>
      </span>
      <span className="setting-row__control">{children}</span>
    </div>
  );
}

function CycleValue<T extends string | number>({
  values,
  value,
  onChange,
  label,
}: {
  values: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  label: string;
}) {
  const index = Math.max(0, values.findIndex((item) => item.value === value));
  const move = (delta: number) => {
    const next = (index + delta + values.length) % values.length;
    onChange(values[next].value);
  };
  return (
    <div className="cycle-control" role="group" aria-label={label}>
      <button type="button" aria-label={`${label}上一项`} onClick={() => move(-1)}>
        ‹
      </button>
      <span>{values[index]?.label ?? String(value)}</span>
      <button type="button" aria-label={`${label}下一项`} onClick={() => move(1)}>
        ›
      </button>
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      className={`fresh-toggle ${checked ? "is-on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <motion.span layout transition={{ type: "spring", stiffness: 520, damping: 34 }} />
    </button>
  );
}

function Segmented<T extends string | number>({
  group,
  value,
  onChange,
  options,
  reduceMotion,
}: {
  group: string;
  value: T;
  onChange: (next: T) => void;
  options: { value: T; label: string }[];
  reduceMotion: boolean;
}) {
  return (
    <div className="fresh-segmented" role="group">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            className={active ? "is-active" : ""}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
          >
            {active && (
              <motion.span
                className="fresh-segmented__thumb"
                layoutId={`segmented-${group}`}
                transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 34 }}
              />
            )}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
