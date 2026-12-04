import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { CARDS } from "../../engine/cardDefinitions";
import { UNIT_DEFINITIONS } from "../../engine/config";
import type { Position } from "../../engine/types";
import { arenaTile, cardGestureDirection, isTap, scenePoint, skimCardIndex, tapWithinSlop } from "./layout";
import type { CardPeek, FighterPeek, SceneMatch } from "./model";
import type { createMatchScene } from "./scene";

type Scene = Awaited<ReturnType<typeof createMatchScene>>;
type Press = {
  id: number; origin: Position; card?: string; control?: string; timer?: number;
  mode: "pending" | "preview" | "skim" | "drag" | "moved";
};
const inspectionDelay = 175;

export function PixiMatch({ match }: { match: SceneMatch }) {
  const host = useRef<HTMLElement>(null);
  const scene = useRef<Scene | null>(null);
  const recent = useRef(match);
  const press = useRef<Press | null>(null);
  const [peek, setPeek] = useState<CardPeek | null>(null);
  const [fighterPeek, setFighterPeek] = useState<FighterPeek | null>(null);
  const [renderer, setRenderer] = useState<"loading" | "ready" | "failed">("loading");
  useLayoutEffect(() => {
    recent.current = match;
    if (match.interactionBlocked || match.resolving) {
      window.clearTimeout(press.current?.timer);
      press.current = null;
      if (peek) setPeek(null);
      if (fighterPeek) setFighterPeek(null);
    }
    scene.current?.sync(match, match.interactionBlocked ? null : peek, match.interactionBlocked || match.resolving ? null : fighterPeek);
  }, [match, peek, fighterPeek]);

  useEffect(() => {
    const element = host.current!;
    let width = element.clientWidth;
    let height = element.clientHeight;
    const abortPress = () => {
      const gesture = press.current;
      if (!gesture) return;
      window.clearTimeout(gesture.timer);
      press.current = null;
      setPeek(null);
      setFighterPeek(null);
      if (gesture.mode === "drag" && gesture.card) recent.current.onDrop(gesture.card);
    };
    const resize = new ResizeObserver(() => {
      if (width === element.clientWidth && height === element.clientHeight) return;
      width = element.clientWidth;
      height = element.clientHeight;
      abortPress();
      if (recent.current.selectedCardId || recent.current.inspectingUnit) recent.current.onDismiss();
    });
    resize.observe(element);
    window.addEventListener("blur", abortPress);
    let disposed = false;
    let created: Scene | undefined;
    const failed = () => {
      if (disposed) return;
      abortPress();
      setRenderer("failed");
    };
    void import("./scene").then(({ createMatchScene }) => createMatchScene(element)).then((stage) => {
      if (disposed) {
        stage.destroy();
        return;
      }
      created = stage;
      scene.current = stage;
      stage.canvas.addEventListener("webglcontextlost", failed);
      stage.sync(recent.current);
      setRenderer("ready");
    }).catch(failed);
    return () => {
      disposed = true;
      window.clearTimeout(press.current?.timer);
      press.current = null;
      resize.disconnect();
      window.removeEventListener("blur", abortPress);
      created?.canvas.removeEventListener("webglcontextlost", failed);
      created?.destroy();
      scene.current = null;
    };
  }, []);

  function point(event: PointerEvent) {
    return scenePoint({ x: event.clientX, y: event.clientY }, scene.current!.canvas.getBoundingClientRect());
  }

  function pointerDown(event: PointerEvent) {
    const stage = scene.current;
    if (!stage || match.interactionBlocked || event.target !== stage.canvas || !event.isPrimary || event.button !== 0 || press.current) return;
    const origin = point(event);
    const control = stage.controlAt(origin)?.label;
    const card = control || match.cardsLocked ? undefined : stage.cardAt(origin);
    const tile = !control && !card && arenaTile(origin, match.width, match.height);
    const fighter = tile ? match.tiles[tile.y * match.width + tile.x].unit : undefined;
    const gesture: Press = { id: event.pointerId, origin, card, control, mode: "pending" };
    press.current = gesture;
    stage.canvas.setPointerCapture(event.pointerId);
    if (card || (fighter && !match.resolving)) gesture.timer = window.setTimeout(() => {
      if (press.current !== gesture || gesture.mode !== "pending" || recent.current.interactionBlocked) return;
      if (card && recent.current.cardsLocked) return;
      gesture.mode = "preview";
      if (card) setPeek({ cardId: card, origin });
      else if (fighter) setFighterPeek({ unitId: fighter.id, origin });
    }, inspectionDelay);
  }

  function pointerMove(event: PointerEvent) {
    const gesture = press.current;
    if (!gesture || gesture.id !== event.pointerId || match.interactionBlocked) return;
    const cursor = point(event);
    if (!gesture.card) {
      if (gesture.mode === "pending" && !tapWithinSlop(gesture.origin, cursor)) {
        window.clearTimeout(gesture.timer);
        gesture.mode = "moved";
      }
      return;
    }
    if (match.cardsLocked) return;
    if (gesture.mode !== "drag") {
      const direction = cardGestureDirection(gesture.origin, cursor, gesture.mode === "skim");
      if (direction === "pending") return;
      window.clearTimeout(gesture.timer);
      if (direction === "skim") {
        const instance = match.hand[skimCardIndex(cursor.x, match.hand.length)];
        if (!instance) return;
        gesture.card = instance.id;
        gesture.mode = "skim";
        setPeek({ cardId: instance.id, origin: { x: cursor.x, y: gesture.origin.y } });
        return;
      }
      const instance = match.hand.find((card) => card.id === gesture.card);
      if (!instance) return;
      if (CARDS[instance.definitionId].cost > match.ownActions) {
        if (gesture.mode === "pending") {
          gesture.mode = "preview";
          setPeek({ cardId: instance.id, origin: gesture.origin });
        }
        return;
      }
      gesture.mode = "drag";
      setPeek(null);
    }
    match.onDrag(gesture.card, cursor, arenaTile(cursor, match.width, match.height));
  }

  function pointerEnd(event: PointerEvent, cancelled: boolean) {
    const gesture = press.current;
    const stage = scene.current;
    if (!stage || !gesture || gesture.id !== event.pointerId) return;
    press.current = null;
    window.clearTimeout(gesture.timer);
    if (gesture.mode !== "pending") {
      setPeek(null);
      setFighterPeek(null);
    }
    const cursor = point(event);
    const target = arenaTile(cursor, match.width, match.height);
    if (gesture.mode === "drag" && gesture.card) {
      match.onDrop(gesture.card, cancelled || match.cardsLocked || match.interactionBlocked ? undefined : target);
      return;
    }
    if (match.interactionBlocked || !isTap(gesture.mode, cancelled, gesture.origin, cursor)) return;
    if (gesture.control) {
      const control = stage.controlAt(cursor);
      if (control?.label === gesture.control && !control.disabled) control.run();
      return;
    }
    if (stage.controlAt(cursor)) return;
    if (gesture.card && !match.cardsLocked) {
      match.onCard(gesture.card);
      return;
    }
    const tile = target && match.tiles[target.y * match.width + target.x];
    const start = arenaTile(gesture.origin, match.width, match.height);
    if (tile && (start?.x !== tile.p.x || start?.y !== tile.p.y)) return;
    if (tile && !tile.disabled) match.onTile(tile);
    else if (match.inspectingUnit || match.selectedCardId || (match.selectedUnit && !tile?.active && !tile?.firingTile)) match.onDismiss();
  }

  const inspectedCard = match.hand.find((card) => card.id === (peek?.cardId ?? match.selectedCardId));
  const inspectedDefinition = inspectedCard && CARDS[inspectedCard.definitionId];
  const attributes = inspectedDefinition && inspectedDefinition.effect.type === "deploy" ? inspectedDefinition.effect.attributes : undefined;
  const fighter = match.inspectingUnit ?? match.selectedUnit;
  const availability = match.tiles.find((tile) => tile.unit?.id === fighter?.id)?.availability;

  return (
    <section ref={host} className="pixi-host" aria-label="PixiJS match" data-renderer={renderer}
      onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={(event) => pointerEnd(event, false)}
      onPointerCancel={(event) => pointerEnd(event, true)}
      onLostPointerCapture={(event) => pointerEnd(event, true)}
      onContextMenu={(event) => { if (event.target === scene.current?.canvas) event.preventDefault(); }}>
      {renderer === "loading" && <div className="pixi-message" role="status">Loading arena…</div>}
      {renderer === "failed" && <div className="pixi-message" role="status">
        <p>The PixiJS renderer could not run on this device.</p>
        <button onClick={match.onFallback}>Use HTML renderer</button>
      </div>}
      {renderer === "ready" && <>
        <div className="sr-only" role="status">{match.turnLabel}. {match.status}</div>
        <details className="pixi-access">
          <summary>Accessible match controls</summary>
          <p>{match.turnLabel} · {match.ownActions} Actions, {match.ownUnits} fighters · Opponent {match.opposingActions} Actions, {match.opposingCount} cards, {match.opposingUnits} fighters.</p>
          <p>{match.status}</p>
          {peek && inspectedDefinition && <p role="status">{inspectedDefinition.name} · {inspectedDefinition.description}</p>}
          {inspectedDefinition && inspectedDefinition.cost > match.ownActions && <p>Not enough Actions to play this card.</p>}
          {attributes && <p>Movement {attributes.movement} · Range {attributes.range} · Attack {attributes.attack} · Defence {attributes.defence}</p>}
          {fighter && (
            <p>{UNIT_DEFINITIONS[fighter.kind].name} · Movement {fighter.movement} · Range {fighter.range} · Attack {fighter.attack} · Defence {fighter.defence} · {availability}</p>
          )}
          {match.hand.map(({ id, definitionId }) => {
            const card = CARDS[definitionId];
            return <button type="button" key={id} disabled={match.cardsLocked}
              aria-pressed={match.selectedCardId === id} onClick={() => match.onCard(id)}>
              {card.name} · {card.cost} {card.cost === 1 ? "Action" : "Actions"}
            </button>;
          })}
          {match.tiles.filter((tile) => !tile.disabled).map((tile) => (
            <button type="button" key={tile.label} onClick={() => match.onTile(tile)}>{tile.label}</button>
          ))}
          {!match.resolving && match.tiles.map((tile) => tile.unit && (
            <button type="button" key={tile.unit.id} onClick={() => match.onInspectUnit(tile.unit!)}>Inspect {tile.label}</button>
          ))}
          {match.cycleFighter && <button type="button" onClick={match.cycleFighter.run}>{match.cycleFighter.label}</button>}
          {[...match.controls, match.turnControl].map((control) => (
            <button type="button" key={control.label} disabled={control.disabled} onClick={control.run}>{control.label}</button>
          ))}
          {match.selectedUnit && !match.event && <button type="button" onClick={match.onDismiss}>Cancel activation</button>}
        </details>
      </>}
    </section>
  );
}
