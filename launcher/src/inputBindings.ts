export type KeyboardAction =
  | "LSTICK_UP"
  | "LSTICK_DOWN"
  | "LSTICK_LEFT"
  | "LSTICK_RIGHT"
  | "WALK"
  | "L"
  | "ZL"
  | "STICK_L"
  | "RSTICK_UP"
  | "RSTICK_DOWN"
  | "RSTICK_LEFT"
  | "RSTICK_RIGHT"
  | "ZR"
  | "R"
  | "STICK_R"
  | "A"
  | "B"
  | "X"
  | "Y"
  | "UP"
  | "DOWN"
  | "LEFT"
  | "RIGHT"
  | "PLUS"
  | "MINUS";

export type GamepadAction =
  | "L"
  | "ZL"
  | "STICK_L"
  | "ZR"
  | "R"
  | "STICK_R"
  | "A"
  | "B"
  | "X"
  | "Y"
  | "PLUS"
  | "MINUS"
  | "UP"
  | "DOWN"
  | "LEFT"
  | "RIGHT";

export type GamepadControl =
  | "south"
  | "east"
  | "west"
  | "north"
  | "lb"
  | "rb"
  | "lt"
  | "rt"
  | "ls"
  | "rs"
  | "back"
  | "start"
  | "up"
  | "down"
  | "left"
  | "right";

export type RumbleMode = "off" | "standard" | "boost";

export interface InputProfile {
  /** Physical KeyboardEvent.code / Mouse1..5 tokens. Empty entries are unbound. */
  keyboard: Record<KeyboardAction, [string, string]>;
  /** Logical Switch/Pro button -> physical SDL standard gamepad control. */
  controller: Record<GamepadAction, GamepadControl | null>;
  /** Origins multiplier over the game's requested motor amplitudes. */
  rumbleMode: RumbleMode;
}

export interface KeyboardActionInfo {
  id: KeyboardAction;
  label: string;
  labelEn: string;
  group: "Cereza" | "Cheshire" | "通用与系统";
}

export interface GamepadActionInfo {
  id: GamepadAction;
  label: string;
  labelEn: string;
  group: "Cereza" | "Cheshire" | "通用与系统";
}

export const KEYBOARD_ACTIONS: KeyboardActionInfo[] = [
  { id: "LSTICK_UP", label: "Cereza 向上移动", labelEn: "Move Cereza up", group: "Cereza" },
  { id: "LSTICK_DOWN", label: "Cereza 向下移动", labelEn: "Move Cereza down", group: "Cereza" },
  { id: "LSTICK_LEFT", label: "Cereza 向左移动", labelEn: "Move Cereza left", group: "Cereza" },
  { id: "LSTICK_RIGHT", label: "Cereza 向右移动", labelEn: "Move Cereza right", group: "Cereza" },
  { id: "WALK", label: "慢走", labelEn: "Walk slowly", group: "Cereza" },
  { id: "L", label: "拥抱 / 交互（L）", labelEn: "Hug / Interact (L)", group: "Cereza" },
  { id: "ZL", label: "魔女脉冲 / 荆棘（ZL）", labelEn: "Witch Pulse / Thorns (ZL)", group: "Cereza" },
  { id: "STICK_L", label: "按下左摇杆（L3）", labelEn: "Press left stick (L3)", group: "Cereza" },
  { id: "RSTICK_UP", label: "Cheshire 向上移动", labelEn: "Move Cheshire up", group: "Cheshire" },
  { id: "RSTICK_DOWN", label: "Cheshire 向下移动", labelEn: "Move Cheshire down", group: "Cheshire" },
  { id: "RSTICK_LEFT", label: "Cheshire 向左移动", labelEn: "Move Cheshire left", group: "Cheshire" },
  { id: "RSTICK_RIGHT", label: "Cheshire 向右移动", labelEn: "Move Cheshire right", group: "Cheshire" },
  { id: "ZR", label: "Cheshire 攻击（ZR）", labelEn: "Cheshire attack (ZR)", group: "Cheshire" },
  { id: "R", label: "元素技能（R）", labelEn: "Elemental skill (R)", group: "Cheshire" },
  { id: "STICK_R", label: "按下右摇杆（R3）", labelEn: "Press right stick (R3)", group: "Cheshire" },
  { id: "A", label: "确认 / A", labelEn: "Confirm / A", group: "通用与系统" },
  { id: "B", label: "取消 / B", labelEn: "Cancel / B", group: "通用与系统" },
  { id: "X", label: "动作 / X", labelEn: "Action / X", group: "通用与系统" },
  { id: "Y", label: "动作 / Y", labelEn: "Action / Y", group: "通用与系统" },
  { id: "UP", label: "十字键上", labelEn: "D-pad up", group: "通用与系统" },
  { id: "DOWN", label: "十字键下", labelEn: "D-pad down", group: "通用与系统" },
  { id: "LEFT", label: "十字键左", labelEn: "D-pad left", group: "通用与系统" },
  { id: "RIGHT", label: "十字键右", labelEn: "D-pad right", group: "通用与系统" },
  { id: "PLUS", label: "暂停（Plus）", labelEn: "Pause (Plus)", group: "通用与系统" },
  { id: "MINUS", label: "绘本 / 地图（Minus）", labelEn: "Storybook / Map (Minus)", group: "通用与系统" },
];

export const GAMEPAD_ACTIONS: GamepadActionInfo[] = [
  { id: "L", label: "拥抱 / 交互（L）", labelEn: "Hug / Interact (L)", group: "Cereza" },
  { id: "ZL", label: "魔女脉冲 / 荆棘（ZL）", labelEn: "Witch Pulse / Thorns (ZL)", group: "Cereza" },
  { id: "STICK_L", label: "按下左摇杆（L3）", labelEn: "Press left stick (L3)", group: "Cereza" },
  { id: "ZR", label: "Cheshire 攻击（ZR）", labelEn: "Cheshire attack (ZR)", group: "Cheshire" },
  { id: "R", label: "元素技能（R）", labelEn: "Elemental skill (R)", group: "Cheshire" },
  { id: "STICK_R", label: "按下右摇杆（R3）", labelEn: "Press right stick (R3)", group: "Cheshire" },
  { id: "A", label: "确认 / A", labelEn: "Confirm / A", group: "通用与系统" },
  { id: "B", label: "取消 / B", labelEn: "Cancel / B", group: "通用与系统" },
  { id: "X", label: "动作 / X", labelEn: "Action / X", group: "通用与系统" },
  { id: "Y", label: "动作 / Y", labelEn: "Action / Y", group: "通用与系统" },
  { id: "PLUS", label: "暂停（Plus）", labelEn: "Pause (Plus)", group: "通用与系统" },
  { id: "MINUS", label: "绘本 / 地图（Minus）", labelEn: "Storybook / Map (Minus)", group: "通用与系统" },
  { id: "UP", label: "十字键上", labelEn: "D-pad up", group: "通用与系统" },
  { id: "DOWN", label: "十字键下", labelEn: "D-pad down", group: "通用与系统" },
  { id: "LEFT", label: "十字键左", labelEn: "D-pad left", group: "通用与系统" },
  { id: "RIGHT", label: "十字键右", labelEn: "D-pad right", group: "通用与系统" },
];

export const GAMEPAD_CONTROLS: { id: GamepadControl; label: string; labelEn: string }[] = [
  { id: "south", label: "下方面键（Xbox A）", labelEn: "Bottom face button (Xbox A)" },
  { id: "east", label: "右侧面键（Xbox B）", labelEn: "Right face button (Xbox B)" },
  { id: "west", label: "左侧面键（Xbox X）", labelEn: "Left face button (Xbox X)" },
  { id: "north", label: "上方面键（Xbox Y）", labelEn: "Top face button (Xbox Y)" },
  { id: "lb", label: "LB", labelEn: "LB" },
  { id: "rb", label: "RB", labelEn: "RB" },
  { id: "lt", label: "LT", labelEn: "LT" },
  { id: "rt", label: "RT", labelEn: "RT" },
  { id: "ls", label: "左摇杆按下（L3）", labelEn: "Left stick press (L3)" },
  { id: "rs", label: "右摇杆按下（R3）", labelEn: "Right stick press (R3)" },
  { id: "back", label: "Back / View", labelEn: "Back / View" },
  { id: "start", label: "Start / Menu", labelEn: "Start / Menu" },
  { id: "up", label: "十字键上", labelEn: "D-pad up" },
  { id: "down", label: "十字键下", labelEn: "D-pad down" },
  { id: "left", label: "十字键左", labelEn: "D-pad left" },
  { id: "right", label: "十字键右", labelEn: "D-pad right" },
];

const KEYBOARD_DEFAULTS: Record<KeyboardAction, [string, string]> = {
  A: ["Space", "Enter"],
  B: ["Backspace", "KeyV"],
  X: ["KeyR", "Mouse4"],
  Y: ["KeyF", "Mouse5"],
  STICK_L: ["KeyC", ""],
  STICK_R: ["Mouse3", "KeyH"],
  L: ["KeyQ", ""],
  R: ["Mouse2", "KeyU"],
  ZL: ["ShiftLeft", "KeyE"],
  ZR: ["Mouse1", "KeyO"],
  PLUS: ["Escape", ""],
  MINUS: ["Tab", ""],
  LEFT: ["ArrowLeft", "Digit1"],
  UP: ["ArrowUp", "Digit2"],
  RIGHT: ["ArrowRight", "Digit3"],
  DOWN: ["ArrowDown", "Digit4"],
  LSTICK_LEFT: ["KeyA", ""],
  LSTICK_UP: ["KeyW", ""],
  LSTICK_RIGHT: ["KeyD", ""],
  LSTICK_DOWN: ["KeyS", ""],
  RSTICK_LEFT: ["KeyJ", ""],
  RSTICK_UP: ["KeyI", ""],
  RSTICK_RIGHT: ["KeyL", ""],
  RSTICK_DOWN: ["KeyK", ""],
  WALK: ["ControlLeft", ""],
};

const CONTROLLER_DEFAULTS: Record<GamepadAction, GamepadControl> = {
  A: "east",
  B: "south",
  X: "north",
  Y: "west",
  STICK_L: "ls",
  STICK_R: "rs",
  L: "lb",
  R: "rb",
  ZL: "lt",
  ZR: "rt",
  PLUS: "start",
  MINUS: "back",
  LEFT: "left",
  UP: "up",
  RIGHT: "right",
  DOWN: "down",
};

const EXTRA_KEY_TOKENS = [
  "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12",
  "ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown", "Enter", "Escape", "Backspace", "Tab", "Space",
  "CapsLock", "Insert", "Delete", "Home", "End", "PageUp", "PageDown",
  "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight",
  "Backquote", "Minus", "Equal", "BracketLeft", "BracketRight", "Backslash", "Semicolon", "Quote",
  "Comma", "Period", "Slash",
  "Numpad0", "Numpad1", "Numpad2", "Numpad3", "Numpad4", "Numpad5", "Numpad6", "Numpad7", "Numpad8", "Numpad9",
  "NumpadAdd", "NumpadSubtract", "NumpadMultiply", "NumpadDivide", "NumpadDecimal", "NumpadEnter",
  "Mouse1", "Mouse2", "Mouse3", "Mouse4", "Mouse5",
];

export const SUPPORTED_KEY_TOKENS = new Set<string>([
  ...Array.from({ length: 26 }, (_, index) => `Key${String.fromCharCode(65 + index)}`),
  ...Array.from({ length: 10 }, (_, index) => `Digit${index}`),
  ...EXTRA_KEY_TOKENS,
]);

export function createDefaultInputProfile(): InputProfile {
  const keyboard = {} as Record<KeyboardAction, [string, string]>;
  for (const action of KEYBOARD_ACTIONS) keyboard[action.id] = [...KEYBOARD_DEFAULTS[action.id]] as [string, string];
  return { keyboard, controller: { ...CONTROLLER_DEFAULTS }, rumbleMode: "boost" };
}

export function cloneInputProfile(profile: InputProfile): InputProfile {
  const next = createDefaultInputProfile();
  for (const action of KEYBOARD_ACTIONS) next.keyboard[action.id] = [...profile.keyboard[action.id]] as [string, string];
  for (const action of GAMEPAD_ACTIONS) next.controller[action.id] = profile.controller[action.id];
  next.rumbleMode = profile.rumbleMode;
  return next;
}

export function normalizeInputProfile(raw: unknown): InputProfile {
  const next = createDefaultInputProfile();
  if (!raw || typeof raw !== "object") return next;
  const source = raw as { keyboard?: Record<string, unknown>; controller?: Record<string, unknown> };
  for (const action of KEYBOARD_ACTIONS) {
    const value = source.keyboard?.[action.id];
    if (!Array.isArray(value)) continue;
    const [first, second] = value;
    next.keyboard[action.id] = [
      typeof first === "string" && SUPPORTED_KEY_TOKENS.has(first) ? first : "",
      typeof second === "string" && SUPPORTED_KEY_TOKENS.has(second) ? second : "",
    ];
  }
  const controls = new Set(GAMEPAD_CONTROLS.map((item) => item.id));
  for (const action of GAMEPAD_ACTIONS) {
    const value = source.controller?.[action.id];
    if (value === null) next.controller[action.id] = null;
    else if (typeof value === "string" && controls.has(value as GamepadControl)) {
      next.controller[action.id] = value as GamepadControl;
    }
  }
  if (source && typeof (raw as { rumbleMode?: unknown }).rumbleMode === "string") {
    const mode = (raw as { rumbleMode: string }).rumbleMode;
    if (mode === "off" || mode === "standard" || mode === "boost") next.rumbleMode = mode;
  }
  return next;
}

/** Book-style two-slot keyboard assignment: same-row tokens swap, other slots release conflicts. */
export function assignKeyboardBinding(
  profile: InputProfile,
  action: KeyboardAction,
  slot: 0 | 1,
  token: string,
): InputProfile {
  const next = cloneInputProfile(profile);
  const row = next.keyboard[action] as [string, string];
  const old = row[slot];
  const sameRow = row[slot === 0 ? 1 : 0];
  if (sameRow === token) {
    row[slot === 0 ? 1 : 0] = old;
    row[slot] = token;
    return next;
  }
  for (const other of KEYBOARD_ACTIONS) {
    const binding = next.keyboard[other.id];
    if (other.id !== action && binding[0] === token) binding[0] = "";
    if (other.id !== action && binding[1] === token) binding[1] = "";
  }
  row[slot] = token;
  return next;
}

export function clearKeyboardBinding(profile: InputProfile, action: KeyboardAction, slot: 0 | 1): InputProfile {
  const next = cloneInputProfile(profile);
  const row = next.keyboard[action];
  if (slot === 0) {
    row[0] = row[1];
    row[1] = "";
  } else {
    row[1] = "";
  }
  return next;
}

/** Book-style gamepad assignment: taking an occupied physical button swaps the two actions. */
export function assignGamepadControl(
  profile: InputProfile,
  action: GamepadAction,
  control: GamepadControl,
): InputProfile {
  const next = cloneInputProfile(profile);
  const old = next.controller[action];
  const owner = GAMEPAD_ACTIONS.find((item) => item.id !== action && next.controller[item.id] === control);
  if (owner) next.controller[owner.id] = old;
  next.controller[action] = control;
  return next;
}

export function clearGamepadControl(profile: InputProfile, action: GamepadAction): InputProfile {
  const next = cloneInputProfile(profile);
  next.controller[action] = null;
  return next;
}

export function keyLabel(token: string, language: "zh" | "en" = "zh"): string {
  if (!token) return language === "en" ? "Unbound" : "未绑定";
  if (token.startsWith("Key") && token.length === 4) return token.slice(3);
  if (token.startsWith("Digit") && token.length === 6) return token.slice(5);
  if (language === "en") {
    const english: Record<string, string> = {
      Mouse1: "Left mouse",
      Mouse2: "Right mouse",
      Mouse3: "Middle mouse",
      Mouse4: "Mouse side 4",
      Mouse5: "Mouse side 5",
      NumpadAdd: "Numpad +",
      NumpadSubtract: "Numpad -",
      NumpadMultiply: "Numpad *",
      NumpadDivide: "Numpad /",
      NumpadDecimal: "Numpad .",
      NumpadEnter: "Numpad Enter",
    };
    if (english[token]) return english[token];
    if (token.startsWith("Numpad")) return `Numpad ${token.slice(6)}`;
  }
  const labels: Record<string, string> = {
    ArrowLeft: "←",
    ArrowUp: "↑",
    ArrowRight: "→",
    ArrowDown: "↓",
    Enter: "Enter",
    Escape: "Esc",
    Backspace: "Backspace",
    Tab: "Tab",
    Space: "Space",
    ShiftLeft: "L Shift",
    ShiftRight: "R Shift",
    ControlLeft: "L Ctrl",
    ControlRight: "R Ctrl",
    AltLeft: "L Alt",
    AltRight: "R Alt",
    Mouse1: "鼠标左键",
    Mouse2: "鼠标右键",
    Mouse3: "鼠标中键",
    Mouse4: "鼠标侧4",
    Mouse5: "鼠标侧5",
    NumpadAdd: "小键盘 +",
    NumpadSubtract: "小键盘 -",
    NumpadMultiply: "小键盘 *",
    NumpadDivide: "小键盘 /",
    NumpadDecimal: "小键盘 .",
    NumpadEnter: "小键盘 Enter",
  };
  if (labels[token]) return labels[token];
  if (token.startsWith("Numpad")) return `小键盘 ${token.slice(6)}`;
  return token;
}

export function gamepadControlLabel(control: GamepadControl | null, language: "zh" | "en" = "zh"): string {
  if (!control) return language === "en" ? "Unbound" : "未绑定";
  const item = GAMEPAD_CONTROLS.find((entry) => entry.id === control);
  return (language === "en" ? item?.labelEn : item?.label) ?? control;
}

export function gamepadControlForButtonIndex(index: number): GamepadControl | null {
  const controls: GamepadControl[] = [
    "south", "east", "west", "north", "lb", "rb", "lt", "rt", "back", "start", "ls", "rs",
    "up", "down", "left", "right",
  ];
  return controls[index] ?? null;
}

export function mouseTokenForEventButton(button: number): string | null {
  switch (button) {
    case 0:
      return "Mouse1";
    case 1:
      return "Mouse3";
    case 2:
      return "Mouse2";
    case 3:
      return "Mouse4";
    case 4:
      return "Mouse5";
    default:
      return null;
  }
}
