import type { Language } from "./i18n";

const EXACT_EN: Record<string, string> = {
  // Action results and setup progress produced by the Rust backend or preview fixtures.
  "正在拉开书页，准备本机 Shader 缓存": "Opening the pages and preparing the local shader cache.",
  "已停止准备，已完成的部分仍保留在缓存中": "Preparation stopped. Completed work remains in the cache.",
  "当前没有正在进行的准备": "No shader preparation is currently running.",
  "已经翻开编译之书，请保持窗口打开": "The compiler is open. Please keep this window visible.",
  "已停止编译。下次打开仍会回到首次引导，并可继续使用刚才的文件。": "Compilation stopped. Next time you'll return to first-time setup with the same files ready.",
  "当前没有正在进行的首次编译": "No first-time compilation is currently running.",
  "ScarletNX 已启动，自定义键鼠与手柄配置已接入": "ScarletNX launched with custom keyboard, mouse, and gamepad bindings.",
  "ScarletNX 已启动，键鼠桥已接入": "ScarletNX launched with the keyboard and mouse bridge.",
  "ScarletNX 已启动（未找到键鼠桥）": "ScarletNX launched (keyboard and mouse bridge not found).",
  "browser-preview": "Browser preview: launch requested.",
  "browser-preview-backup": "Save backup complete (browser preview).",
  "这本书已经在本机装订完成，以后会直接跳过首次引导。": "This book is bound on this PC. First-time setup will be skipped from now on.",
  "这本书已经装订完成": "This book is bound.",
  "这本书已经在本机装订完成，以后会直接跳过首次引导": "This book is bound on this PC. First-time setup will be skipped from now on.",
  "正在唤醒编译器…": "Waking the compiler…",
  "正在唤醒 ScarletNX 编译器…": "Waking the ScarletNX compiler…",
  "首次使用：正在准备编译环境": "First run: preparing the build environment.",
  "正在完成本机首次编译": "Completing first-time compilation on this PC…",
  "正在完成本机首次编译。": "Completing first-time compilation on this PC…",

  // First-time setup validation reasons.
  "还没有找到编译后的游戏代码，需要完成首次编译": "Compiled game code has not been found yet; first-time compilation is required.",
  "编译后的游戏代码文件过小，可能已损坏": "The compiled game code file is too small and may be damaged.",
  "编译后的游戏代码不是有效的 Windows 模块": "The compiled game code is not a valid Windows module.",
  "游戏启动壳缺失或损坏": "The game launch wrapper is missing or damaged.",
  "首次编译记录来自旧版本，需要重新装订一次以接入宽屏与 60 帧 hook": "The first-build record comes from an older version. Bind it again to enable the widescreen and 60 FPS hooks.",
  "原来的游戏文件已移动或删除，需要重新选择": "The original game file was moved or deleted. Choose it again.",
  "原来的游戏文件类型已变化，需要重新选择": "The original game file type changed. Choose the file again.",
  "原来的游戏目录内容不完整，需要重新选择或重新编译": "The original game folder is incomplete. Choose it again or recompile.",
  "游戏文件已变化，需要重新编译": "The game file changed and needs to be recompiled.",
  "原密钥文件已移动或删除，需要重新选择": "The original key file was moved or deleted. Choose it again.",
  "密钥文件已变化，需要重新检查": "The key file changed and needs to be checked again.",
  "编译产物大小或时间不一致，可能已损坏，需要重新编译": "The compiled output's size or timestamp no longer matches. It may be damaged and needs to be recompiled.",
  "这个项目还没有在新版启动器中完成首次游戏编译": "This project has not completed its first game compilation in this version of the launcher.",
  "这个项目还没有在本机完成首次游戏编译": "This project has not completed its first game compilation on this PC.",

  // Input validation.
  "手柄震动强度无效，请在“按键”页重新选择": "Invalid rumble strength. Choose it again on the Controls tab.",
  "键鼠绑定表不完整，请在“按键”页恢复默认后重试": "The keyboard and mouse binding table is incomplete. Restore defaults on the Controls tab and try again.",
  "手柄绑定表不完整，请在“按键”页恢复默认后重试": "The gamepad binding table is incomplete. Restore defaults on the Controls tab and try again.",
  "请选择 .xci / .nsp / .xcz / .nsz / .dxci / .dnsp / .nro 游戏文件，或已解包的游戏目录": "Choose a .xci / .nsp / .xcz / .nsz / .dxci / .dnsp / .nro game file, or an unpacked game folder.",
  "请先关闭正在运行的游戏或准备进程": "Close the running game or preparation process first.",
  "请先关闭正在运行的游戏、准备或编译进程": "Close the running game, preparation, or compilation process first.",
  "ScarletNX 运行数据目录不存在，无法准备 Shader": "The ScarletNX runtime data folder is missing, so shaders cannot be prepared.",
  "Shader 准备已经在进行": "Shader preparation is already running.",
  "首次编译已经在进行": "First-time compilation is already running.",
  "所选密钥文件不存在": "The selected key file does not exist.",
  "未知的文件选择类型": "Unknown file picker type.",
  "未知的 ScarletNX 运行时": "Unknown ScarletNX runtime.",
  "ASTC 转码模式超出范围": "The ASTC transcode mode is out of range.",
  "显示模式无效": "The display mode is invalid.",
  "帧节奏超出范围": "Frame pacing is out of range.",
  "游戏帧率无效": "The game frame rate is invalid.",
  "画面比例模式无效": "The frame aspect mode is invalid.",
  "按键提示布局无效": "The button prompt layout is invalid.",
  "渲染倍数超出范围": "The render scale is out of range.",
  "窗口分辨率无效": "The window resolution is invalid.",
  "ScarletNX 已经在运行": "ScarletNX is already running.",
  "无法确定父目录": "Could not determine the parent folder.",
};

interface PatternRule {
  pattern: RegExp;
  render: (match: RegExpMatchArray, language: Language) => string;
}

const PATTERNS: PatternRule[] = [
  {
    pattern: /^正在编译游戏代码：第 (\d+) \/ (\d+) 段$/,
    render: (m) => `Compiling game code: block ${m[1]} / ${m[2]}`,
  },
  {
    pattern: /^编译没有完成（退出码 (-?\d+)）。可以查看日志后重试。$/,
    render: (m) => `Compilation did not finish (exit code ${m[1]}). Check the log and try again.`,
  },
  {
    pattern: /^键鼠动作 (\S+) 最多只能有两个绑定$/,
    render: (m) => `Keyboard and mouse action ${m[1]} can have at most two bindings.`,
  },
  {
    pattern: /^键鼠动作 (\S+) 含不支持的按键：(.+)$/,
    render: (m) => `Keyboard and mouse action ${m[1]} contains an unsupported key: ${m[2]}.`,
  },
  {
    pattern: /^按键 (\S+) 被重复绑定，请在“按键”页重新设置$/,
    render: (m) => `Key ${m[1]} is bound more than once. Set it again on the Controls tab.`,
  },
  {
    pattern: /^手柄动作 (\S+) 含不支持的按钮：(.+)$/,
    render: (m) => `Gamepad action ${m[1]} contains an unsupported button: ${m[2]}.`,
  },
  {
    pattern: /^手柄按钮 (\S+) 被重复绑定，请在“按键”页重新设置$/,
    render: (m) => `Gamepad button ${m[1]} is bound more than once. Set it again on the Controls tab.`,
  },
  {
    pattern: /^请先完成首次装订再准备 Shader：(.+)$/,
    render: (m, language) => `Complete first-time binding before preparing shaders: ${localizeBackendText(m[1], language)}`,
  },
  {
    pattern: /^请先完成首次引导：(.+)$/,
    render: (m, language) => `Complete first-time setup first: ${localizeBackendText(m[1], language)}`,
  },
];

const PREFIXES_EN: [RegExp, string][] = [
  [/^无法创建按键配置目录：/, "Could not create the input profile folder: "],
  [/^无法写入按键配置：/, "Could not write the input profile: "],
  [/^无法创建宽屏补丁目录：/, "Could not create the widescreen patch folder: "],
  [/^无法安装宽屏补丁：/, "Could not install the widescreen patch: "],
  [/^无法读取 (.+)：/, "Could not read $1: "],
  [/^找不到所选游戏文件：/, "Could not find the selected game file: "],
  [/^无法创建目录：/, "Could not create the folder: "],
  [/^无法生成状态文件：/, "Could not generate the status file: "],
  [/^无法写入状态文件：/, "Could not write the status file: "],
  [/^无法更新状态文件：/, "Could not update the status file: "],
  [/^无法读取编译产物：/, "Could not read the compiled output: "],
  [/^首次配置记录损坏：/, "The first-time setup record is damaged: "],
  [/^未找到存档目录：/, "Save folder not found: "],
  [/^无法创建备份目录：/, "Could not create the backup folder: "],
  [/^复制存档失败：/, "Could not copy the saves: "],
  [/^目录不存在：/, "Folder not found: "],
  [/^无法打开目录：/, "Could not open the folder: "],
  [/^ScarletNX 可执行文件不存在：/, "ScarletNX executable not found: "],
  [/^首次装订记录的游戏数据已不存在：/, "The game data recorded by first-time binding no longer exists: "],
  [/^无法创建日志目录：/, "Could not create the log folder: "],
  [/^无法创建准备日志：/, "Could not create the preparation log: "],
  [/^无法复制准备日志句柄：/, "Could not duplicate the preparation log handle: "],
  [/^Shader 准备启动失败：/, "Could not start shader preparation: "],
  [/^Shader 准备失败：/, "Shader preparation failed: "],
  [/^无法初始化 Windows 文件选择器：/, "Could not initialize the Windows file picker: "],
  [/^无法创建 Windows 文件选择器：/, "Could not create the Windows file picker: "],
  [/^无法设置文件选择器标题：/, "Could not set the file picker title: "],
  [/^无法设置游戏文件筛选器：/, "Could not set the game-file filter: "],
  [/^无法设置密钥文件筛选器：/, "Could not set the key-file filter: "],
  [/^无法设置文件选择器选项：/, "Could not set the file picker options: "],
  [/^文件选择失败：/, "File selection failed: "],
  [/^无法读取所选项目：/, "Could not read the selected item: "],
  [/^无法读取所选路径：/, "Could not read the selected path: "],
  [/^所选路径不是有效的 Unicode：/, "The selected path is not valid Unicode: "],
  [/^无法读取编译进程状态：/, "Could not read the compiler process status: "],
  [/^无法创建首次引导目录：/, "Could not create the first-time setup folder: "],
  [/^无法创建编译日志：/, "Could not create the compilation log: "],
  [/^无法复制编译日志句柄：/, "Could not duplicate the compilation log handle: "],
  [/^无法启动游戏编译：/, "Could not start game compilation: "],
  [/^ScarletNX 数据目录不存在：/, "ScarletNX data folder not found: "],
  [/^首次引导记录的游戏文件已不存在：/, "The game file recorded by first-time setup no longer exists: "],
  [/^键鼠桥启动失败：/, "Could not start the keyboard and mouse bridge: "],
  [/^无法创建 ScarletNX 启动日志：/, "Could not create the ScarletNX launch log: "],
  [/^无法复制 ScarletNX 启动日志句柄：/, "Could not duplicate the ScarletNX launch log handle: "],
  [/^ScarletNX 启动失败：/, "ScarletNX failed to start: "],
];

export function localizeBackendText(text: string, language: Language): string {
  if (language !== "en" || !text) return text;
  const exact = EXACT_EN[text];
  if (exact) return exact;
  for (const rule of PATTERNS) {
    const match = text.match(rule.pattern);
    if (match) return rule.render(match, language);
  }
  for (const [pattern, replacement] of PREFIXES_EN) {
    const match = text.match(pattern);
    if (match) return `${text.replace(pattern, replacement)}`;
  }
  return text;
}

export function errorDetail(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return String(error);
}

export function localizeError(error: unknown, language: Language): string {
  return localizeBackendText(errorDetail(error), language);
}
