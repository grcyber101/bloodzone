import { useState } from "react";
import type { DraftNightSession } from "../draft/draftNightSession";
import "./franchise.css";

export default function ResolveSlots({ session, locked, recover, openFixtures }: {
  session: DraftNightSession; locked?: string; recover?: () => void; openFixtures?: () => void;
}) {
  const { teams, campaignSlot } = session.getSnapshot();
  const count = campaignSlot ? 2 : 3;
  const [keep, choose] = useState<string[]>(locked ? [locked] : []);
  const [failed, setFailed] = useState(false);
  return <main className="franchise-screen"><div className="franchise-body">
    <h1>Choose active teams</h1>
    <p>This older save exceeds three slots. {campaignSlot && "Your campaign keeps one slot."} Select {count} professional teams. A saved match reserves its team. The complete original save will be archived locally. Inactive teams cannot be played or swapped back here.</p>
    {teams.map(t => <label key={t.id}><input type="checkbox" disabled={locked === t.id} checked={keep.includes(t.id)}
      onChange={e => choose(e.target.checked ? [...keep, t.id] : keep.filter(id => id !== t.id))} /> {t.name} · {t.id}</label>)}
    <button disabled={keep.length !== count} onClick={() => setFailed(!session.resolveOverflow(keep))}>Activate selected teams and archive original save</button>
    {failed && <p role="alert">Could not save. Check storage and any damaged match checkpoint before retrying.</p>}
    {recover && <button onClick={recover}>Review saved match</button>}
    {openFixtures && <button onClick={openFixtures}>Progression Fixtures</button>}
  </div></main>;
}
