import { useEffect, useState } from "react";
import type { InputProfile } from "../inputBindings";
import {
  GAMEPAD_ACTIONS,
  GAMEPAD_CONTROLS,
  KEYBOARD_ACTIONS,
  SUPPORTED_KEY_TOKENS,
  assignGamepadControl,
  assignKeyboardBinding,
  clearGamepadControl,
  clearKeyboardBinding,
  createDefaultInputProfile,
  gamepadControlForButtonIndex,
  gamepadControlLabel,
  keyLabel,
  mouseTokenForEventButton,
  type GamepadAction,
  type KeyboardAction,
  type RumbleMode,
} from "../inputBindings";

type Capture =
  | { kind: "keyboard"; action: KeyboardAction; slot: 0 | 1; label: string }
  | { kind: "gamepad"; action: GamepadAction; label: string };

interface Props {
  profile: InputProfile;
  onChange: (profile: InputProfile) => void;
}

function capturedName(capture: Capture): string {
  if (capture.kind === "keyboard") {
    const suffix = capture.slot === 0 ? "主键位" : "备用键位";
    return `${capture.label} · ${suffix}`;
  }
  return capture.label;
}

export function InputBindingsPanel({ profile, onChange }: Props) {
  const [device, setDevice] = useState<"keyboard" | "gamepad">(() =>
    new URLSearchParams(window.location.search).get("input") === "gamepad" ? "gamepad" : "keyboard",
  );
  const [capture, setCapture] = useState<Capture | null>(null);
  const [note, setNote] = useState("更改会写入本机配置，下次启动游戏时生效。");
  const [confirmReset, setConfirmReset] = useState<"keyboard" | "gamepad" | null>(null);

  useEffect(() => {
    if (!capture || capture.kind !== "keyboard") return;
    const finish = (token: string) => {
      if (!SUPPORTED_KEY_TOKENS.has(token)) {
        setNote("这个键暂不支持绑定，请换一个键盘键或鼠标键。");
        return;
      }
      const next = assignKeyboardBinding(profile, capture.action, capture.slot, token);
      onChange(next);
      setNote(`已把「${capture.label}」绑定为 ${keyLabel(token)}。`);
      setCapture(null);
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finish(event.code);
    };
    const mousedown = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-capture-cancel]")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setNote("已取消这次绑定。");
        setCapture(null);
        return;
      }
      const token = mouseTokenForEventButton(event.button);
      if (!token) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finish(token);
    };
    const contextmenu = (event: MouseEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", keydown, true);
    window.addEventListener("mousedown", mousedown, true);
    window.addEventListener("contextmenu", contextmenu, true);
    return () => {
      window.removeEventListener("keydown", keydown, true);
      window.removeEventListener("mousedown", mousedown, true);
      window.removeEventListener("contextmenu", contextmenu, true);
    };
  }, [capture, onChange, profile]);

  useEffect(() => {
    if (!capture || capture.kind !== "gamepad") return;
    if (!navigator.getGamepads) {
      setNote("当前 WebView 不支持读取手柄，请换用支持 Gamepad API 的环境。");
      return;
    }
    let frame = 0;
    let armed = false;
    const poll = () => {
      const pads = navigator.getGamepads();
      let pressedIndex = -1;
      let anyPressed = false;
      for (const pad of pads) {
        if (!pad?.connected) continue;
        for (let index = 0; index < pad.buttons.length; index += 1) {
          if (!pad.buttons[index]?.pressed) continue;
          anyPressed = true;
          if (pressedIndex < 0) pressedIndex = index;
        }
      }
      if (!anyPressed) armed = true;
      if (armed && pressedIndex >= 0) {
        const control = gamepadControlForButtonIndex(pressedIndex);
        if (control) {
          onChange(assignGamepadControl(profile, capture.action, control));
          setNote(`已把「${capture.label}」交给 ${gamepadControlLabel(control)}。`);
          setCapture(null);
          return;
        }
        setNote("识别到了按钮，但它不是可绑定的标准手柄键；请松开后重试。");
      }
      frame = requestAnimationFrame(poll);
    };
    frame = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(frame);
  }, [capture, onChange, profile]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(null), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const reset = (kind: "keyboard" | "gamepad") => {
    if (confirmReset !== kind) {
      setConfirmReset(kind);
      setNote("再按一次恢复默认，避免误触。");
      return;
    }
    const defaults = createDefaultInputProfile();
    onChange(kind === "keyboard" ? { ...profile, keyboard: defaults.keyboard } : { ...profile, controller: defaults.controller });
    setConfirmReset(null);
    setNote(kind === "keyboard" ? "已恢复 Storybook 键鼠默认键位。" : "已恢复手柄标准布局。");
  };

  const groups = ["Cereza", "Cheshire", "通用与系统"] as const;

  return (
    <div className="bindings-panel">
      <div className="bindings-toolbar">
        <div className="bindings-device" role="tablist" aria-label="按键设备">
          <button
            type="button"
            role="tab"
            aria-selected={device === "keyboard"}
            className={device === "keyboard" ? "is-active" : ""}
            onClick={() => {
              setDevice("keyboard");
              setCapture(null);
            }}
          >
            键鼠
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={device === "gamepad"}
            className={device === "gamepad" ? "is-active" : ""}
            onClick={() => {
              setDevice("gamepad");
              setCapture(null);
            }}
          >
            手柄
          </button>
        </div>
        <span>{device === "keyboard" ? "每项可设主键与备用键" : "可互换或清空任意按钮"}</span>
      </div>

      {capture ? (
        <div className={`binding-capture ${capture.kind === "gamepad" ? "is-gamepad" : ""}`} role="status">
          <div>
            <b>正在绑定：{capturedName(capture)}</b>
            <small>
              {capture.kind === "keyboard"
                ? "按下键盘按键或鼠标键；Esc 也可以绑定，请用右侧按钮取消。"
                : "按一下手柄按钮；若没有反应，先松开再按一次。"}
            </small>
          </div>
          <button
            type="button"
            data-capture-cancel
            onClick={() => {
              setCapture(null);
              setNote("已取消这次绑定。");
            }}
          >
            取消
          </button>
        </div>
      ) : null}

      {device === "gamepad" ? (
        <div className="bindings-rumble">
          <div>
            <b>手柄震动</b>
            <small>Xbox 双马达会弱化高频震动；增强会抬高低幅信号并按 200% 补偿，最大不超过满幅。</small>
          </div>
          <div className="bindings-rumble__options" role="group" aria-label="手柄震动强度">
            {([
              ["off", "关闭"],
              ["standard", "标准"],
              ["boost", "增强"],
            ] as [RumbleMode, string][]).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                className={profile.rumbleMode === mode ? "is-active" : ""}
                aria-pressed={profile.rumbleMode === mode}
                onClick={() => {
                  onChange({ ...profile, rumbleMode: mode });
                  setNote(mode === "off" ? "已关闭手柄震动。" : mode === "boost" ? "已启用低幅非线性补偿与 200% 震动增强。" : "已恢复游戏标准震动强度。");
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {device === "keyboard" ? (
        <div className="bindings-list">
          {groups.map((group) => (
            <section key={group} className="binding-group">
              <h4>{group}</h4>
              {KEYBOARD_ACTIONS.filter((item) => item.group === group).map((item) => {
                const bindings = profile.keyboard[item.id];
                return (
                  <div key={item.id} className="binding-row">
                    <span title={item.label}>{item.label}</span>
                    <div className="binding-slots">
                      {([0, 1] as const).map((slot) => {
                        const token = bindings[slot];
                        const isCapturing =
                          capture?.kind === "keyboard" && capture.action === item.id && capture.slot === slot;
                        return (
                          <div key={slot} className={`binding-slot-wrap ${token ? "has-value" : ""}`}>
                            <button
                              type="button"
                              className={`binding-slot ${isCapturing ? "is-capturing" : ""} ${token ? "" : "is-empty"}`}
                              title={token ? `${keyLabel(token)}；点击重新绑定` : "点击绑定"}
                              aria-label={`${item.label} ${slot === 0 ? "主键位" : "备用键位"}：${keyLabel(token)}`}
                              onClick={() => {
                                setNote(`等待为「${item.label}」按下新的${slot === 0 ? "主键位" : "备用键位"}。`);
                                setCapture({ kind: "keyboard", action: item.id, slot, label: item.label });
                              }}
                            >
                              {isCapturing ? "按键…" : token ? keyLabel(token) : "+"}
                            </button>
                            {token ? (
                              <button
                                type="button"
                                className="binding-clear"
                                aria-label={`清除 ${item.label} 的${slot === 0 ? "主键位" : "备用键位"}`}
                                title="清除"
                                onClick={() => {
                                  onChange(clearKeyboardBinding(profile, item.id, slot));
                                  setNote(`已清除「${item.label}」的绑定。`);
                                }}
                              >
                                ×
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      ) : (
        <div className="bindings-list bindings-list--gamepad">
          {groups.map((group) => (
            <section key={group} className="binding-group">
              <h4>{group}</h4>
              {GAMEPAD_ACTIONS.filter((item) => item.group === group).map((item) => {
                const control = profile.controller[item.id];
                const isCapturing = capture?.kind === "gamepad" && capture.action === item.id;
                return (
                  <div key={item.id} className="binding-row">
                    <span title={item.label}>{item.label}</span>
                    <div className="binding-slots binding-slots--single">
                      <div className={`binding-slot-wrap binding-slot-wrap--wide ${control ? "has-value" : ""}`}>
                        <button
                          type="button"
                          className={`binding-slot binding-slot--wide ${isCapturing ? "is-capturing" : ""} ${
                            control ? "" : "is-empty"
                          }`}
                          title={control ? `${gamepadControlLabel(control)}；点击重新绑定` : "点击后按手柄按钮"}
                          aria-label={`${item.label}：${gamepadControlLabel(control)}`}
                          onClick={() => {
                            setNote(`等待为「${item.label}」按下一个手柄按钮。`);
                            setCapture({ kind: "gamepad", action: item.id, label: item.label });
                          }}
                        >
                          {isCapturing ? "按手柄…" : gamepadControlLabel(control)}
                        </button>
                        {control ? (
                          <button
                            type="button"
                            className="binding-clear"
                            aria-label={`清除 ${item.label} 的手柄绑定`}
                            title="清除"
                            onClick={() => {
                              onChange(clearGamepadControl(profile, item.id));
                              setNote(`已解除「${item.label}」的手柄绑定。`);
                            }}
                          >
                            ×
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}

      <div className="bindings-footer">
        <button
          type="button"
          className={`binding-reset ${confirmReset === (device === "keyboard" ? "keyboard" : "gamepad") ? "is-confirming" : ""}`}
          onClick={() => reset(device === "keyboard" ? "keyboard" : "gamepad")}
        >
          {confirmReset === (device === "keyboard" ? "keyboard" : "gamepad")
            ? "再按一次确认恢复"
            : device === "keyboard"
              ? "恢复键鼠默认"
              : "恢复手柄默认"}
        </button>
        <small>{note}</small>
      </div>
    </div>
  );
}
