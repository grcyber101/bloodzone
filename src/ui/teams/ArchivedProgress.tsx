import { hasArchive, type SeriesSave } from "../draft/draftSeriesStorage";

export function ArchivedProgress({ save }: { save: SeriesSave }) {
  if (!hasArchive(save)) return null;
  return <details className="showcase-archive" onPointerDown={e => e.stopPropagation()}
    onKeyDown={e => { if (e.key === "Escape") e.currentTarget.open = false; }}>
    <summary aria-label="View archived progress">
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M2 4h20v5H2zM4 9v11h16V9M9 13h6" />
      </svg>
    </summary>
    <div>
      <strong>Archive</strong>
      <p>Your former shared resources are archived on this device. They have not been assigned to a team.</p>
      {save.archive && <p>Your original save, including inactive teams, is also preserved.</p>}
    </div>
  </details>;
}
