import { motion } from "motion/react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useLauncherStore } from "../store/launcher";
import { Icon } from "./Icon";

const STEPS = [
  { id: "choose", zh: "选好游戏文件", en: "Choose" },
  { id: "reading", zh: "读取并解包", en: "Unpack" },
  { id: "compiling", zh: "翻译游戏代码", en: "Compile" },
  { id: "binding", zh: "装订成书", en: "Bind" },
] as const;

function baseName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function phaseStep(phase: string): number {
  if (phase === "starting" || phase === "extracting") return 1;
  if (phase === "analysing" || phase === "compiling") return 2;
  if (phase === "ready") return 4;
  return 0;
}

export function SetupWizard({ reduceMotion }: { reduceMotion: boolean }) {
  const status = useLauncherStore((s) => s.setupStatus);
  const busy = useLauncherStore((s) => s.setupBusy);
  const refresh = useLauncherStore((s) => s.refreshSetupStatus);
  const pick = useLauncherStore((s) => s.pickSetupSource);
  const start = useLauncherStore((s) => s.startSetup);
  const cancel = useLauncherStore((s) => s.cancelSetup);
  const finish = useLauncherStore((s) => s.finishSetup);
  const [source, setSource] = useState("");
  const [keys, setKeys] = useState("");
  const [picking, setPicking] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), status?.running ? 400 : 1600);
    return () => window.clearInterval(timer);
  }, [refresh, status?.running]);

  useEffect(() => {
    if (status?.source) setSource((current) => current || status.source);
    if (status?.keys) setKeys((current) => current || status.keys);
  }, [status?.keys, status?.source]);

  const complete = Boolean(status?.complete);
  const running = Boolean(status?.running || busy);
  const percent = Math.max(0, Math.min(100, status?.percent ?? 0));
  const active = complete ? 4 : running ? phaseStep(status?.phase ?? "starting") : 0;
  const ringStyle = useMemo(
    () => ({ "--setup-progress": `${percent * 3.6}deg` }) as CSSProperties,
    [percent],
  );

  const choose = async (kind: "game-file" | "game-folder" | "keys-file") => {
    setLocalError(null);
    setPicking(kind);
    try {
      const path = await pick(kind);
      if (!path) return;
      if (kind === "keys-file") setKeys(path);
      else setSource(path);
    } catch (error) {
      setLocalError(String(error));
    } finally {
      setPicking(null);
    }
  };

  const begin = async () => {
    setLocalError(null);
    if (!source) {
      setLocalError("先选一个游戏文件，或一个已经解包的游戏目录。");
      return;
    }
    try {
      await start(source, keys);
    } catch (error) {
      setLocalError(String(error));
    }
  };

  return (
    <main className="fresh-main setup-main">
      <section className={`art-scene art-scene--setup ${reduceMotion ? "" : "is-alive"}`}>
        <div className="art-scene__wash art-scene__wash--one" aria-hidden="true" />
        <div className="art-scene__wash art-scene__wash--two" aria-hidden="true" />
        <span className="art-scene__chapter">
          <i /> 00 · First page
        </span>
        <div className="setup-art-card" aria-hidden="true">
          <div className="setup-art-card__cover">
            <span>SCARLET</span>
            <i />
            <b>ORIGINS</b>
            <small>the first edition</small>
          </div>
          <div className="setup-art-card__shadow" />
          <span className="setup-art-card__leaf">✦</span>
          <span className="setup-art-card__leaf">✧</span>
          <span className="setup-art-card__pin" />
        </div>
        <div className="setup-art-copy">
          <span>First page</span>
          <h1>
            第一次翻开前，
            <br />
            先把路铺好
          </h1>
          <p>选择你从自己的主机导出的游戏文件。解包、翻译游戏代码和装订模块，都只在本机完成一次。</p>
        </div>
        <span className="art-scene__credit">Original storybook studio · ScarletFolio</span>
      </section>

      <aside className="nav-panel setup-panel">
        <div className="setup-panel__inner">
          <header className="setup-heading">
            <span className="setup-heading__eyebrow">First page · once only</span>
            <h2>{complete ? "这本书装订好了" : "第一次翻开"}</h2>
            <p>{complete ? "以后会直接进入故事书菜单。" : "只需要完成一次。文件变动或产物损坏时，才会再次请你修补。"}</p>
          </header>

          {complete ? (
            <motion.div
              className="setup-complete"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <div className="setup-complete__seal">✓</div>
              <b>游戏代码已经装订完成</b>
              <span>共生成 {formatMegabytes(status?.codeBytes ?? 0)} 的本机代码模块。</span>
              <button type="button" className="setup-primary" onClick={finish}>
                <Icon name="play" size={16} />
                翻开故事
              </button>
            </motion.div>
          ) : running ? (
            <div className="setup-running">
              <div className="setup-running__top">
                <div className="setup-ring" style={ringStyle}>
                  <div>
                    <b>{percent}%</b>
                    <span>{status?.phase === "extracting" ? "UNPACK" : "BIND"}</span>
                  </div>
                </div>
                <div className="setup-running__copy">
                  <span>正在装订你的故事书</span>
                  <b>{status?.detail || "正在唤醒编译器…"}</b>
                  <small>
                    {status?.blocksTotal
                      ? `已完成 ${status.blocksDone} / ${status.blocksTotal} 段 · ${Math.round((status.elapsedMs ?? 0) / 1000)} 秒`
                      : `已用时 ${Math.round((status?.elapsedMs ?? 0) / 1000)} 秒`}
                  </small>
                </div>
              </div>
              <div className="setup-progress-bar">
                <motion.span
                  animate={{ width: `${Math.max(2, percent)}%` }}
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 24 }}
                />
              </div>
              <p className="setup-keep-open">编译期间请保持窗口打开。关上也不会丢失游戏或存档，下次会回到这里继续。</p>
              <button type="button" className="setup-cancel" onClick={() => void cancel()}>
                先停下来，稍后再继续
              </button>
            </div>
          ) : (
            <>
              {status?.reason && (
                <div className={`setup-reason ${status.canRebuild ? "is-repair" : ""}`}>
                  <Icon name={status.canRebuild ? "refresh" : "leaf"} size={15} />
                  <span>{status.canRebuild ? `${status.reason}。可以直接用原文件重新编译。` : status.reason}</span>
                </div>
              )}

              <div className="setup-picker">
                <div className="setup-picker__label">
                  <span>1</span>
                  <div>
                    <b>游戏文件</b>
                    <small>支持 XCI / NSP / XCZ / NSZ / NRO，或已经解包的目录</small>
                  </div>
                </div>
                {source ? (
                  <div className="setup-selection">
                    <Icon name={status?.sourceKind === "directory" ? "folder" : "bookmark"} size={17} />
                    <div>
                      <b>{baseName(source)}</b>
                      <small>{source}</small>
                    </div>
                    <button type="button" onClick={() => setSource("")}>更换</button>
                  </div>
                ) : (
                  <div className="setup-source-actions">
                    <button type="button" disabled={picking !== null} onClick={() => void choose("game-file")}>
                      <Icon name="bookmark" size={15} />
                      选择游戏文件
                    </button>
                    <button type="button" disabled={picking !== null} onClick={() => void choose("game-folder")}>
                      <Icon name="folder" size={15} />
                      选择解包目录
                    </button>
                  </div>
                )}
              </div>

              <div className="setup-picker setup-picker--keys">
                <div className="setup-picker__label">
                  <span>2</span>
                  <div>
                    <b>密钥文件</b>
                    <small>需要时选择 prod.keys；已有解包目录时可以跳过</small>
                  </div>
                </div>
                {keys ? (
                  <div className="setup-selection setup-selection--keys">
                    <Icon name="shield" size={16} />
                    <div>
                      <b>{baseName(keys)}</b>
                      <small>{keys}</small>
                    </div>
                    <button type="button" onClick={() => setKeys("")}>移除</button>
                  </div>
                ) : (
                  <button type="button" className="setup-keys-button" disabled={picking !== null} onClick={() => void choose("keys-file")}>
                    <Icon name="shield" size={14} />
                    选择 prod.keys（可选）
                  </button>
                )}
              </div>

              <div className="setup-step-ribbon" aria-hidden="true">
                {STEPS.map((step, index) => (
                  <div key={step.id} className={index === 0 && source ? "is-ready" : ""}>
                    <span>{index + 1}</span>
                    <b>{step.zh}</b>
                    <small>{step.en}</small>
                  </div>
                ))}
              </div>

              {localError && <p className="setup-error">{localError}</p>}

              <button
                type="button"
                className="setup-primary"
                disabled={!source || busy || picking !== null}
                onClick={() => void begin()}
              >
                <Icon name="quill" size={16} />
                {status?.canRebuild ? "修补并重新编译" : busy ? "正在翻开编译之书…" : "开始第一次装订"}
              </button>
              <p className="setup-fineprint">只读取你选择的本机文件；不会上传，不会覆盖用户存档，也不会把游戏内容打进分享包。</p>
            </>
          )}
        </div>
      </aside>
    </main>
  );
}
