import { ChannelTitle } from "../broadcast/Channel";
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

export function DraftSeriesOverview({ series, onDisband, onNextMatch, onEnterArena, arenaIssue, resultId, onContinue, onNewDraft, onRegister, registrationStarted, onExit, roster }: {
  onExit: () => void; series: LockedSeries; onDisband: () => void; onNextMatch?: () => void; onEnterArena?: () => void; arenaIssue?: boolean;
  resultId: string | null; onContinue: () => void; onNewDraft: () => void;
  onRegister?: () => void; registrationStarted?: boolean; roster?: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  const [desk, setDesk] = useState(false);
  const closeDesk = useCallback(() => setDesk(false), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const preMatch = !!onEnterArena;
  const result = resultBroadcast(series, resultId);
  const outcome = result === "victory" ? "Victory" : result === "defeat" ? "Defeat" : result === "draw" ? "Draw" : undefined;
  const matchNumber = series.history.length + (preMatch ? 1 : 0);
  const qualified = series.status === "qualified";
  const eliminated = series.status === "disbanded";
  const title = qualified ? "Professional berth earned" : eliminated ? "Eliminated" : preMatch ? `Match ${matchNumber}` : outcome ?? "Qualifying";
  const needed = DRAFT_SERIES_TARGET.victories - series.victories;
  const latest = series.history.at(-1);
  const commentary = seriesCommentary(series, preMatch, resultId);
  useEffect(() => {
    if (!desk) heading.current?.focus({ preventScroll: true });
  }, [desk, result, title]);

  if (desk && commentary) return <SceneGate name={roster ? "desk" : "ceremony"} onExit={closeDesk}>
    <SeriesDesk portraits={!!roster} script={commentary} onClose={closeDesk} />
  </SceneGate>;

  return (
    <section className="draft-series-overview series-broadcast" aria-label="Qualifying record"
      data-tone={qualified ? "qualified" : eliminated ? "eliminated" : result ?? (preMatch ? "prematch" : "series")}>
      {roster && <header className="recruitment-bar road-mast">
        <button type="button" onClick={onExit} aria-label="Main menu">Menu</button>
        <div className="draft-mast"><ChannelTitle road /></div>
        {!preMatch && !result && !eliminated && !confirming &&
          <button type="button" onClick={() => setConfirming(true)}>Disband team</button>}
      </header>}
      {roster && <div className="series-entrance" aria-hidden="true">
        <div className="arena-gate"><i /><i /></div>
      </div>}
      <div className="series-record">
        <header className={roster && !result && !preMatch && !eliminated ? "sr-only" : "series-broadcast-mast"}>
          {outcome ? <p>Match {matchNumber}{qualified || eliminated ? ` · ${outcome}` : " · Final"}</p> :
            preMatch ? <p>Up next</p> : qualified && <p>Qualifying</p>}
          <h2 ref={heading} tabIndex={-1}>{title}</h2>
        </header>
        <dl className="draft-series-score">
          <RecordLights label="Victories" count={series.victories} limit={DRAFT_SERIES_TARGET.victories} latest={result === "victory"} kind="win" />
          <RecordLights label="Defeats" count={series.defeats} limit={DRAFT_SERIES_TARGET.defeats} latest={result === "defeat"} kind="loss" />
          {series.draws > 0 && <div className="series-draws"><dt>Draws</dt><dd>{series.draws}</dd></div>}
        </dl>
        <p className="series-stakes">{qualified ? (series.draft.rules === "foundations" ? "Roster collected · Register to sign an Elite" : "Roster added to My Collection") : eliminated ? "Team disbanded" :
          `${needed === 1 ? "1 win" : `${needed} wins`} to qualify${series.defeats === DRAFT_SERIES_TARGET.defeats - 1 ? " · One loss left" : ""}`}</p>
        {roster && latest && !result && <p className="road-last" data-result={latest.result}>Last match <strong>{latest.result}</strong></p>}
      </div>
      {confirming ? (
        <div role="group" aria-label="Confirm disbandment">
          <p>Disband this team and end Qualifying?</p>
          <div className="draft-series-confirm">
            <button type="button" autoFocus onClick={() => setConfirming(false)}>Keep team</button>
            <button type="button" onClick={onDisband}>Disband team</button>
          </div>
        </div>
      ) : (
        <div className="draft-series-buttons">
          {qualified && onRegister ? <button className="series-primary qualify-register" type="button" onClick={onRegister}>
            {registrationStarted ? "Resume Registration" : "Register Team"}
          </button> : preMatch ? <button className="arcade primary complete-enter" type="button" onClick={onEnterArena}><span>Enter Arena</span></button> :
            result ? <button className="arcade primary complete-enter" type="button" onClick={onContinue}><span>Continue</span></button> :
              eliminated ? <button className="arcade primary complete-enter" type="button" onClick={onNewDraft}><span>Draft New Team</span></button> :
                !qualified && <button className="arcade primary complete-enter" type="button" onClick={onNextMatch} disabled={!onNextMatch || arenaIssue}
                  aria-describedby={arenaIssue ? "draft-series-match-status" : undefined}>
                  <span>{series.currentMatch ? "Resume Match" : "Next Match"}</span>
                </button>}
          {arenaIssue && <p id="draft-series-match-status" role="status">The saved match cannot be restored. Disbanding ends Qualifying and keeps your teams and collection.</p>}
          {qualified && result && onRegister && <button className="series-secondary" type="button" onClick={onContinue}>Continue</button>}
          {commentary && <button className="series-secondary" type="button" onClick={() => setDesk(true)}>{qualified ? "Qualification broadcast" : "From the desk"}</button>}
        </div>
      )}
      {roster}
    </section>
  );
}
