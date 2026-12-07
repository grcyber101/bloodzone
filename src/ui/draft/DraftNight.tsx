import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CORE_DECK_SIZE, coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { BroadcastDialogue } from "../broadcast/BroadcastDialogue";
import { useBroadcastDialogue } from "../broadcast/useBroadcastDialogue";
import { DraftCardDetails, DraftCardFace, draftCardType, useDraftCardArt } from "./DraftCard";
import { draftedRoster, proposePick, type DraftNightSession, type PickProposal } from "./draftNightSession";
import { draftNightScript } from "./draftNightScript";

type Segment = keyof typeof draftNightScript;
type Inspection = { card: CoreCard; proposal?: PickProposal; position?: number };

function DraftDesk({ segment, onComplete }: { segment: Segment; onComplete: () => void }) {
  const dialogue = useBroadcastDialogue();
  const { start } = dialogue;
  useEffect(() => { start(draftNightScript[segment], onComplete); }, [start, segment, onComplete]);
  return <BroadcastDialogue {...dialogue} />;
}

export function DraftNight({ session }: { session: DraftNightSession }) {
  const draft = useSyncExternalStore(session.subscribe, session.getDraft, session.getDraft);
  const [desk, setDesk] = useState<"transition" | "outro" | null>(null);
  const [transitionWatched, setTransitionWatched] = useState(false);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const art = useDraftCardArt(!!draft);
  const segment = !draft ? "intro" : desk;
  const pickCount = draft?.picks.length ?? 0;
  const finishDesk = useCallback(() => {
    session.start();
    setDesk(null);
  }, [session]);

  useEffect(() => {
    if (!segment) {
      heading.current?.closest("dialog")?.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
    }
  }, [segment, inspection, pickCount]);

  function confirm(proposal: PickProposal) {
    const updated = session.confirm(proposal);
    if (!updated) return;
    setInspection(null);
    if (!updated.offer) setDesk("outro");
  }

  if (segment) return (
    <section className="broadcast-studio draft-desk" aria-label="Draft Night studio">
      <DraftDesk segment={segment} onComplete={finishDesk} />
    </section>
  );
  if (!draft) return null;

  const roster = draftedRoster(draft);
  const latest = roster.at(-1);
  const offer = draft.offer;
  const headline = inspection?.card.name ?? (offer ? `Pick ${pickCount + 1} of ${CORE_DECK_SIZE}` : "Draft complete");

  return (
    <section className="draft-night" aria-label="Team Draft">
      <div className="draft-readout">
        <div>
          <p className="draft-stage">{inspection ? inspection.proposal ? "Review pick" : `Drafted · Pick ${inspection.position}`
            : offer ? pickCount < 2 ? "Elite round" : "Open round" : "Roster locked"}</p>
          <h3 ref={heading} tabIndex={-1}>{headline}</h3>
        </div>
        <progress aria-label="Cards drafted" value={pickCount} max={CORE_DECK_SIZE} />
      </div>
      <p className="sr-only" role="status" aria-atomic="true">{latest ? `Pick ${latest.position} locked in. ${latest.card.name}.` : ""}</p>
      {inspection ? (
        <>
          <DraftCardDetails card={inspection.card} art={art} />
          {inspection.proposal && <p className="draft-final-note">Confirmed picks are final.</p>}
          <div className="draft-actions">
            <button type="button" onClick={() => setInspection(null)}>{inspection.proposal ? "Back to offers" : "Back to draft"}</button>
            {inspection.proposal && <button type="button" className="draft-confirm"
              onKeyDown={(event) => {
                if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
              }}
              onClick={(event) => {
                if (event.detail <= 1 && inspection.proposal) confirm(inspection.proposal);
              }}>
              Confirm pick
            </button>}
          </div>
        </>
      ) : (
        <>
          {latest && offer && <p className="draft-lock" key={latest.position}><span aria-hidden="true">✓ </span>
            {latest.card.name} locked in</p>}
          {offer ? (
            <>
              <div className="draft-offers" aria-label="Offered cards">
                {offer.map((id) => {
                  const card = coreCardDefinition(id)!;
                  return <button type="button" className="draft-offer" key={id} aria-label={`Inspect ${card.name}, ${draftCardType(card)}`}
                    onClick={() => {
                      const proposal = proposePick(draft, id);
                      if (proposal) setInspection({ card, proposal });
                    }}>
                    <DraftCardFace card={card} art={art} />
                  </button>;
                })}
              </div>
              {pickCount === 2 && !transitionWatched && <button type="button" className="draft-cutaway"
                onClick={() => { setTransitionWatched(true); setDesk("transition"); }}>Watch the draft desk</button>}
            </>
          ) : <p className="draft-awaiting">Your team is awaiting its Draft Series.</p>}
          {!!roster.length && <section className="draft-roster" aria-labelledby="draft-roster-heading">
            <h4 id="draft-roster-heading">Drafted roster <span>{pickCount}/{CORE_DECK_SIZE}</span></h4>
            <ol>
              {roster.map(({ card, position }) => <li key={position}>
                <button type="button" onClick={() => setInspection({ card, position })}
                  aria-label={`Inspect drafted pick ${position}, ${card.name}, ${draftCardType(card)}`}>
                  <span className="draft-roster-index" aria-hidden="true">{position}</span>
                  <span><strong>{card.name}</strong><small>{draftCardType(card)}</small></span>
                  <span className="draft-roster-cost">{card.cost} ACT</span>
                </button>
              </li>)}
            </ol>
          </section>}
        </>
      )}
    </section>
  );
}
