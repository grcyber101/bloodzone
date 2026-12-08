import { useState } from "react";
import { DRAFT_SERIES_TARGET, type DraftSeries } from "../../engine/draftSeries";

type LockedSeries = Extract<DraftSeries, { status: "active" | "qualified" }>;

export function DraftSeriesOverview({ series, onDisband }: { series: LockedSeries; onDisband: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section className="draft-series-overview" aria-label="Series record">
      <dl className="draft-series-score">
        <div><dt>Victories</dt><dd>{series.victories}<span> / {DRAFT_SERIES_TARGET.victories}</span></dd></div>
        <div><dt>Defeats</dt><dd>{series.defeats}<span> / {DRAFT_SERIES_TARGET.defeats}</span></dd></div>
        {series.draws > 0 && <div><dt>Draws</dt><dd>{series.draws}</dd></div>}
      </dl>
      {series.status === "qualified" ? <p>Professionally qualified. Registration pending.</p> :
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
            <button type="button" disabled aria-describedby="draft-series-match-status">Next Match</button>
            <p id="draft-series-match-status">Arena fixtures pending.</p>
            <button type="button" onClick={() => setConfirming(true)}>Disband team</button>
          </div>
        )}
    </section>
  );
}
