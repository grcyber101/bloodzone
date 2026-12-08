import { useState } from "react";
import { DRAFT_SERIES_TARGET, type DraftSeries } from "../../engine/draftSeries";

type LockedSeries = Exclude<DraftSeries, { status: "drafting" }>;

export function DraftSeriesOverview({ series, onDisband, onNextMatch, arenaIssue, resultId, onContinue, onNewDraft }: {
  series: LockedSeries; onDisband: () => void; onNextMatch?: () => void; arenaIssue?: boolean;
  resultId: string | null; onContinue: () => void; onNewDraft: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const last = series.history.at(-1);
  const result = last?.id === resultId ? last.result : undefined;
  return (
    <section className="draft-series-overview" aria-label="Series record">
      {result && <h2>{result === "victory" ? "Victory" : result === "defeat" ? "Defeat" : "Draw"}</h2>}
      <dl className="draft-series-score">
        <div><dt>Victories</dt><dd>{series.victories}<span> / {DRAFT_SERIES_TARGET.victories}</span></dd></div>
        <div><dt>Defeats</dt><dd>{series.defeats}<span> / {DRAFT_SERIES_TARGET.defeats}</span></dd></div>
        {series.draws > 0 && <div><dt>Draws</dt><dd>{series.draws}</dd></div>}
      </dl>
      {result ? <button type="button" onClick={onContinue}>Continue to Draft Series</button> :
        series.status === "qualified" ? <p>Professionally qualified. Registration pending.</p> :
        series.status === "disbanded" ? <button type="button" onClick={onNewDraft}>New Draft</button> :
        confirming ? (
          <div role="group" aria-label="Confirm disbandment">
            <p>Disband this team and end its series?</p>
            <div className="draft-series-confirm">
              <button type="button" autoFocus onClick={() => setConfirming(false)}>Keep team</button>
              <button type="button" onClick={onDisband}>Disband team</button>
            </div>
          </div>
        ) : (
          <div className="draft-series-buttons">
            <button type="button" onClick={onNextMatch} disabled={!onNextMatch || arenaIssue}
              aria-describedby={arenaIssue ? "draft-series-match-status" : undefined}>
              {series.currentMatch ? "Resume Match" : "Next Match"}
            </button>
            {arenaIssue && <p id="draft-series-match-status" role="status">The saved arena cannot be restored. This fixture can’t be restarted.</p>}
            <button type="button" onClick={() => setConfirming(true)}>Disband team</button>
          </div>
        )}
    </section>
  );
}
