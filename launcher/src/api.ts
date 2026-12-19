import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { InputProfile } from "./inputBindings";

export type RuntimeId = "main" | "nightly";
export type DisplayMode = "windowed" | "fullscreen";
export type WindowSize =
  | "1280x720"
  | "1600x900"
  | "1920x1080"
  | "2560x1440"
  | "3840x2160"
  | "2560x1080"
  | "3440x1440"
  | "3840x1080";
export type RenderScale = 0.4 | 0.5 | 0.6 | 0.75 | 0.8 | 1 | 1.2 | 1.6 | 2 | 2.4 | 3;
export type FramePacing = 0 | 1 | 2;
export type FrameRate = "30" | "60";
export type AspectMode = "window" | "16:9";
export type PromptLayout = "xbox" | "keyboard" | "switch";

export interface LauncherStatus {
  root: string;
  ready: boolean;
  runtime: string;
  dumpPath: string;
  runtimeExists: boolean;
  dumpExists: boolean;
  bridgeExists: boolean;
  gameRunning: boolean;
  build: string;
  gpu: string;
}

export interface SaveFileInfo {
  slot: string;
  file: string;
  bytes: number;
  modified: string;
}

export interface SaveSnapshot {
  path: string;
  files: SaveFileInfo[];
}

export interface LaunchProfile {
  runtime: RuntimeId;
  asyncPipelines: boolean;
  astcTextures: 0 | 1 | 2;
  displayMode: DisplayMode;
  windowSize: WindowSize;
  vsync: boolean;
  framePacing: FramePacing;
  frameRate: FrameRate;
  aspectMode: AspectMode;
  resolution: RenderScale;
  statsOverlay: boolean;
  promptLayout: PromptLayout;
  inputProfile: InputProfile;
}

export interface PrepareStatus {
  done: boolean;
  phase: "idle" | "starting" | "reading" | "translating" | "compiling" | "recording" | "ready" | "interrupted" | string;
  percent: number;
  shaders: number;
  pipelinesTotal: number;
  pipelinesMade: number;
  programsTotal: number;
  programsDone: number;
  filesTotal: number;
  filesSeen: number;
  elapsedMs: number;
  running: boolean;
  cacheDir: string;
  cacheBytes: number;
}

export interface SetupStatus {
  complete: boolean;
  needsSetup: boolean;
  reason: string;
  source: string;
  sourceKind: "file" | "directory" | string;
  keys: string;
  running: boolean;
  phase: "welcome" | "starting" | "extracting" | "analysing" | "compiling" | "ready" | string;
  percent: number;
  blocksDone: number;
  blocksTotal: number;
  elapsedMs: number;
  detail: string;
  codeBytes: number;
  canRebuild: boolean;
}

export function inTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

const mockStatus: LauncherStatus = {
  root: "H:\\ScarletOrigins",
  ready: true,
  runtime: "build-latest\\scarletnx.exe",
  dumpPath: "work\\dump-singlelink",
  runtimeExists: true,
  dumpExists: true,
  bridgeExists: true,
  gameRunning: false,
  build: "main 0f24754",
  gpu: "AMD Radeon RX 6700 XT",
};

const mockSaves: SaveSnapshot = {
  path: "C:\\Users\\bewit\\AppData\\Roaming\\scarletnx\\save\\user.0123456789abcdeffedcba9876543210\\0100CF5010FEC000",
  files: [
    { slot: "0", file: "GameData.dat", bytes: 2304, modified: "2026-11-10 21:01" },
    { slot: "0", file: "SlotData_0.dat", bytes: 27440, modified: "2026-11-10 21:01" },
    { slot: "0", file: "SlotData_5.dat", bytes: 27440, modified: "2026-11-10 21:02" },
    { slot: "1", file: "GameData.dat", bytes: 2304, modified: "2026-12-15 16:29" },
    { slot: "1", file: "SlotData_0.dat", bytes: 27440, modified: "2026-12-15 16:29" },
    { slot: "1", file: "SlotData_5.dat", bytes: 27440, modified: "2026-12-15 16:29" },
  ],
};

let mockPrepareStartedAt = 0;
let mockSetupStartedAt = 0;

function mockSetupStatus(): SetupStatus {
  const mode = new URLSearchParams(window.location.search).get("setup");
  if (mockSetupStartedAt) {
    const elapsed = Date.now() - mockSetupStartedAt;
    const done = Math.min(80, Math.floor(elapsed / 260));
    const percent = Math.min(100, 4 + Math.round((done / 80) * 96));
    return {
      complete: percent >= 100,
      needsSetup: percent < 100,
      reason: percent >= 100 ? "" : "正在完成本机首次编译",
      source: "D:\\Games\\Bayonetta Origins.xci",
      sourceKind: "file",
      keys: "D:\\Games\\prod.keys",
      running: percent < 100,
      phase: percent >= 100 ? "ready" : done < 6 ? "extracting" : "compiling",
      percent,
      blocksDone: done,
      blocksTotal: 80,
      elapsedMs: elapsed,
      detail: percent >= 100 ? "这本书已经装订完成" : `正在编译游戏代码：第 ${done} / 80 段`,
      codeBytes: percent >= 100 ? 324_000_000 : 0,
      canRebuild: false,
    };
  }
  if (mode === "first" || mode === "repair" || mode === "running") {
    return {
      complete: false,
      needsSetup: true,
      reason:
        mode === "repair"
          ? "编译产物大小或时间不一致，可能已损坏，需要重新编译"
          : "这个项目还没有在本机完成首次游戏编译",
      source: mode === "first" ? "" : "D:\\Games\\Bayonetta Origins.xci",
      sourceKind: mode === "first" ? "" : "file",
      keys: mode === "first" ? "" : "D:\\Games\\prod.keys",
      running: mode === "running",
      phase: mode === "running" ? "compiling" : "welcome",
      percent: mode === "running" ? 62 : 0,
      blocksDone: mode === "running" ? 49 : 0,
      blocksTotal: mode === "running" ? 80 : 0,
      elapsedMs: mode === "running" ? 18_420 : 0,
      detail: mode === "running" ? "正在编译游戏代码：第 49 / 80 段" : "",
      codeBytes: mode === "repair" ? 812_000 : 0,
      canRebuild: mode !== "first",
    };
  }
  return {
    complete: true,
    needsSetup: false,
    reason: "",
    source: "H:\\ScarletOrigins\\work\\dump-singlelink",
    sourceKind: "directory",
    keys: "",
    running: false,
    phase: "ready",
    percent: 100,
    blocksDone: 0,
    blocksTotal: 0,
    elapsedMs: 0,
    detail: "这本书已经在本机装订完成，以后会直接跳过首次引导。",
    codeBytes: 324_019_712,
    canRebuild: false,
  };
}

function mockPrepareStatus(): PrepareStatus {
  const mode = new URLSearchParams(window.location.search).get("prepare");
  if (mode === "idle") {
    return {
      done: false,
      phase: "idle",
      percent: 0,
      shaders: 137,
      pipelinesTotal: 149,
      pipelinesMade: 0,
      programsTotal: 0,
      programsDone: 0,
      filesTotal: 237,
      filesSeen: 0,
      elapsedMs: 0,
      running: false,
      cacheDir: "work\\scarletnx-data-main\\recompiled\\0100CF5010FEC000\\shader_cache",
      cacheBytes: 7_043_456,
    };
  }
  if (mode === "ready" && !mockPrepareStartedAt) {
    return {
      done: true,
      phase: "ready",
      percent: 100,
      shaders: 137,
      pipelinesTotal: 149,
      pipelinesMade: 149,
      programsTotal: 0,
      programsDone: 0,
      filesTotal: 237,
      filesSeen: 237,
      elapsedMs: 163,
      running: false,
      cacheDir: "work\\scarletnx-data-main\\recompiled\\0100CF5010FEC000\\shader_cache",
      cacheBytes: 7_043_456,
    };
  }
  if (mode === "running" && !mockPrepareStartedAt) {
    return {
      done: false,
      phase: "compiling",
      percent: 62,
      shaders: 137,
      pipelinesTotal: 149,
      pipelinesMade: 92,
      programsTotal: 0,
      programsDone: 0,
      filesTotal: 237,
      filesSeen: 237,
      elapsedMs: 840,
      running: true,
      cacheDir: "work\\scarletnx-data-main\\recompiled\\0100CF5010FEC000\\shader_cache",
      cacheBytes: 7_043_456,
    };
  }
  if (!mockPrepareStartedAt) mockPrepareStartedAt = Date.now();
  const elapsed = Date.now() - mockPrepareStartedAt;
  const percent = Math.min(100, Math.round((elapsed / 1500) * 100));
  const made = Math.min(149, Math.round((percent / 100) * 149));
  return {
    done: percent >= 100,
    phase: percent < 18 ? "reading" : percent < 32 ? "translating" : percent < 94 ? "compiling" : "recording",
    percent,
    shaders: 137,
    pipelinesTotal: 149,
    pipelinesMade: made,
    programsTotal: 0,
    programsDone: 0,
    filesTotal: 237,
    filesSeen: Math.min(237, Math.round((percent / 30) * 237)),
    elapsedMs: Math.min(1500, elapsed),
    running: percent < 100,
    cacheDir: "work\\scarletnx-data-main\\recompiled\\0100CF5010FEC000\\shader_cache",
    cacheBytes: 7_043_456,
  };
}

export async function fetchStatus(): Promise<LauncherStatus> {
  if (!inTauri()) return mockStatus;
  return invoke<LauncherStatus>("get_status");
}

export async function fetchSystemLanguages(): Promise<string[]> {
  if (!inTauri()) {
    const previewOverride = new URLSearchParams(window.location.search).get("systemLang");
    if (previewOverride) return previewOverride.split(",").map((value) => value.trim()).filter(Boolean);
  } else {
    try {
      const nativeLanguages = await invoke<string[]>("get_system_languages");
      if (nativeLanguages.length) return nativeLanguages;
    } catch {
      // Fall through to the WebView language list if the native locale query is unavailable.
    }
  }
  return [...(navigator.languages?.length ? navigator.languages : [navigator.language])];
}

export async function fetchSaves(): Promise<SaveSnapshot> {
  if (!inTauri()) return mockSaves;
  return invoke<SaveSnapshot>("list_saves");
}

export async function launchGame(profile: LaunchProfile): Promise<string> {
  if (!inTauri()) {
    await new Promise((resolve) => window.setTimeout(resolve, 1100));
    return "browser-preview";
  }
  return invoke<string>("launch_game", { profile });
}

export async function fetchPrepareStatus(): Promise<PrepareStatus> {
  if (!inTauri()) return mockPrepareStatus();
  return invoke<PrepareStatus>("get_prepare_status");
}

export async function startShaderPrepare(profile: LaunchProfile): Promise<string> {
  if (!inTauri()) {
    mockPrepareStartedAt = Date.now();
    return "正在拉开书页，准备本机 Shader 缓存";
  }
  return invoke<string>("start_shader_prepare", { profile });
}

export async function cancelShaderPrepare(): Promise<string> {
  if (!inTauri()) {
    mockPrepareStartedAt = 0;
    return "已停止准备，已完成的部分仍保留在缓存中";
  }
  return invoke<string>("cancel_shader_prepare");
}

export async function fetchSetupStatus(): Promise<SetupStatus> {
  if (!inTauri()) return mockSetupStatus();
  return invoke<SetupStatus>("get_setup_status");
}

export async function pickSetupPath(kind: "game-file" | "game-folder" | "keys-file", language: "zh" | "en" = "zh"): Promise<string> {
  if (!inTauri()) {
    await new Promise((resolve) => window.setTimeout(resolve, 180));
    if (kind === "keys-file") return "D:\\Games\\prod.keys";
    if (kind === "game-folder") return "D:\\Games\\Bayonetta Origins";
    return "D:\\Games\\Bayonetta Origins.xci";
  }
  return invoke<string>("pick_setup_path", { kind, language });
}

export async function startSetupBuild(source: string, keys: string): Promise<string> {
  if (!inTauri()) {
    mockSetupStartedAt = Date.now();
    return "已经翻开编译之书，请保持窗口打开";
  }
  return invoke<string>("start_setup_build", { source, keys });
}

export async function cancelSetupBuild(): Promise<string> {
  if (!inTauri()) {
    mockSetupStartedAt = 0;
    return "已停止编译。下次打开仍会回到首次引导，并可继续使用刚才的文件。";
  }
  return invoke<string>("cancel_setup_build");
}

export async function backupSave(): Promise<string> {
  if (!inTauri()) {
    await new Promise((resolve) => window.setTimeout(resolve, 650));
    return "browser-preview-backup";
  }
  return invoke<string>("backup_save");
}

export async function openPath(path: string): Promise<void> {
  if (!inTauri()) return;
  await invoke("open_folder", { path });
}

export const windowControls = {
  minimize: () => inTauri() && getCurrentWindow().minimize(),
  toggleMaximize: () => inTauri() && getCurrentWindow().toggleMaximize(),
  close: () => inTauri() && getCurrentWindow().close(),
};
