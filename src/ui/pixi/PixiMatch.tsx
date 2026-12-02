import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { CARDS } from "../../engine/cardDefinitions";
import type { Position } from "../../engine/types";
import { arenaTile, contains, inspectionArea, scenePoint } from "./layout";
import type { SceneMatch } from "./model";
import type { createMatchScene } from "./scene";

type Scene = Awaited<ReturnType<typeof createMatchScene>>;
type Press = { id: number; origin: Position; card?: string; control?: string; insideCard: boolean; dragging: boolean };

export function PixiMatch({ match }: { match: SceneMatch }) {
  const host = useRef<HTMLElement>(null);
  const scene = useRef<Scene | null>(null);
  const recent = useRef(match);
  const press = useRef<Press | null>(null);
  const [renderer, setRenderer] = useState<"loading" | "ready" | "failed">("loading");
  useLayoutEffect(() => {
    recent.current = match;
    if (match.interactionBlocked) press.current = null;
    scene.current?.sync(match);
  }, [match]);

  useEffect(() => {
    const element = host.current!;
    let width = element.clientWidth;
    let height = element.clientHeight;
    const resize = new ResizeObserver(() => {
      if (width === element.clientWidth && height === element.clientHeight) return;
      width = element.clientWidth;
      height = element.clientHeight;
      const gesture = press.current;
      press.current = null;
      if (gesture?.dragging && gesture.card) recent.current.onDrop(gesture.card);
      if (recent.current.selectedCardId || recent.current.inspectingUnit) recent.current.onDismiss();
    });
    resize.observe(element);
    let disposed = false;
    let created: Scene | undefined;
    const failed = () => {
      if (disposed) return;
      const gesture = press.current;
      press.current = null;
      if (gesture?.dragging && gesture.card) recent.current.onDrop(gesture.card);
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
      resize.disconnect();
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
    const insideCard = match.inspectingCard && contains(inspectionArea, origin);
    const card = control || match.cardsLocked ? undefined : insideCard ? match.selectedCardId : stage.cardAt(origin);
    press.current = { id: event.pointerId, origin, card, control, insideCard, dragging: false };
    stage.canvas.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent) {
    const gesture = press.current;
    if (!gesture?.card || gesture.id !== event.pointerId || match.cardsLocked || match.interactionBlocked) return;
    const cursor = point(event);
    if (!gesture.dragging) {
      const instance = match.hand.find((card) => card.id === gesture.card);
      if (!instance || CARDS[instance.definitionId].cost > match.ownActions) return;
      if (Math.hypot(cursor.x - gesture.origin.x, cursor.y - gesture.origin.y) < 9) return;
      gesture.dragging = true;
    }
    match.onDrag(gesture.card, cursor, arenaTile(cursor, match.width, match.height));
  }

  function pointerEnd(event: PointerEvent, cancelled: boolean) {
    const gesture = press.current;
    const stage = scene.current;
    if (!stage || !gesture || gesture.id !== event.pointerId) return;
    press.current = null;
    const cursor = point(event);
    const target = arenaTile(cursor, match.width, match.height);
    if (gesture.dragging && gesture.card) {
      match.onDrop(gesture.card, cancelled || match.cardsLocked || match.interactionBlocked ? undefined : target);
      return;
    }
    if (cancelled || match.interactionBlocked || Math.hypot(cursor.x - gesture.origin.x, cursor.y - gesture.origin.y) >= 9) return;
    if (gesture.control) {
      const control = stage.controlAt(cursor);
      if (control?.label === gesture.control) {
        if (!control.disabled) control.run();
        else if (match.unitControls.length) match.onDismiss();
      }
      return;
    }
    if (stage.controlAt(cursor) || gesture.insideCard) return;
    if (gesture.card && !match.cardsLocked) {
      match.onCard(gesture.card);
      return;
    }
    if (match.inspectingCard) {
      if (!contains(inspectionArea, cursor)) match.onDismiss();
      return;
    }
    const tile = target && match.tiles[target.y * match.width + target.x];
    const start = arenaTile(gesture.origin, match.width, match.height);
    if (tile && (start?.x !== tile.p.x || start?.y !== tile.p.y)) return;
    if (tile && !tile.disabled) match.onTile(tile);
    else if (tile?.unit && !match.cardsLocked && !match.selectedCardId) match.onInspectUnit(tile.unit);
    else if (match.inspectingUnit || (match.unitControls.length && !tile?.active)) match.onDismiss();
  }

  const inspectedCard = match.inspectingCard && match.hand.find((card) => card.id === match.selectedCardId);
  const inspectedDefinition = inspectedCard && CARDS[inspectedCard.definitionId];
  const attributes = inspectedDefinition && inspectedDefinition.effect.type === "deploy" ? inspectedDefinition.effect.attributes : undefined;

  return (
    <section ref={host} className="pixi-host" aria-label="PixiJS match" data-renderer={renderer}
      onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={(event) => pointerEnd(event, false)}
      onPointerCancel={(event) => pointerEnd(event, true)}
      onLostPointerCapture={(event) => pointerEnd(event, true)}>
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
          {inspectedDefinition && inspectedDefinition.cost > match.ownActions && <p>Not enough Actions to play this card.</p>}
          {attributes && <p>Movement {attributes.movement} · Range {attributes.range} · Attack {attributes.attack} · Defence {attributes.defence}</p>}
          {match.inspectingUnit && (
            <p>{match.inspectingUnit.kind} · Movement {match.inspectingUnit.movement} · Range {match.inspectingUnit.range} · Attack {match.inspectingUnit.attack} · Defence {match.inspectingUnit.defence}</p>
          )}
          {match.hand.map(({ id, definitionId }) => {
            const card = CARDS[definitionId];
            return <button type="button" key={id} disabled={match.cardsLocked}
              aria-pressed={match.selectedCardId === id} onClick={() => match.onCard(id)}>
              {card.name} · {card.cost} {card.cost === 1 ? "Action" : "Actions"}
            </button>;
          })}
          {match.tiles.filter((tile) => !tile.disabled && !match.inspectingCard).map((tile) => (
            <button type="button" key={tile.label} onClick={() => match.onTile(tile)}>{tile.label}</button>
          ))}
          {!match.cardsLocked && !match.selectedCardId && match.tiles.map((tile) => tile.unit && tile.disabled && (
            <button type="button" key={tile.unit.id} onClick={() => match.onInspectUnit(tile.unit!)}>Inspect {tile.label}</button>
          ))}
          {[...match.unitControls, ...match.controls, match.turnControl].map((control) => (
            <button type="button" key={control.label} disabled={control.disabled} onClick={control.run}>{control.label}</button>
          ))}
        </details>
      </>}
    </section>
  );
}
