import { useEffect, useState } from "react";
import type { InputProfile } from "../inputBindings";
import { useCopy, useLanguage } from "../useCopy";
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
  | { kind: "keyboard"; action: KeyboardAction; slot: 0 | 1 }
  | { kind: "gamepad"; action: GamepadAction };

interface Props {
  profile: InputProfile;
  onChange: (profile: InputProfile) => void;
}

export function InputBindingsPanel({ profile, onChange }: Props) {
  const language = useLanguage();
  const copy = useCopy();
  const t = copy.bindings;
  const actionLabel = (id: KeyboardAction | GamepadAction): string => {
    const item = KEYBOARD_ACTIONS.find((entry) => entry.id === id) ?? GAMEPAD_ACTIONS.find((entry) => entry.id === id);
    return language === "en" ? item?.labelEn ?? id : item?.label ?? id;
  };
  const capturedName = (current: Capture): string =>
    current.kind === "keyboard"
      ? t.capturedKeyboard(actionLabel(current.action), current.slot === 0 ? t.primary : t.alternate)
      : actionLabel(current.action);
  const [device, setDevice] = useState<"keyboard" | "gamepad">(() =>
    new URLSearchParams(window.location.search).get("input") === "gamepad" ? "gamepad" : "keyboard",
  );
  const [capture, setCapture] = useState<Capture | null>(null);
  const [note, setNote] = useState(t.initialNote);
  const [confirmReset, setConfirmReset] = useState<"keyboard" | "gamepad" | null>(null);

  useEffect(() => {
    setNote(t.initialNote);
  }, [language, t.initialNote]);

  useEffect(() => {
    if (!capture || capture.kind !== "keyboard") return;
    const finish = (token: string) => {
      if (!SUPPORTED_KEY_TOKENS.has(token)) {
        setNote(t.unsupportedKey);
        return;
      }
      const next = assignKeyboardBinding(profile, capture.action, capture.slot, token);
      onChange(next);
      setNote(t.boundKey(actionLabel(capture.action), keyLabel(token, language)));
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
        setNote(t.cancelled);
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
  }, [capture, language, onChange, profile, t]);

  useEffect(() => {
    if (!capture || capture.kind !== "gamepad") return;
    if (!navigator.getGamepads) {
      setNote(t.gamepadUnsupported);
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
          setNote(t.boundGamepad(actionLabel(capture.action), gamepadControlLabel(control, language)));
          setCapture(null);
          return;
        }
        setNote(t.unrecognizedButton);
      }
      frame = requestAnimationFrame(poll);
    };
    frame = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(frame);
  }, [capture, language, onChange, profile, t]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(null), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const reset = (kind: "keyboard" | "gamepad") => {
    if (confirmReset !== kind) {
      setConfirmReset(kind);
      setNote(t.confirmReset);
      return;
    }
    const defaults = createDefaultInputProfile();
    onChange(kind === "keyboard" ? { ...profile, keyboard: defaults.keyboard } : { ...profile, controller: defaults.controller });
    setConfirmReset(null);
    setNote(kind === "keyboard" ? t.keyboardRestored : t.gamepadRestored);
  };

  const groups = [
    { id: "Cereza", label: t.groups.cereza },
    { id: "Cheshire", label: t.groups.cheshire },
    { id: "通用与系统", label: t.groups.system },
  ] as const;

  return (
    <div className="bindings-panel">
      <div className="bindings-toolbar">
        <div className="bindings-device" role="tablist" aria-label={t.deviceAria}>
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
            {t.keyboardTab}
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
            {t.gamepadTab}
          </button>
        </div>
        <span>{device === "keyboard" ? t.keyboardTip : t.gamepadTip}</span>
      </div>

      {capture ? (
        <div className={`binding-capture ${capture.kind === "gamepad" ? "is-gamepad" : ""}`} role="status">
          <div>
            <b>{t.captureTitle(capturedName(capture))}</b>
            <small>
              {capture.kind === "keyboard"
                ? t.keyboardCaptureHelp
                : t.gamepadCaptureHelp}
            </small>
          </div>
          <button
            type="button"
            data-capture-cancel
            onClick={() => {
              setCapture(null);
              setNote(t.cancelled);
            }}
          >
            {copy.common.cancel}
          </button>
        </div>
      ) : null}

      {device === "gamepad" ? (
        <div className="bindings-rumble">
          <div>
            <b>{t.rumble.title}</b>
            <small>{t.rumble.description}</small>
          </div>
          <div className="bindings-rumble__options" role="group" aria-label={t.rumble.aria}>
            {([
              ["off", t.rumble.off, t.rumble.offNote],
              ["standard", t.rumble.standard, t.rumble.standardNote],
              ["boost", t.rumble.boost, t.rumble.boostNote],
            ] as [RumbleMode, string, string][]).map(([mode, label, modeNote]) => (
              <button
                key={mode}
                type="button"
                className={profile.rumbleMode === mode ? "is-active" : ""}
                aria-pressed={profile.rumbleMode === mode}
                onClick={() => {
                  onChange({ ...profile, rumbleMode: mode });
                  setNote(modeNote);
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
            <section key={group.id} className="binding-group">
              <h4>{group.label}</h4>
              {KEYBOARD_ACTIONS.filter((item) => item.group === group.id).map((item) => {
                const bindings = profile.keyboard[item.id];
                const label = language === "en" ? item.labelEn : item.label;
                return (
                  <div key={item.id} className="binding-row">
                    <span title={label}>{label}</span>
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
                              title={token ? t.clickRebind(keyLabel(token, language)) : t.clickBind}
                              aria-label={slot === 0 ? t.primaryAria(label, keyLabel(token, language)) : t.alternateAria(label, keyLabel(token, language))}
                              onClick={() => {
                                setNote(t.waitingKeyboard(label, slot === 0 ? t.primary : t.alternate));
                                setCapture({ kind: "keyboard", action: item.id, slot });
                              }}
                            >
                              {isCapturing ? t.pressKey : token ? keyLabel(token, language) : "+"}
                            </button>
                            {token ? (
                              <button
                                type="button"
                                className="binding-clear"
                                aria-label={slot === 0 ? t.clearPrimaryAria(label) : t.clearAlternateAria(label)}
                                title={copy.common.clear}
                                onClick={() => {
                                  onChange(clearKeyboardBinding(profile, item.id, slot));
                                  setNote(t.clearedKeyboard(label));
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
            <section key={group.id} className="binding-group">
              <h4>{group.label}</h4>
              {GAMEPAD_ACTIONS.filter((item) => item.group === group.id).map((item) => {
                const control = profile.controller[item.id];
                const isCapturing = capture?.kind === "gamepad" && capture.action === item.id;
                const label = language === "en" ? item.labelEn : item.label;
                return (
                  <div key={item.id} className="binding-row">
                    <span title={label}>{label}</span>
                    <div className="binding-slots binding-slots--single">
                      <div className={`binding-slot-wrap binding-slot-wrap--wide ${control ? "has-value" : ""}`}>
                        <button
                          type="button"
                          className={`binding-slot binding-slot--wide ${isCapturing ? "is-capturing" : ""} ${
                            control ? "" : "is-empty"
                          }`}
                          title={control ? t.clickPadRebind(gamepadControlLabel(control, language)) : t.clickPadBind}
                          aria-label={t.padAria(label, gamepadControlLabel(control, language))}
                          onClick={() => {
                            setNote(t.waitingGamepad(label));
                            setCapture({ kind: "gamepad", action: item.id });
                          }}
                        >
                          {isCapturing ? t.pressPad : gamepadControlLabel(control, language)}
                        </button>
                        {control ? (
                          <button
                            type="button"
                            className="binding-clear"
                            aria-label={t.clearPadAria(label)}
                            title={copy.common.clear}
                            onClick={() => {
                              onChange(clearGamepadControl(profile, item.id));
                              setNote(t.clearedGamepad(label));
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
            ? t.confirmRestore
            : device === "keyboard"
              ? t.resetKeyboard
              : t.resetGamepad}
        </button>
        <small>{note}</small>
      </div>
    </div>
  );
}
