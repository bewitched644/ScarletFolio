import { motion } from "motion/react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { localizeBackendText, localizeError } from "../backendText";
import { useLauncherStore } from "../store/launcher";
import { useCopy, useLanguage } from "../useCopy";
import { Icon } from "./Icon";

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
  const language = useLanguage();
  const copy = useCopy();
  const text = copy.setup;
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
      setLocalError(localizeError(error, language));
    } finally {
      setPicking(null);
    }
  };

  const begin = async () => {
    setLocalError(null);
    if (!source) {
      setLocalError(text.chooseMissing);
      return;
    }
    try {
      await start(source, keys);
    } catch (error) {
      setLocalError(localizeError(error, language));
    }
  };

  return (
    <main className="fresh-main setup-main" aria-label={text.setupLabel}>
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
            {text.artTitle[0]}
            <br />
            {text.artTitle[1]}
          </h1>
          <p>{text.artText}</p>
        </div>
        <span className="art-scene__credit">Original storybook studio · ScarletFolio</span>
      </section>

      <aside className="nav-panel setup-panel">
        <div className="setup-panel__inner">
          <header className="setup-heading">
            <span className="setup-heading__eyebrow">First page · once only</span>
            <h2>{complete ? text.headingComplete : text.headingFirst}</h2>
            <p>{complete ? text.textComplete : text.textFirst}</p>
          </header>

          {complete ? (
            <motion.div
              className="setup-complete"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <div className="setup-complete__seal">✓</div>
              <b>{text.completeTitle}</b>
              <span>{text.completeText(formatMegabytes(status?.codeBytes ?? 0))}</span>
              <button type="button" className="setup-primary" onClick={finish}>
                <Icon name="play" size={16} />
                {text.openStory}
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
                  <span>{text.runningTitle}</span>
                  <b>{status?.detail ? localizeBackendText(status.detail, language) : text.wakingCompiler}</b>
                  <small>
                    {status?.blocksTotal
                      ? text.blocks(status.blocksDone, status.blocksTotal, Math.round((status.elapsedMs ?? 0) / 1000))
                      : text.elapsed(Math.round((status?.elapsedMs ?? 0) / 1000))}
                  </small>
                </div>
              </div>
              <div className="setup-progress-bar">
                <motion.span
                  animate={{ width: `${Math.max(2, percent)}%` }}
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 24 }}
                />
              </div>
              <p className="setup-keep-open">{text.keepOpen}</p>
              <button type="button" className="setup-cancel" onClick={() => void cancel()}>
                {text.stopForNow}
              </button>
            </div>
          ) : (
            <>
              {status?.reason && (
                <div className={`setup-reason ${status.canRebuild ? "is-repair" : ""}`}>
                  <Icon name={status.canRebuild ? "refresh" : "leaf"} size={15} />
                  <span>{status.canRebuild ? `${localizeBackendText(status.reason, language)}${language === "en" ? " " : "。"}${text.rebuildHint}` : localizeBackendText(status.reason, language)}</span>
                </div>
              )}

              <div className="setup-picker">
                <div className="setup-picker__label">
                  <span>1</span>
                  <div>
                    <b>{text.gameLabel}</b>
                    <small>{text.gameHelp}</small>
                  </div>
                </div>
                {source ? (
                  <div className="setup-selection">
                    <Icon name={status?.sourceKind === "directory" ? "folder" : "bookmark"} size={17} />
                    <div>
                      <b>{baseName(source)}</b>
                      <small>{source}</small>
                    </div>
                    <button type="button" onClick={() => setSource("")}>{text.change}</button>
                  </div>
                ) : (
                  <div className="setup-source-actions">
                    <button type="button" disabled={picking !== null} onClick={() => void choose("game-file")}>
                      <Icon name="bookmark" size={15} />
                      {text.chooseFile}
                    </button>
                    <button type="button" disabled={picking !== null} onClick={() => void choose("game-folder")}>
                      <Icon name="folder" size={15} />
                      {text.chooseFolder}
                    </button>
                  </div>
                )}
              </div>

              <div className="setup-picker setup-picker--keys">
                <div className="setup-picker__label">
                  <span>2</span>
                  <div>
                    <b>{text.keysLabel}</b>
                    <small>{text.keysHelp}</small>
                  </div>
                </div>
                {keys ? (
                  <div className="setup-selection setup-selection--keys">
                    <Icon name="shield" size={16} />
                    <div>
                      <b>{baseName(keys)}</b>
                      <small>{keys}</small>
                    </div>
                    <button type="button" onClick={() => setKeys("")}>{text.remove}</button>
                  </div>
                ) : (
                  <button type="button" className="setup-keys-button" disabled={picking !== null} onClick={() => void choose("keys-file")}>
                    <Icon name="shield" size={14} />
                    {text.chooseKeys}
                  </button>
                )}
              </div>

              <div className="setup-step-ribbon" aria-hidden="true">
                {text.steps.map((step, index) => (
                  <div key={step.label} className={index === 0 && source ? "is-ready" : ""}>
                    <span>{index + 1}</span>
                    <b>{step.label}</b>
                    <small>{step.sub}</small>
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
                {status?.canRebuild ? text.repair : busy ? text.openingCompiler : text.begin}
              </button>
              <p className="setup-fineprint">{text.fineprint}</p>
            </>
          )}
        </div>
      </aside>
    </main>
  );
}
