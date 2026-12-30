import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CORE_SET, coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { Stadium } from "../broadcast/Channel";
import { OfferStage } from "../draft/OfferStage";
import { CardPeek, useRosterHand } from "../draft/useRosterHand";
import { preparePreviousPrint } from "./previousCardPrint";
import { printCards } from "../pixi/draftCardArt";
import { sceneWidth } from "../pixi/layout";
import { prepareScene } from "../sceneAssets";
import { Standby } from "../SceneReady";
import "../draft/draftChannel.css";
import "./cardLab.css";

type Id = CoreCard["id"];
const exit = () => location.assign(import.meta.env.BASE_URL);
const ids = CORE_SET.map(card => card.id);
const mixed: Id[] = ["core-001", "core-011", "core-016", "core-025"];
const pages = [mixed];
// Runner opens the mixed comparison. Follow with the other 24 cards by number.
for (let i = 1; i < ids.length; i += 4) pages.push(ids.slice(i, i + 4));
const roster = [...mixed, "core-004", "core-022", "core-017", "core-010", "core-021", "core-028"]
  .map((id, index) => ({ card: coreCardDefinition(id)!, position: index + 1 }));

// Both prints use the same illustrations. Neither writes to the game's card cache.
const previous = new Map<Id, HTMLImageElement>();
const official = new Map<Id, HTMLImageElement>();

function preparePair(cards: Id[]) {
  return Promise.all([printCards(cards, previous, preparePreviousPrint), printCards(cards, official)]);
}

export default function CardLab() {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [page, setPage] = useState(0);
  const [requested, request] = useState(0);
  const [showOfficial, setShowOfficial] = useState(true);
  const [offer, setOffer] = useState<{ id: Id; x: number }>();
  const art = showOfficial ? official : previous;
  const { handRef, handZone, setInspected } = useRosterHand(roster, art);

  useEffect(() => {
    if (state === "failed") return;
    // Prepare the ten visible cards first. Leave both designs inspectable while printing later pages.
    if (state === "ready" && requested === page) {
      void preparePair(pages[(page + 1) % pages.length]).catch(() => { /* Retry on demand. */ });
      return;
    }
    let active = true;
    const cards = [...new Set([...roster.map(row => row.card.id), ...pages[requested]])];
    void Promise.all([prepareScene("recruitment"), preparePair(cards)]).then(() => {
      if (!active) return;
      setOffer(undefined);
      setPage(requested);
      setState("ready");
    }, () => { if (active) setState("failed"); });
    return () => { active = false; };
  }, [state, requested, page]);

  if (state !== "ready") return <Standby onExit={exit} retry={state === "failed" ? () => setState("loading") : undefined} />;

  function clearPreview() {
    setInspected(null);
    setOffer(undefined);
  }
  function turn(step: number) {
    clearPreview();
    request(p => (p + step + pages.length) % pages.length);
  }
  function preview(id: Id, button: HTMLElement) {
    if (offer?.id === id) return clearPreview();
    const fan = handRef.current?.getBoundingClientRect();
    if (!fan?.width) return;
    const box = button.getBoundingClientRect();
    setInspected(null);
    setOffer({ id, x: (box.left + box.width / 2 - fan.left) * sceneWidth / fan.width });
  }

  return <main className="draft-screen pixi-app channel draft-channel card-lab" aria-label="Card design review"
    onKeyDown={event => {
      if (event.key === "Escape") clearPreview();
      if (event.key === "ArrowLeft") turn(-1);
      if (event.key === "ArrowRight") turn(1);
    }}>
    <Stadium backstage="offer" />
    <div><h1 className="sr-only">Card design review</h1></div>
    <section className="draft-night bz-ui bay-layout"
      onPointerDownCapture={e => { if ((e.target as Element).closest(".draft-hand")) setOffer(undefined); }}
      onFocusCapture={e => { if (e.target.hasAttribute("data-hand-index")) setOffer(undefined); }}>
      <header className="recruitment-bar bz-masthead">
        <button className="bz-nav bz-control" onClick={exit}>Menu</button>
        <div role="group" aria-label="Card design">
          <button className="bz-nav bz-control" aria-pressed={!showOfficial} onClick={() => setShowOfficial(false)}>Previous</button>
          <button className="bz-nav bz-control" aria-pressed={showOfficial} onClick={() => setShowOfficial(true)}>Official</button>
        </div>
      </header>
      <div className="draft-board">
        <OfferStage key={page} cards={pages[page]} handRef={handRef} art={art} onInspect={clearPreview} onSelect={preview} />
      </div>
      <nav aria-label="Card groups" aria-busy={page !== requested}>
        <button className="bz-nav bz-control" onClick={() => turn(-1)} aria-label="Previous group">‹</button>
        <span aria-live="polite">{page + 1} / {pages.length}</span>
        <button className="bz-nav bz-control" onClick={() => turn(1)} aria-label="Next group">›</button>
      </nav>
      {handZone}
      {offer && handRef.current && createPortal(
        <CardPeek art={art} card={coreCardDefinition(offer.id)!} held={false} origin={{ x: offer.x, y: 0 }} onClose={clearPreview} />,
        handRef.current)}
    </section>
  </main>;
}
