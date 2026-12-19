import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  backupSave,
  cancelSetupBuild,
  cancelShaderPrepare,
  fetchSystemLanguages,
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
import { localizeBackendText, localizeError } from "../backendText";
import { detectSystemLanguage, getCopy, normalizeLanguage, type Language } from "../i18n";

export type PageId = "menu" | "prepare" | "saves" | "settings" | "mods" | "about";
export type MenuId = "continue" | "prepare" | "saves" | "settings" | "mods" | "about" | "exit";
export type LaunchState = "idle" | "launching" | "running" | "error";

export interface LauncherSettings extends LaunchProfile {
  reduceMotion: boolean;
  language: Language;
  /** The system-language suggestion is evaluated once and never shown again after being seen or handled. */
  languageSuggestionSeen: boolean;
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
  languageSuggestion: Language | null;
  settings: LauncherSettings;
  setActiveMenu: (id: MenuId) => void;
  setPage: (page: PageId) => void;
  setNotice: (text: string | null) => void;
  updateSettings: (patch: Partial<LauncherSettings>) => void;
  initializeLanguageSuggestion: () => Promise<void>;
  acceptLanguageSuggestion: () => void;
  dismissLanguageSuggestion: () => void;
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
  language: initialLanguage(),
  languageSuggestionSeen: false,
};

function initialLanguage(): Language {
  if (typeof window === "undefined") return "zh";
  return normalizeLanguage(new URLSearchParams(window.location.search).get("lang"));
}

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
      languageSuggestion: null,
      settings: defaultSettings,

      setActiveMenu: (activeMenu) => set({ activeMenu }),
      setPage: (page) => set({ page }),
      setNotice: (notice) => set({ notice }),
      updateSettings: (patch) =>
        set((state) => {
          const manualLanguage = patch.language !== undefined;
          return {
            settings: {
              ...state.settings,
              ...patch,
              ...(manualLanguage ? { languageSuggestionSeen: true } : {}),
            },
            ...(manualLanguage ? { languageSuggestion: null } : {}),
          };
        }),

      initializeLanguageSuggestion: async () => {
        if (get().settings.languageSuggestionSeen) return;
        try {
          const systemLanguages = await fetchSystemLanguages();
          const detected = detectSystemLanguage(systemLanguages);
          const current = get();
          if (current.settings.languageSuggestionSeen) return;
          if (!detected || detected === current.settings.language) {
            set((state) => ({ settings: { ...state.settings, languageSuggestionSeen: true } }));
            return;
          }
          // Consume the one-time hint as soon as it is shown, so closing the window or ignoring it will not repeat it.
          set((state) => ({
            settings: { ...state.settings, languageSuggestionSeen: true },
            languageSuggestion: detected,
          }));
        } catch {
          // A transient detection failure must not consume the user's one-time suggestion.
        }
      },

      acceptLanguageSuggestion: () => {
        const suggested = get().languageSuggestion;
        if (!suggested) return;
        get().updateSettings({ language: suggested });
      },

      dismissLanguageSuggestion: () => set({ languageSuggestion: null }),

      refreshStatus: async () => {
        try {
          const status = await fetchStatus();
          set({ status, launchState: status.gameRunning ? "running" : get().launchState === "running" ? "idle" : get().launchState });
        } catch (error) {
          const language = get().settings.language;
          set({ notice: getCopy(language).store.statusFailed(localizeError(error, language)) });
        }
      },

      refreshSaves: async () => {
        try {
          const saves = await fetchSaves();
          set({ saves });
        } catch (error) {
          const language = get().settings.language;
          set({ notice: getCopy(language).store.savesFailed(localizeError(error, language)) });
        }
      },

      refreshPrepareStatus: async () => {
        try {
          set({ prepareStatus: await fetchPrepareStatus() });
        } catch (error) {
          const language = get().settings.language;
          set({ notice: getCopy(language).store.prepareStatusFailed(localizeError(error, language)) });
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
          const language = get().settings.language;
          set({ notice: getCopy(language).store.setupStatusFailed(localizeError(error, language)) });
        }
      },

      pickSetupSource: async (kind) => pickSetupPath(kind, get().settings.language),

      startSetup: async (source, keys) => {
        if (get().setupBusy || get().setupStatus?.running) return;
        set({ setupBusy: true });
        try {
          await startSetupBuild(source, keys);
          set({ setupBusy: false });
          await get().refreshSetupStatus();
        } catch (error) {
          const language = get().settings.language;
          const detail = localizeError(error, language);
          set({ setupBusy: false, notice: getCopy(language).store.setupStartFailed(detail) });
          throw new Error(detail);
        }
      },

      cancelSetup: async () => {
        try {
          const message = await cancelSetupBuild();
          const language = get().settings.language;
          const notice = localizeBackendText(message, language);
          set({ notice });
          get().resetNoticeLater(notice, 3200);
          await get().refreshSetupStatus();
        } catch (error) {
          const language = get().settings.language;
          set({ notice: getCopy(language).store.cancelSetupFailed(localizeError(error, language)) });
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
        const language = get().settings.language;
        set({ prepareBusy: true, notice: getCopy(language).store.startingPrepare });
        try {
          const message = await startShaderPrepare(launchProfile(get().settings));
          const notice = localizeBackendText(message, language);
          set({ prepareBusy: false, notice });
          get().resetNoticeLater(notice, 2800);
          await get().refreshPrepareStatus();
        } catch (error) {
          set({ prepareBusy: false, notice: getCopy(language).store.prepareFailed(localizeError(error, language)) });
        }
      },

      cancelPrepare: async () => {
        try {
          const message = await cancelShaderPrepare();
          const language = get().settings.language;
          const notice = localizeBackendText(message, language);
          set({ notice });
          get().resetNoticeLater(notice, 2800);
          await get().refreshPrepareStatus();
        } catch (error) {
          const language = get().settings.language;
          set({ notice: getCopy(language).store.cancelPrepareFailed(localizeError(error, language)) });
        }
      },

      startGame: async () => {
        if (get().launchState === "launching") return;
        const language = get().settings.language;
        set({ launchState: "launching", notice: getCopy(language).store.launchingGame });
        try {
          const profile = launchProfile(get().settings);
          const supplied = await launchGame(profile);
          const notice = localizeBackendText(supplied, language);
          set({ launchState: "running", notice });
          get().resetNoticeLater(notice, 3600);
          window.setTimeout(() => void get().refreshStatus(), 1400);
        } catch (error) {
          set({ launchState: "error", notice: getCopy(language).store.launchFailed(localizeError(error, language)) });
        }
      },

      makeBackup: async () => {
        if (get().saveBusy) return;
        const language = get().settings.language;
        set({ saveBusy: true, notice: getCopy(language).store.backingUp });
        try {
          const out = await backupSave();
          const notice = inPreview()
            ? getCopy(language).store.backupDonePreview
            : getCopy(language).store.backupDone(out);
          set({ saveBusy: false, notice });
          get().resetNoticeLater(notice, 4200);
        } catch (error) {
          set({ saveBusy: false, notice: getCopy(language).store.backupFailed(localizeError(error, language)) });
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
      version: 9,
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
            language:
              saved.settings?.language === undefined
                ? defaultSettings.language
                : normalizeLanguage(saved.settings.language),
            languageSuggestionSeen:
              typeof saved.settings?.languageSuggestionSeen === "boolean"
                ? saved.settings.languageSuggestionSeen
                : false,
          },
        };
      },
    },
  ),
);

function inPreview(): boolean {
  return typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window);
}
