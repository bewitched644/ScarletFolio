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
import { normalizeLanguage } from "../i18n";
import { useLauncherStore, type MenuId } from "../store/launcher";
import { useCopy, useLanguage } from "../useCopy";
import { Icon } from "./Icon";
import { InputBindingsPanel } from "./InputBindingsPanel";

type IconName = ComponentProps<typeof Icon>["name"];

interface MenuEntry {
  id: MenuId;
  no: string;
  icon: IconName;
}

const MENU: MenuEntry[] = [
  { id: "continue", no: "01", icon: "play" },
  { id: "prepare", no: "02", icon: "quill" },
  { id: "saves", no: "03", icon: "bookmark" },
  { id: "settings", no: "04", icon: "settings" },
  { id: "mods", no: "05", icon: "leaf" },
  { id: "about", no: "06", icon: "about" },
  { id: "exit", no: "07", icon: "close" },
];

export function BookmarkMenu() {
  const copy = useCopy();
  const language = useLanguage();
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
        else setNotice(copy.store.previewExit);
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
    <aside className="nav-panel" aria-label={copy.menu.panelAria}>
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
              <h2>{copy.menu.heading}</h2>
            </header>

            <div className="fresh-menu" ref={menuRef} role="menu" aria-label={copy.menu.listAria}>
              {MENU.map((item, index) => {
                const active = item.id === activeMenu;
                const itemCopy = copy.menu.items[item.id];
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
                      <b>{itemCopy.label}</b>
                      <small>{active ? itemCopy.note : itemCopy.aside}</small>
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
              <span>v0.6.1 · ScarletFolio</span>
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
  const copy = useCopy();
  const localized = page === "saves" || page === "settings" || page === "prepare" || page === "mods"
    ? copy.subpages[page]
    : copy.subpages.about;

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
        <Icon name="back" size={15} /> {copy.common.back}
      </button>
      <div>
        <span>{localized.eyebrow}</span>
        <h2>{localized.title}</h2>
      </div>
    </header>
  );
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function PreparePage({ reduceMotion }: { reduceMotion: boolean }) {
  const text = useCopy().prepare;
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
        <span>{text.note}</span>
      </p>

      <motion.section
        className={`prepare-card ${running ? "is-running" : ""} ${ready ? "is-ready" : ""}`}
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.24 }}
      >
        <div className="prepare-ring" style={ringStyle} aria-label={text.progressAria(percent)}>
          <div className="prepare-ring__inner">
            <b>{percent}%</b>
            <span>{ready ? text.ringReady : running ? text.ringRunning : text.ringIdle}</span>
          </div>
          <i className="prepare-ring__leaf prepare-ring__leaf--one" />
          <i className="prepare-ring__leaf prepare-ring__leaf--two" />
        </div>

        <div className="prepare-card__copy">
          <span>Shader atelier · main</span>
          <h3>{text.phases[phase as keyof typeof text.phases] ?? text.phases.fallback}</h3>
          <p>
            {ready
              ? text.readySummary(status?.pipelinesMade ?? 0, status?.elapsedMs ?? 0)
              : running
                ? text.runningSummary(status?.pipelinesMade ?? 0, status?.pipelinesTotal ?? 0)
                : text.idleSummary}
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

      <div className="prepare-steps" aria-label={text.stagesAria}>
        {text.steps.map((step, index) => {
          const done = ready || index < activeStep;
          const active = !ready && index === activeStep && (running || phase === "interrupted");
          return (
            <div key={step.label} className={`prepare-step ${done ? "is-done" : ""} ${active ? "is-active" : ""}`}>
              <span className="prepare-step__seed">{done ? "✓" : index + 1}</span>
              <b>{step.label}</b>
              <small>{step.sub}</small>
            </div>
          );
        })}
      </div>

      <div className="prepare-stats">
        <div>
          <span>{text.stats.shaders}</span>
          <b>{status?.shaders ?? 0}</b>
          <small>{text.stats.shadersSub}</small>
        </div>
        <div>
          <span>{text.stats.pipelines}</span>
          <b>
            {status?.pipelinesMade ?? 0}
            <em> / {status?.pipelinesTotal ?? 0}</em>
          </b>
          <small>{text.stats.pipelinesSub}</small>
        </div>
        <div>
          <span>{text.stats.cache}</span>
          <b>{formatMegabytes(status?.cacheBytes ?? 0)}</b>
          <small>{text.stats.cacheSub}</small>
        </div>
      </div>

      {phase === "interrupted" && (
        <p className="prepare-warning">{text.interrupted}</p>
      )}

      <div className="prepare-actions">
        <button
          type="button"
          className="prepare-primary"
          disabled={running || gameRunning}
          onClick={() => void startPrepare()}
        >
          <Icon name={running ? "refresh" : "quill"} size={15} />
          {running ? text.preparing : ready ? text.reprepare : text.start}
        </button>
        <button type="button" className="prepare-secondary" disabled={!status?.cacheDir || openingCache} onClick={() => void openCache()}>
          <Icon name="folder" size={15} />
          {text.openCache}
        </button>
        {running && (
          <button type="button" className="prepare-cancel" onClick={() => void cancelPrepare()}>
            {text.stop}
          </button>
        )}
      </div>
    </div>
  );
}

function SavesPage({ reduceMotion }: { reduceMotion: boolean }) {
  const copy = useCopy();
  const text = copy.saves;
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
          <span>{text.note}</span>
        </p>
        <div className="save-stack">
          {groups.length === 0 ? (
            <div className="empty-card">
              <Icon name="leaf" size={24} />
              <b>{text.emptyTitle}</b>
              <span>{text.emptyText}</span>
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
                    <b>{slot === "0" ? text.lastCommit : text.workingCopy}</b>
                    <small>{text.fileCount(files.length)}</small>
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
          <Icon name="shield" size={15} /> {saveBusy ? text.backingUp : text.backup}
        </button>
        <button type="button" className="pill-btn" onClick={() => void refreshSaves()}>
          <Icon name="refresh" size={15} /> {copy.common.retry}
        </button>
        <button type="button" className="pill-btn" onClick={() => saves && void openPath(saves.path)}>
          <Icon name="folder" size={15} /> {copy.common.open}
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

const FRAME_PACING_VALUES: FramePacing[] = [0, 1, 2];

function SettingsPage({ reduceMotion }: { reduceMotion: boolean }) {
  const language = useLanguage();
  const copy = useCopy();
  const text = copy.settings;
  const settings = useLauncherStore((s) => s.settings);
  const update = useLauncherStore((s) => s.updateSettings);
  const currentShape = windowShape(settings.windowSize);
  const [tab, setTab] = useState<"display" | "performance" | "prompts" | "controls">(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    return requested === "performance" || requested === "prompts" || requested === "controls" ? requested : "display";
  });

  return (
    <div className="settings-layout">
      <div className="settings-tabs" role="tablist" aria-label={text.tabsAria}>
        {(["display", "performance", "prompts", "controls"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={tab === item ? "is-active" : ""}
            onClick={() => setTab(item)}
          >
            {text.tabs[item]}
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
          className={`subpage-scroll settings-scroll settings-scroll--${tab}`}
          role="tabpanel"
          initial={reduceMotion ? false : { opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, x: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.2 }}
        >
          {tab === "display" ? (
            <>
              <SettingRow icon="about" label={text.language.label} hint={text.language.hint}>
                <Segmented
                  group="language"
                  reduceMotion={reduceMotion}
                  value={language}
                  onChange={(nextLanguage) => update({ language: normalizeLanguage(nextLanguage) })}
                  options={[
                    { value: "zh", label: text.language.chinese },
                    { value: "en", label: text.language.english },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="settings" label={text.displayMode.label} hint={text.displayMode.hint}>
                <Segmented
                  group="display-mode"
                  reduceMotion={reduceMotion}
                  value={settings.displayMode}
                  onChange={(displayMode: DisplayMode) => update({ displayMode })}
                  options={[
                    { value: "windowed", label: text.displayMode.windowed },
                    { value: "fullscreen", label: text.displayMode.fullscreen },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="settings" label={text.windowShape.label} hint={text.windowShape.hint}>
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
              <SettingRow icon="folder" label={text.windowSize.label} hint={text.windowSize.hint}>
                <CycleValue
                  values={WINDOW_SIZES_BY_SHAPE[currentShape]}
                  value={settings.windowSize}
                  onChange={(windowSize: WindowSize) => update({ windowSize })}
                  label={text.windowSize.label}
                />
              </SettingRow>
              <SettingRow icon="quill" label={text.aspectMode.label} hint={text.aspectMode.hint}>
                <Segmented
                  group="aspect-mode"
                  reduceMotion={reduceMotion}
                  value={settings.aspectMode}
                  onChange={(aspectMode: AspectMode) => update({ aspectMode })}
                  options={[
                    { value: "window", label: text.aspectMode.window },
                    { value: "16:9", label: text.aspectMode.keep },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="play" label={text.vsync.label} hint={text.vsync.hint}>
                <Toggle checked={settings.vsync} onChange={(vsync) => update({ vsync })} label={text.vsync.label} />
              </SettingRow>
              <SettingRow icon="quill" label={text.renderScale.label} hint={text.renderScale.hint}>
                <CycleValue
                  values={RENDER_SCALES}
                  value={settings.resolution}
                  onChange={(resolution: RenderScale) => update({ resolution })}
                  label={text.renderScale.label}
                />
              </SettingRow>
              <SettingRow icon="bookmark" label={text.reduceMotion.label} hint={text.reduceMotion.hint}>
                <Toggle checked={settings.reduceMotion} onChange={(reduceMotion) => update({ reduceMotion })} label={text.reduceMotion.label} />
              </SettingRow>
            </>
          ) : tab === "performance" ? (
            <>
              <SettingRow icon="leaf" label={text.runtime.label} hint={text.runtime.hint}>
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
              <SettingRow icon="settings" label={text.frameRate.label} hint={text.frameRate.hint}>
                <Segmented
                  group="frame-rate"
                  reduceMotion={reduceMotion}
                  value={settings.frameRate}
                  onChange={(frameRate: FrameRate) => update({ frameRate })}
                  options={[
                    { value: "30", label: text.frameRate.fps30 },
                    { value: "60", label: text.frameRate.fps60 },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="play" label={text.asyncPipelines.label} hint={text.asyncPipelines.hint}>
                <Toggle
                  checked={settings.asyncPipelines}
                  onChange={(asyncPipelines) => update({ asyncPipelines })}
                  label={text.asyncPipelines.label}
                />
              </SettingRow>
              <SettingRow icon="quill" label={text.astc.label} hint={text.astc.hint}>
                <Segmented
                  group="astc"
                  reduceMotion={reduceMotion}
                  value={settings.astcTextures}
                  onChange={(astcTextures) => update({ astcTextures })}
                  options={[
                    { value: 0, label: text.astc.approximate },
                    { value: 1, label: text.astc.exact },
                    { value: 2, label: text.astc.load },
                  ]}
                />
              </SettingRow>
              <SettingRow icon="settings" label={text.framePacing.label} hint={text.framePacing.hint}>
                <Segmented
                  group="frame-pacing"
                  reduceMotion={reduceMotion}
                  value={settings.framePacing}
                  onChange={(framePacing: FramePacing) => update({ framePacing })}
                  options={FRAME_PACING_VALUES.map((value) => ({
                    value,
                    label: value === 0 ? text.framePacing.timer : value === 1 ? text.framePacing.display : text.framePacing.wait,
                  }))}
                />
              </SettingRow>
              <SettingRow icon="folder" label={text.statsOverlay.label} hint={text.statsOverlay.hint}>
                <Toggle
                  checked={settings.statsOverlay}
                  onChange={(statsOverlay) => update({ statsOverlay })}
                  label={text.statsOverlay.label}
                />
              </SettingRow>
            </>
          ) : tab === "prompts" ? (
            <>
              <SettingRow icon="quill" label={text.prompts.label} hint={text.prompts.hint}>
                <Segmented
                  group="prompt-layout"
                  reduceMotion={reduceMotion}
                  value={settings.promptLayout}
                  onChange={(promptLayout: PromptLayout) => update({ promptLayout })}
                  options={[
                    { value: "xbox", label: text.prompts.xbox },
                    { value: "keyboard", label: text.prompts.keyboard },
                    { value: "switch", label: text.prompts.original },
                  ]}
                />
              </SettingRow>
              <div className="prompt-preview">
                <span className="prompt-preview__caps">
                  <i>W</i><i>A</i><i>S</i><i>D</i>
                </span>
                <div>
                  <b>{text.prompts.titles[settings.promptLayout]}</b>
                  <small>
                    {text.prompts.texts[settings.promptLayout]}
                  </small>
                </div>
                <span className="prompt-preview__pad">
                  <i>{settings.promptLayout === "xbox" ? "A" : settings.promptLayout === "keyboard" ? "SPC" : "A"}</i>
                </span>
              </div>
              <p className="soft-note soft-note--small">
                <Icon name="shield" size={14} />
                <span>{text.prompts.note}</span>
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
        {tab === "controls" ? text.footnoteControls : text.footnote}
      </p>
    </div>
  );
}

const MOD_CATEGORY_ICONS: Record<string, IconName> = { theme: "quill", texture: "settings", audio: "play" };

function ModsPage({ reduceMotion }: { reduceMotion: boolean }) {
  const text = useCopy().mods;
  const [category, setCategory] = useState("theme");
  const current = text.categories.find((item) => item.id === category) ?? text.categories[0];
  return (
    <div className="mods-layout">
      <div className="mod-tabs" role="tablist" aria-label={text.tabsAria}>
        {text.categories.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={category === item.id}
            className={category === item.id ? "is-active" : ""}
            onClick={() => setCategory(item.id)}
          >
            {item.tab}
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
          <span className="mod-feature__icon"><Icon name={MOD_CATEGORY_ICONS[current.id] ?? "leaf"} size={24} /></span>
          <b>{current.title}</b>
          <p>{current.text}</p>
          <span className="mod-feature__tag">{text.tag}</span>
        </motion.div>
      </AnimatePresence>
      <p className="soft-note soft-note--small">
        <Icon name="folder" size={14} />
        <span>{text.note}</span>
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
  const text = useCopy().settings;
  const index = Math.max(0, values.findIndex((item) => item.value === value));
  const move = (delta: number) => {
    const next = (index + delta + values.length) % values.length;
    onChange(values[next].value);
  };
  return (
    <div className="cycle-control" role="group" aria-label={label}>
      <button type="button" aria-label={text.cyclePrevious(label)} onClick={() => move(-1)}>
        ‹
      </button>
      <span>{values[index]?.label ?? String(value)}</span>
      <button type="button" aria-label={text.cycleNext(label)} onClick={() => move(1)}>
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
