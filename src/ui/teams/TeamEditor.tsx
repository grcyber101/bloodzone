import { useScene } from "../SceneReady";
import { useEffect, useRef, useState } from "react";
import { ownedQuantity, ownsLegalRoster, type CardCollection } from "../../engine/cardCollection";
import { CORE_DECK_SIZE, CORE_SET, coreCardDefinition, validateCoreDeck, type CoreCard } from "../../engine/coreSet";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { CardInspectionDialog } from "../draft/CardInspectionDialog";
import { DraftCardFace, draftCardType } from "../draft/DraftCard";
import { FranchiseFrame, FranchisePlate } from "./FranchiseIdentity";
import "./teamEditor.css";

type CardId = CoreCard["id"];

export function TeamEditor({ team, collection, arenaIssue, onSave, onCancel, onMenu }: {
  team: ProfessionalTeam;
  collection: CardCollection;
  arenaIssue?: boolean;
  onSave: (shown: ProfessionalTeam, roster: readonly CardId[]) => boolean;
  onCancel: () => void;
  onMenu: () => void;
}) {
  const [original] = useState(team);
  const [roster, setRoster] = useState(original.roster);
  const [type, setType] = useState("all");
  const [card, setCard] = useState<CoreCard>();
  const confirmation = useRef<HTMLDialogElement>(null);
  const [exit, setExit] = useState<"gallery" | "menu">();
  const [failed, setFailed] = useState(false);
  const { art, standby } = useScene("franchise", [...original.roster,
    ...CORE_SET.filter(card => ownedQuantity(collection, card.id) > 0).map(card => card.id)], onCancel);
  const dirty = roster.length !== original.roster.length || roster.some((id, index) => id !== original.roster[index]);
  const stale = team !== original;
  const validation = validateCoreDeck(roster);
  const legal = validation.valid && ownsLegalRoster(collection, roster);
  const quantity = (id: CardId) => roster.filter((slot) => slot === id).length;
  const visible = CORE_SET.filter((slot) => ownedQuantity(collection, slot.id) > 0 && (type === "all" || type === slot.category));

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (exit && !confirmation.current?.open) confirmation.current?.showModal();
  }, [exit]);

  function leave(target: "gallery" | "menu") {
    if (dirty) setExit(target);
    else if (target === "gallery") onCancel();
    else onMenu();
  }

  if (standby) return standby;
  return <FranchiseFrame title="Edit Team" onMenu={() => leave("menu")}>
    <FranchisePlate identity={team} tagline="Professional team" />
    {stale && <p role="alert">The saved team changed. Return to My Teams and reopen the editor.</p>}
    {arenaIssue && <p role="alert">Resolve the saved arena in Qualifying before editing this roster.</p>}
    {failed && !stale && !arenaIssue && <p role="alert">The roster could not be saved. Your previous roster is intact. Try again.</p>}
    <section className="roster-section" aria-labelledby="edit-roster-heading">
      <h2 id="edit-roster-heading">Roster <span aria-live="polite">{roster.length}/{CORE_DECK_SIZE}</span></h2>
      <ol className="roster-editor-list">
        {roster.map((id, index) => {
          const slot = coreCardDefinition(id)!;
          return <li key={`${id}-${index}`}>
            <button type="button" aria-label={`Inspect roster card ${index + 1}, ${slot.name}`} onClick={() => setCard(slot)}>
              <DraftCardFace card={slot} art={art} /><span>{slot.name}</span>
            </button>
            <button type="button" aria-label={`Remove ${slot.name} from slot ${index + 1}`} onClick={() => {
              setRoster((current) => current.filter((_, slotIndex) => slotIndex !== index));
              setFailed(false);
            }}>Remove</button>
          </li>;
        })}
      </ol>
      <div aria-live="polite" className="roster-validation">
        {legal ? <p>Roster meets all card and ownership rules.</p> :
          <ul>
            {!validation.valid && validation.issues.some(({ kind }) => kind === "wrong-size") && <li>Include exactly ten cards.</li>}
            {!validation.valid && validation.issues.some(({ kind }) => kind === "no-player") && <li>Include at least one Player Card.</li>}
            {!validation.valid && validation.issues.some(({ kind }) => kind === "duplicate-elite") && <li>Use each Elite at most once.</li>}
            {roster.some((id) => quantity(id) > ownedQuantity(collection, id)) && <li>Remove cards that exceed your owned quantities.</li>}
          </ul>}
      </div>
      <div className="roster-actions">
        <button type="button" className="franchise-primary" disabled={!dirty || !legal || stale || !!arenaIssue}
          onClick={() => { if (onSave(original, roster)) onCancel(); else setFailed(true); }}>Save Team</button>
        <button type="button" onClick={() => leave("gallery")}>Cancel</button>
      </div>
    </section>
    <section className="roster-section" aria-labelledby="owned-roster-heading">
      <h2 id="owned-roster-heading">Owned Cards</h2>
      <label>Card type <select value={type} onChange={(event) => setType(event.target.value)}>
        <option value="all">All types</option><option>Player</option><option>Arena</option><option>Special</option>
      </select></label>
      {!visible.length && <p>No owned cards match this filter.</p>}
      <ul className="roster-editor-list" aria-label="Available owned cards">
        {visible.map((slot) => {
          const used = quantity(slot.id);
          const owned = ownedQuantity(collection, slot.id);
          const limit = slot.category === "Player" && slot.classification === "Elite" ? Math.min(owned, 1) : owned;
          return <li key={slot.id}>
            <button type="button" aria-label={`Inspect owned ${slot.name}`} onClick={() => setCard(slot)}>
              <DraftCardFace card={slot} art={art} />
              <span>{slot.name}<small>{draftCardType(slot)} · {owned} owned · {used} used</small></span>
            </button>
            <button type="button" disabled={roster.length >= CORE_DECK_SIZE || used >= limit} aria-label={`Add ${slot.name}`}
              onClick={() => {
                setRoster((current) => current.length < CORE_DECK_SIZE && current.filter((id) => id === slot.id).length < limit
                  ? [...current, slot.id] : current);
                setFailed(false);
              }}>Add</button>
          </li>;
        })}
      </ul>
    </section>
    {exit && <dialog ref={confirmation} className="game-dialog roster-confirm" aria-label="Discard roster changes"
      onClose={() => setExit(undefined)}>
      <p>Discard your unsaved roster changes?</p>
      <button type="button" autoFocus onClick={() => confirmation.current?.close()}>Keep Editing</button>
      <button type="button" data-tone="danger" onClick={exit === "menu" ? onMenu : onCancel}>Discard Changes</button>
    </dialog>}
    {card && <CardInspectionDialog card={card} art={art} onClose={() => setCard(undefined)} />}
  </FranchiseFrame>;
}
