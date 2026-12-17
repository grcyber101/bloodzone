import { Fireworks, useQualificationShow } from "./QualificationShow";
import type { DraftNightSession } from "./draftNightSession";
import { ChannelTitle, type ChannelCue } from "../broadcast/Channel";
import { observeVisibility } from "../sceneVisibility";
import { SceneGate } from "../SceneReady";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DRAFT_SERIES_TARGET } from "../../engine/draftSeries";
import { BroadcastDialogue } from "../broadcast/BroadcastDialogue";
import type { DialogueSequence } from "../broadcast/dialogue";
import { useBroadcastDialogue } from "../broadcast/useBroadcastDialogue";
import { resultBroadcast, seriesCommentary, type LockedSeries } from "./seriesBroadcast";
import "./seriesBroadcast.css";

function RecordLights({ label, count, limit, latest, kind }: {
  label: string; count: number; limit: number; latest: boolean; kind: "win" | "loss";
}) {
  return <div className="series-record-track" data-kind={kind}>
    <dt>{label}</dt>
    <dd>
      <span className="series-record-total">{count}<span> / {limit}</span></span>
      <span className="series-lights" aria-hidden="true">
        {Array.from({ length: limit }, (_, index) => <i key={index}
          data-lit={index < count} data-latest={latest && index === count - 1} />)}
      </span>
    </dd>
  </div>;
}

function SeriesDesk({ script, onClose, portraits }: { portraits: boolean; script: DialogueSequence; onClose: () => void }) {
  const dialogue = useBroadcastDialogue();
  const { start } = dialogue;
  useEffect(() => { start(script, onClose); }, [script, start, onClose]);
  return <section className="broadcast-studio draft-desk" aria-label="Qualifying studio">
    <BroadcastDialogue {...dialogue} portraits={portraits} />
  </section>;
}

export function DisbandButton({ onDisband }: { onDisband: () => void }) {
  return <ConfirmAction labels={["Disband team", "Really disband?", "Confirm"]} onConfirm={onDisband} />;
}

export function ConfirmAction({ labels, onConfirm, className = "disband-team", disabled }: {
  labels: readonly [ReactNode, ReactNode, ReactNode?]; onConfirm: () => void;
  className?: string; disabled?: boolean;
}) {
  const [step, setStep] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const previous = useRef(-Infinity);
  useEffect(() => {
    if (!step) return;
    const reset = () => setStep(0);
    const outside = (event: Event) => {
      if (!button.current?.contains(event.target as Node)) reset();
    };
    const unsubscribe = observeVisibility(reset);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    window.addEventListener("blur", reset);
    return () => {
      unsubscribe();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      window.removeEventListener("blur", reset);
    };
  }, [step]);

  return <button type="button" ref={button} className={className} data-step={step} disabled={disabled}
    aria-live="polite" aria-atomic="true"
    onKeyDown={event => {
      if (event.key === "Escape" && step) { event.stopPropagation(); setStep(0); }
      if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
    }}
    onClick={() => {
      // Require a quiet interval between presses, even during a burst of taps.
      const now = performance.now();
      const elapsed = now - previous.current;
      previous.current = now;
      if (step && elapsed < 400) return;
      if (step < labels.length - 1) setStep(step + 1);
      else {
        setStep(0);
        onConfirm();
      }
    }}>
    {labels[step]}
  </button>;
}

export function DraftSeriesOverview({ series, onDisband, onNextMatch, arenaIssue, resultId, onContinue, onNewDraft, onRegister, session, onCue, onExit, roster }: {
  onExit: () => void; series: LockedSeries; onDisband: () => void; onNextMatch?: () => void; arenaIssue?: boolean;
  resultId: string | null; onContinue: () => void; onNewDraft: () => void;
  onRegister?: () => void; session: DraftNightSession; onCue?: ChannelCue; roster: ReactNode;
}) {
  const [desk, setDesk] = useState(false);
  const closeDesk = useCallback(() => setDesk(false), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = resultBroadcast(series, resultId);
  const outcome = result === "victory" ? "Victory" : result === "defeat" ? "Defeat" : result === "draw" ? "Draw" : undefined;
  const matchNumber = series.history.length;
  const playing = useQualificationShow(series, session, onCue);
  const qualified = series.status === "qualified";
  const eliminated = series.status === "disbanded";
  const title = qualified ? "Team has qualified" : eliminated ? "Eliminated" : outcome ?? "Qualifying";
  const needed = DRAFT_SERIES_TARGET.victories - series.victories;
  const latest = series.history.at(-1);
  const commentary = eliminated && seriesCommentary(series);
  useEffect(() => {
    if (!desk) heading.current?.focus({ preventScroll: true });
  }, [desk, result, title]);

  if (desk && commentary) return <SceneGate name="desk" onExit={closeDesk}>
    <SeriesDesk portraits script={commentary} onClose={closeDesk} />
  </SceneGate>;

  return (
    <section className="draft-series-overview series-broadcast" aria-label="Qualifying record"
      data-show={qualified ? playing ? "opening" : "settled" : undefined}
      data-tone={qualified ? "qualified" : eliminated ? "eliminated" : result ?? "series"}>
      <header className="recruitment-bar road-mast">
        <button type="button" onClick={onExit} aria-label="Main menu">Menu</button>
        <div className="draft-mast"><ChannelTitle road qualified={qualified} /></div>
        {(qualified || (!result && !eliminated)) && <DisbandButton onDisband={onDisband} />}
      </header>
      <div className="series-entrance" aria-hidden="true">
        {qualified && <Fireworks playing={playing} />}
        <div className="arena-gate"><i /><i /></div>
      </div>
      <div className="series-record">
        <header className={qualified || (!result && !eliminated) ? "sr-only" : "series-broadcast-mast"}>
          {outcome ? <p>Match {matchNumber}{qualified || eliminated ? ` · ${outcome}` : " · Final"}</p> :
            qualified && <p>Qualifying</p>}
          <h2 ref={heading} tabIndex={-1}>{title}</h2>
        </header>
        <dl className="draft-series-score">
          <RecordLights label="Victories" count={series.victories} limit={DRAFT_SERIES_TARGET.victories} latest={qualified ? playing : result === "victory"} kind="win" />
          <RecordLights label="Defeats" count={series.defeats} limit={DRAFT_SERIES_TARGET.defeats} latest={result === "defeat"} kind="loss" />
          {series.draws > 0 && <div className="series-draws"><dt>Draws</dt><dd>{series.draws}</dd></div>}
        </dl>
        <p className="series-stakes">{qualified ? title : eliminated ? "Team disbanded" :
          `${needed === 1 ? "1 win" : `${needed} wins`} to qualify${series.defeats === DRAFT_SERIES_TARGET.defeats - 1 ? " · One loss left" : ""}`}</p>
        {!qualified && latest && !result && <p className="road-last" data-result={latest.result}>Last match <strong>{latest.result}</strong></p>}
      </div>
      <div className="draft-series-buttons">
        {qualified && onRegister ? <button className="arcade primary complete-enter" type="button" onClick={onRegister}>
          <span>Register this team!</span>
          <i className="draft-sparkle" aria-hidden="true" />
        </button> : result ? <button className="arcade primary complete-enter" type="button" onClick={onContinue}><span>Continue</span></button> :
            eliminated ? <button className="arcade primary complete-enter" type="button" onClick={onNewDraft}><span>Draft New Team</span></button> :
              !qualified && <button className="arcade primary complete-enter" type="button" onClick={onNextMatch} disabled={!onNextMatch || arenaIssue}
                aria-describedby={arenaIssue ? "draft-series-match-status" : undefined}>
                <span>{series.currentMatch ? "Resume Match" : "Next Match"}</span>
              </button>}
        {arenaIssue && <p id="draft-series-match-status" role="status">The saved match cannot be restored. Disbanding ends Qualifying and keeps your professional teams.</p>}
        {commentary && <button className="series-secondary" type="button" onClick={() => setDesk(true)}>From the desk</button>}
      </div>
      {roster}
    </section>
  );
}
