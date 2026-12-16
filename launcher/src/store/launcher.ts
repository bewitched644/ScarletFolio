import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  backupSave,
  cancelSetupBuild,
  cancelShaderPrepare,
  fetchSetupStatus,
  fetchSaves,
  fetchPrepareStatus,
  fetchStatus,
  launchGame,
  pickSetupPath,
  startSetupBuild,
  startShaderPrepare,
  type LaunchProfile,
  type LauncherStatus,
  type PrepareStatus,
  type PromptLayout,
  type SaveSnapshot,
  type SetupStatus,
} from "../api";
import { createDefaultInputProfile, normalizeInputProfile, type InputProfile } from "../inputBindings";

export type PageId = "menu" | "prepare" | "saves" | "settings" | "mods" | "about";
export type MenuId = "continue" | "prepare" | "saves" | "settings" | "mods" | "about" | "exit";
export type LaunchState = "idle" | "launching" | "running" | "error";

export interface LauncherSettings extends LaunchProfile {
  reduceMotion: boolean;
}

interface LauncherStore {
  page: PageId;
  activeMenu: MenuId;
  status: LauncherStatus | null;
  saves: SaveSnapshot | null;
  launchState: LaunchState;
  prepareStatus: PrepareStatus | null;
  prepareBusy: boolean;
  setupStatus: SetupStatus | null;
  setupJustCompleted: boolean;
  setupBusy: boolean;
  notice: string | null;
  saveBusy: boolean;
  settings: LauncherSettings;
  setActiveMenu: (id: MenuId) => void;
  setPage: (page: PageId) => void;
  setNotice: (text: string | null) => void;
  updateSettings: (patch: Partial<LauncherSettings>) => void;
  refreshStatus: () => Promise<void>;
  refreshSaves: () => Promise<void>;
  refreshPrepareStatus: () => Promise<void>;
  refreshSetupStatus: () => Promise<void>;
  pickSetupSource: (kind: "game-file" | "game-folder" | "keys-file") => Promise<string>;
  startSetup: (source: string, keys: string) => Promise<void>;
  cancelSetup: () => Promise<void>;
  finishSetup: () => void;
  startPrepare: () => Promise<void>;
  cancelPrepare: () => Promise<void>;
  startGame: () => Promise<void>;
  makeBackup: () => Promise<void>;
  resetNoticeLater: (text: string, ms?: number) => void;
}

const defaultSettings: LauncherSettings = {
  runtime: "main",
  asyncPipelines: true,
  astcTextures: 1,
  displayMode: "windowed",
  windowSize: "1280x720",
  vsync: true,
  framePacing: 1,
  frameRate: "30",
  aspectMode: "window",
  resolution: 1,
  statsOverlay: false,
  promptLayout: "xbox" as PromptLayout,
  inputProfile: createDefaultInputProfile(),
  reduceMotion: false,
};

function initialPage(): PageId {
  if (typeof window === "undefined") return "menu";
  const requested = new URLSearchParams(window.location.search).get("page");
  return requested === "prepare" || requested === "saves" || requested === "settings" || requested === "mods" || requested === "about"
    ? requested
    : "menu";
}

function launchProfile(settings: LauncherSettings): LaunchProfile {
  return {
    runtime: settings.runtime,
    asyncPipelines: settings.asyncPipelines,
    astcTextures: settings.astcTextures,
    displayMode: settings.displayMode,
    windowSize: settings.windowSize,
    vsync: settings.vsync,
    framePacing: settings.framePacing,
    frameRate: settings.frameRate,
    aspectMode: settings.aspectMode,
    resolution: settings.resolution,
    statsOverlay: settings.statsOverlay,
    promptLayout: settings.promptLayout,
    inputProfile: settings.inputProfile,
  };
}

export const useLauncherStore = create<LauncherStore>()(
  persist(
    (set, get) => ({
      page: initialPage(),
      activeMenu: "continue",
      status: null,
      saves: null,
      launchState: "idle",
      prepareStatus: null,
      prepareBusy: false,
      setupStatus: null,
      setupJustCompleted: false,
      setupBusy: false,
      notice: null,
      saveBusy: false,
      settings: defaultSettings,

      setActiveMenu: (activeMenu) => set({ activeMenu }),
      setPage: (page) => set({ page }),
      setNotice: (notice) => set({ notice }),
      updateSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),

      refreshStatus: async () => {
        try {
          const status = await fetchStatus();
          set({ status, launchState: status.gameRunning ? "running" : get().launchState === "running" ? "idle" : get().launchState });
        } catch (error) {
          set({ notice: `无法读取运行状态：${String(error)}` });
        }
      },

      refreshSaves: async () => {
        try {
          const saves = await fetchSaves();
          set({ saves });
        } catch (error) {
          set({ notice: `无法读取存档：${String(error)}` });
        }
      },

      refreshPrepareStatus: async () => {
        try {
          set({ prepareStatus: await fetchPrepareStatus() });
        } catch (error) {
          set({ notice: `无法读取 Shader 准备状态：${String(error)}` });
        }
      },

      refreshSetupStatus: async () => {
        try {
          const previous = get().setupStatus;
          const next = await fetchSetupStatus();
          set({
            setupStatus: next,
            setupJustCompleted: Boolean(previous?.running && next.complete) || get().setupJustCompleted,
          });
        } catch (error) {
          set({ notice: `无法读取首次引导状态：${String(error)}` });
        }
      },

      pickSetupSource: async (kind) => pickSetupPath(kind),

      startSetup: async (source, keys) => {
        if (get().setupBusy || get().setupStatus?.running) return;
        set({ setupBusy: true });
        try {
          await startSetupBuild(source, keys);
          set({ setupBusy: false });
          await get().refreshSetupStatus();
        } catch (error) {
          set({ setupBusy: false, notice: `首次编译启动失败：${String(error)}` });
          throw error;
        }
      },

      cancelSetup: async () => {
        try {
          const message = await cancelSetupBuild();
          set({ notice: message });
          get().resetNoticeLater(message, 3200);
          await get().refreshSetupStatus();
        } catch (error) {
          set({ notice: `无法停止首次编译：${String(error)}` });
        }
      },

      finishSetup: () => {
        set((state) => ({
          setupJustCompleted: false,
          settings: { ...state.settings, runtime: "main" },
        }));
        void get().refreshStatus();
      },

      startPrepare: async () => {
        if (get().prepareBusy || get().prepareStatus?.running) return;
        set({ prepareBusy: true, notice: "正在拉起准备进程…" });
        try {
          const message = await startShaderPrepare(launchProfile(get().settings));
          set({ prepareBusy: false, notice: message });
          get().resetNoticeLater(message, 2800);
          await get().refreshPrepareStatus();
        } catch (error) {
          set({ prepareBusy: false, notice: `Shader 准备失败：${String(error)}` });
        }
      },

      cancelPrepare: async () => {
        try {
          const message = await cancelShaderPrepare();
          set({ notice: message });
          get().resetNoticeLater(message, 2800);
          await get().refreshPrepareStatus();
        } catch (error) {
          set({ notice: `停止准备失败：${String(error)}` });
        }
      },

      startGame: async () => {
        if (get().launchState === "launching") return;
        set({ launchState: "launching", notice: "正在翻开故事页…" });
        try {
          const profile = launchProfile(get().settings);
          const message = await launchGame(profile);
          set({ launchState: "running", notice: message });
          get().resetNoticeLater(message, 3600);
          window.setTimeout(() => void get().refreshStatus(), 1400);
        } catch (error) {
          set({ launchState: "error", notice: `启动失败：${String(error)}` });
        }
      },

      makeBackup: async () => {
        if (get().saveBusy) return;
        set({ saveBusy: true, notice: "正在压好书签并备份存档…" });
        try {
          const out = await backupSave();
          set({ saveBusy: false, notice: inPreview() ? "存档备份完成（浏览器预览）" : `存档已备份到 ${out}` });
          get().resetNoticeLater(get().notice || "存档备份完成", 4200);
        } catch (error) {
          set({ saveBusy: false, notice: `备份失败：${String(error)}` });
        }
      },

      resetNoticeLater: (text, ms = 3200) => {
        window.setTimeout(() => {
          if (get().notice === text) set({ notice: null });
        }, ms);
      },
    }),
    {
      name: "scarlet-origins-launcher",
      version: 7,
      partialize: (state) => ({ settings: state.settings }),
      migrate: (persistedState, version) => {
        const saved = persistedState as { settings?: Partial<LauncherSettings> };
        return {
          settings: {
            ...defaultSettings,
            ...saved.settings,
            astcTextures:
              version < 2 && saved.settings?.astcTextures === 0
                ? 1
                : (saved.settings?.astcTextures ?? defaultSettings.astcTextures),
            inputProfile: normalizeInputProfile(saved.settings?.inputProfile as InputProfile | undefined),
          },
        };
      },
    },
  ),
);

function inPreview(): boolean {
  return typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window);
}
