import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { CARDS } from "../../engine/cardDefinitions";
import type { Position } from "../../engine/types";
import { arenaTile, scenePoint } from "./layout";
import type { SceneMatch } from "./model";
import type { createMatchScene } from "./scene";

type Scene = Awaited<ReturnType<typeof createMatchScene>>;
type Press = { id: number; origin: Position; card?: string; dragging: boolean };

export function PixiMatch({ match }: { match: SceneMatch }) {
  const host = useRef<HTMLElement>(null);
  const scene = useRef<Scene | null>(null);
  const recent = useRef(match);
  const press = useRef<Press | null>(null);
  const [renderer, setRenderer] = useState<"loading" | "ready" | "failed">("loading");
  useLayoutEffect(() => {
    recent.current = match;
    scene.current?.sync(match);
  }, [match]);

  useEffect(() => {
    const element = host.current!;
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
    if (!stage || event.target !== stage.canvas || !event.isPrimary || event.button !== 0 || press.current) return;
    const origin = point(event);
    const card = match.cardsLocked ? undefined : stage.cardAt(origin);
    press.current = { id: event.pointerId, origin, card, dragging: false };
    stage.canvas.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent) {
    const gesture = press.current;
    if (!gesture?.card || gesture.id !== event.pointerId || match.cardsLocked) return;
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
      match.onDrop(gesture.card, cancelled || match.cardsLocked ? undefined : target);
      return;
    }
    if (cancelled || Math.hypot(cursor.x - gesture.origin.x, cursor.y - gesture.origin.y) >= 9) return;
    const control = stage.controlAt(cursor);
    if (control) {
      if (!control.disabled) control.run();
    } else if (gesture.card && !match.cardsLocked) {
      match.onCard(gesture.card);
    } else if (target) {
      match.onTile(match.tiles[target.y * match.width + target.x]);
    }
  }

  return (
    <section ref={host} className="pixi-host" aria-label="Experimental PixiJS match" data-renderer={renderer}
      onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={(event) => pointerEnd(event, false)}
      onPointerCancel={(event) => pointerEnd(event, true)}
      onLostPointerCapture={(event) => pointerEnd(event, true)}>
      {renderer === "loading" && <div className="pixi-message" role="status">Loading arena…</div>}
      {renderer === "failed" && <div className="pixi-message" role="status">
        <p>The experimental renderer could not run on this device.</p>
        <button onClick={match.onFallback}>Return to standard renderer</button>
      </div>}
      {renderer === "ready" && <>
        <div className="sr-only" role="status">{match.turnLabel}. {match.status}</div>
        <details className="pixi-access">
          <summary>Accessible match controls</summary>
          <p>{match.turnLabel} · {match.ownActions} Actions · Opponent {match.opposingActions} Actions, {match.opposingCount} cards.</p>
          <p>{match.status}</p>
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
          {[...match.unitControls, ...match.controls].map((control) => (
            <button type="button" key={control.label} disabled={control.disabled} onClick={control.run}>{control.label}</button>
          ))}
        </details>
      </>}
    </section>
  );
}
