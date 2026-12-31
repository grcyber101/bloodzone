import { ArenaFrame } from "./ArenaFrame";
import type { HeaderIdentity } from "./MatchScoreboard";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import { Standby, usePrediction } from "../SceneReady";
import { deadline } from "../assetPool";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { abilityDescription } from "../../engine/abilities";
import { cardAllowedInPhase, cardDefinition } from "../../engine/cardDefinitions";
import type { Position } from "../../engine/types";
import { arenaTile, boardTileCentre, cardGestureDirection, fighterPreviewPlacement, fitScene, isTap, sameCanvasBounds, scenePoint, sceneWidth, skimCardIndex, tapWithinSlop, type CanvasBounds } from "./layout";
import { FighterInspection } from "./FighterInspection";
import { CombatPreview } from "./CombatPreview";
import type { CardPeek, FighterPeek, SceneMatch } from "./model";
import type { createMatchScene } from "./scene";

type Scene = Awaited<ReturnType<typeof createMatchScene>>;
type Press = {
  id: number; origin: Position; bounds: CanvasBounds; card?: string; control?: string; timer?: number;
  scrollY: number;
  mode: "pending" | "preview" | "skim" | "drag" | "moved";
};
const inspectionDelay = 175;

export function PixiMatch({ home={},away={},preparing, match, development, onExit, onMenu, qualifying }: {
  home?:HeaderIdentity; away?:HeaderIdentity; preparing?: boolean;
  match: SceneMatch; development: boolean; onExit?: () => void; onMenu: () => void; qualifying?: boolean;
}) {
  const host = useRef<HTMLElement>(null);
  const scene = useRef<Scene | null>(null);
  const recent = useRef(match);
  const press = useRef<Press | null>(null);
  const inspectionTrigger = useRef<HTMLButtonElement>(null);
  const inspectionPanel = useRef<HTMLDivElement>(null);
  const [peek, setPeek] = useState<CardPeek | null>(null);
  const [fighterPeek, setFighterPeek] = useState<FighterPeek | null>(null);
  const [accessiblePeek, setAccessiblePeek] = useState<FighterPeek | null>(null);
  const [renderer, setRenderer] = useState<"loading" | "ready" | "failed">("loading");

  const standard=match.width===7 && match.height===7;
  const [left,setLeft]=useState(false),[right,setRight]=useState(false);
  const [logoError,setLogoError]=useState(false);
  const failLogo=useCallback(()=>setLogoError(true),[]);
  const state=logoError?"failed":renderer==="ready" && standard && !(left && right)?"loading":renderer;
  const [attempt, setAttempt] = useState(0);
  usePrediction(state === "ready" && qualifying ? "results" : undefined);

  const abortPress = useCallback(() => {
    const gesture = press.current;
    press.current = null;
    if (gesture) {
      window.clearTimeout(gesture.timer);
      const canvas = scene.current?.canvas;
      if (canvas?.hasPointerCapture(gesture.id)) canvas.releasePointerCapture(gesture.id);
    }
    setPeek(null);
    setFighterPeek(null);
    setAccessiblePeek(null);
    const match = recent.current;
    if (gesture?.mode === "drag" || match.drag || match.inspectingUnit) match.onAbortGesture();
  }, []);

  const closeInspection = useCallback(() => {
    setAccessiblePeek(null);
    requestAnimationFrame(() => inspectionTrigger.current?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    // A canvas press can leave focus on the document. Ignore menus, diagnostics
    // and a held Escape key so dismissing an inspection cannot drop a plan too.
    function escape(event: KeyboardEvent) {
      const current = recent.current;
      if (event.key !== "Escape" || event.repeat || event.defaultPrevented ||
          current.interactionBlocked || current.resolving || current.handover || current.winner ||
          (document.activeElement !== document.body && !host.current?.contains(document.activeElement))) return;
      if (accessiblePeek) closeInspection();
      else if (press.current) abortPress();
      else if (current.selectedCardId || current.selectedUnit || current.inspectingUnit) current.onDismiss();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [abortPress, accessiblePeek, closeInspection]);

  useLayoutEffect(() => {
    recent.current = match;
    const blocked = match.interactionBlocked || match.resolving || !!match.handover;
    if (blocked && (press.current || peek || fighterPeek || accessiblePeek || match.drag || match.inspectingUnit)) abortPress();
    scene.current?.sync(match, blocked ? null : peek, blocked ? null : fighterPeek ?? accessiblePeek);
  }, [match, peek, fighterPeek, accessiblePeek, abortPress]);

  useEffect(() => {
    const element = host.current!;
    let width = element.clientWidth;
    let height = element.clientHeight;
    const resize = new ResizeObserver(() => {
      if (width === element.clientWidth && height === element.clientHeight) return;
      width = element.clientWidth;
      height = element.clientHeight;
      abortPress();
    });
    resize.observe(element);
    const handleVisibility = () => { if (scenePaused()) abortPress(); };
    window.addEventListener("blur", abortPress);
    const unsubscribe = observeVisibility(handleVisibility);
    const controller = new AbortController();
    const { signal } = controller;
    let created: Scene | undefined;
    const failed = (reason: unknown) => {
      if (signal.aborted) return;
      console.warn("BLOODZONE arena preparation interrupted", created?.canvas.dataset.backend ?? "loading", reason);
      controller.abort();
      scene.current = null;
      created?.canvas.removeEventListener("webglcontextlost", failed);
      created?.destroy();
      created = undefined;
      abortPress();
      setRenderer("failed");
    };
    void deadline(import("./scene").then(async ({ createMatchScene }) => {
      signal.throwIfAborted();
      const stage = await createMatchScene(element, development, recent.current.width, recent.current.height, signal);
      if (signal.aborted) {
        stage.destroy();
        return;
      }
      created = stage;
      scene.current = stage;
      stage.canvas.addEventListener("webglcontextlost", failed);
      stage.sync(recent.current);
      stage.render();
      setRenderer("ready");
    })).catch(failed);
    return () => {
      controller.abort();
      window.clearTimeout(press.current?.timer);
      press.current = null;
      resize.disconnect();
      window.removeEventListener("blur", abortPress);
      unsubscribe();
      created?.canvas.removeEventListener("webglcontextlost", failed);
      created?.destroy();
      scene.current = null;
    };
  }, [abortPress, development, attempt]);

  function point(event: PointerEvent, bounds: CanvasBounds) {
    return scenePoint({ x: event.clientX, y: event.clientY }, bounds, scene.current!.layout);
  }

  function pressFitsCanvas(gesture: Press, canvas: HTMLCanvasElement) {
    if (sameCanvasBounds(gesture.bounds, canvas.getBoundingClientRect())) return true;
    abortPress();
    return false;
  }

  function pointerDown(event: PointerEvent) {
    const stage = scene.current;
    if (!stage || match.interactionBlocked || event.target !== stage.canvas || !event.isPrimary || event.button !== 0 || press.current) return;
    if (accessiblePeek) {
      closeInspection();
      return;
    }
    const bounds = stage.canvas.getBoundingClientRect();
    const origin = point(event, bounds);
    const control = stage.controlAt(origin)?.label;
    const card = control || match.cardsLocked ? undefined : stage.cardAt(origin);
    const tile = !control && !card && arenaTile(origin, stage.layout.arena, match.width, match.height);
    const fighter = tile ? match.tiles[tile.y * match.width + tile.x].unit : undefined;
    const gesture: Press = { id: event.pointerId, origin, bounds, card, control, scrollY: event.clientY, mode: "pending" };
    press.current = gesture;
    stage.canvas.setPointerCapture(event.pointerId);
    if (card || (fighter && !match.resolving)) gesture.timer = window.setTimeout(() => {
      if (press.current !== gesture || gesture.mode !== "pending" || recent.current.interactionBlocked) return;
      if ((card && recent.current.cardsLocked) || !pressFitsCanvas(gesture, stage.canvas)) return;
      gesture.mode = "preview";
      if (card) setPeek({ cardId: card, origin });
      else if (fighter) setFighterPeek({ unitId: fighter.id, origin });
    }, inspectionDelay);
  }

  function pointerMove(event: PointerEvent) {
    const gesture = press.current;
    const stage = scene.current;
    if (!gesture || !stage || gesture.id !== event.pointerId || match.interactionBlocked || !pressFitsCanvas(gesture, stage.canvas)) return;
    const cursor = point(event, gesture.bounds);
    if (!gesture.card) {
      if (gesture.mode === "preview" && inspectionPanel.current) {
        inspectionPanel.current.scrollTop += gesture.scrollY - event.clientY;
        gesture.scrollY = event.clientY;
      }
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
        const instance = match.hand[skimCardIndex(cursor.x, match.hand.length, stage.layout.handScale,stage.layout.fanRatio)];
        if (!instance) return;
        gesture.card = instance.id;
        gesture.mode = "skim";
        setPeek({ cardId: instance.id, origin: { x: cursor.x, y: gesture.origin.y } });
        return;
      }
      const instance = match.hand.find((card) => card.id === gesture.card);
      if (!instance) return;
      const card = cardDefinition(instance);
      if (card.cost > match.ownActions || !cardAllowedInPhase(card, match.phase)) {
        if (gesture.mode === "pending") {
          gesture.mode = "preview";
          setPeek({ cardId: instance.id, origin: gesture.origin });
        }
        return;
      }
      gesture.mode = "drag";
      setPeek(null);
    }
    match.onDrag(gesture.card, cursor, arenaTile(cursor, stage.layout.arena, match.width, match.height));
  }

  function pointerEnd(event: PointerEvent, cancelled: boolean) {
    const gesture = press.current;
    const stage = scene.current;
    if (!stage || !gesture || gesture.id !== event.pointerId) return;
    if (cancelled || match.interactionBlocked) {
      abortPress();
      return;
    }
    if (!pressFitsCanvas(gesture, stage.canvas)) return;
    press.current = null;
    window.clearTimeout(gesture.timer);
    if (gesture.mode !== "pending") {
      setPeek(null);
      setFighterPeek(null);
    }
    const cursor = point(event, gesture.bounds);
    const target = arenaTile(cursor, stage.layout.arena, match.width, match.height);
    if (gesture.mode === "drag" && gesture.card) {
      match.onDrop(gesture.card, match.cardsLocked ? undefined : target);
      return;
    }
    if (!isTap(gesture.mode, false, gesture.origin, cursor)) return;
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
    const start = arenaTile(gesture.origin, stage.layout.arena, match.width, match.height);
    if (tile && (start?.x !== tile.p.x || start?.y !== tile.p.y)) return;
    if (tile && !tile.disabled) match.onTile(tile);
    else if (tile && match.onInvalidTerrainAnchor) match.onInvalidTerrainAnchor(tile.p);
    else if (tile?.unit && tile.unit.player !== match.viewer && tile.traits?.protectedBy && match.selectedUnit && !match.resolving)
      match.onInspectUnit(tile.unit);
    else if (match.inspectingUnit || match.selectedCardId || (match.selectedUnit && !tile?.active && !tile?.firingTile)) match.onDismiss();
  }

  const inspectedCard = match.hand.find((card) => card.id === (peek?.cardId ?? match.selectedCardId));
  const inspectedDefinition = inspectedCard && cardDefinition(inspectedCard);
  const attributes = inspectedDefinition && inspectedDefinition.effect.type === "deploy" ? inspectedDefinition.effect.attributes : undefined;
  const inspected = fighterPeek ?? accessiblePeek;
  const fighterTile = inspected && !match.resolving && !match.interactionBlocked && !match.handover
    ? match.tiles.find(({ unit }) => unit?.id === inspected.unitId) : undefined;
  const projected = fighterTile?.unit && match.inspectProjection(fighterTile.unit);
  const differs = !!projected && JSON.stringify(projected) !== JSON.stringify(fighterTile?.readout);
  const viewport = host.current && { width: host.current.clientWidth, height: host.current.clientHeight };
  const inspectionStyle = inspected && viewport && fighterPreviewPlacement(inspected.origin, viewport,
    scene.current?.layout ?? fitScene(viewport.width, viewport.height, match.width, match.height));

  return (
    <section ref={host} className="pixi-host" aria-label="PixiJS match" data-renderer={state} data-board-size={`${match.width}x${match.height}`}
      onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={(event) => pointerEnd(event, false)}
      onPointerCancel={(event) => pointerEnd(event, true)}
      onLostPointerCapture={(event) => pointerEnd(event, true)}
      onContextMenu={(event) => { if (event.target === scene.current?.canvas) event.preventDefault(); }}>
      {standard && <ArenaFrame key={attempt} home={home} away={away} live={match}
        setTop={setLeft} setBottom={setRight} fail={failLogo}
        menu={()=>{abortPress(); onMenu();}} pit={<div className="lab-pit"/>} hand={<div aria-hidden="true" className="draft-hand-zone"><div className="draft-hand"/></div>}
        frame={{actions:match.ownActions,opponent:match.opposingActions,backs:match.opposingCount,turn:match.viewer===match.activeTeam}}
        scoreline={(match.viewer==="blue"?[match.ownUnits,match.opposingUnits]:[match.opposingUnits,match.ownUnits]).join(" – ")} />}
      {!preparing && state !== "ready" && <Standby onExit={onExit}
        onFallback={state === "failed" ? match.onFallback : undefined}
        retry={state === "failed" ? () => { setLeft(false); setRight(false); setLogoError(false); setRenderer("loading"); setAttempt(n => n + 1); } : undefined} />}
      {state === "ready" && <>
        {!standard && <button className="arena-menu" aria-label="Game menu" aria-haspopup="dialog" onClick={() => { abortPress(); onMenu(); }}>Menu</button>}
        {development && import.meta.env.DEV && new URLSearchParams(window.location.search).get("combat") === "preview" &&
          <CombatPreview play={(frames, reduced) => scene.current?.previewCombat(frames, match.previewCombatAudio, reduced)}
            sound={match.previewSound} audioStatus={match.audioStatus} />}
        <div className="sr-only" role="status">{match.turnLabel}. {match.status}</div>
        {fighterTile?.unit && fighterTile.readout && inspectionStyle && <FighterInspection
          key={fighterTile.unit.id} readout={differs ? projected : fighterTile.readout}
          selected={fighterTile.active} projected={differs} panel={inspectionPanel}
          style={inspectionStyle} close={accessiblePeek ? closeInspection : undefined}
          closeSide={inspected && inspected.origin.x < sceneWidth / 2 ? "left" : "right"} />}
        <details className="pixi-access" hidden={!!accessiblePeek}>
          <summary>Accessible match controls</summary>
          <p>{match.turnLabel} · {match.ownActions} Actions, {match.ownUnits} fighters · Opponent {match.opposingActions} Actions, {match.opposingCount} cards, {match.opposingUnits} fighters.</p>
          <p>{match.status}</p>
          {match.forecastLines.length > 0 && <p>{match.forecastLines.join(". ")}</p>}
          {peek && inspectedDefinition && <p role="status">{inspectedDefinition.name} · {inspectedDefinition.description}</p>}
          {inspectedDefinition && inspectedDefinition.cost > match.ownActions && <p>Not enough Actions to play this card.</p>}
          {attributes && <p>Movement {attributes.movement} · Range {attributes.range} · Attack {attributes.attack} · Defence {attributes.defence}</p>}
          {inspectedDefinition?.effect.type === "deploy" && inspectedDefinition.effect.abilities?.map((ability, i) =>
            <p key={i}>{abilityDescription(ability)}</p>)}
          {match.hand.map((instance) => {
            const { id } = instance;
            const card = cardDefinition(instance);
            return <button type="button" key={id} disabled={match.cardsLocked}
              aria-pressed={match.selectedCardId === id} onClick={() => match.onCard(id)}>
              {card.name} · {card.cost} {card.cost === 1 ? "Action" : "Actions"}
            </button>;
          })}
          {match.tiles.filter((tile) => !tile.disabled).map((tile) => (
            <button type="button" key={tile.label} onClick={() => match.onTile(tile)}>{tile.label}</button>
          ))}
          {!match.resolving && !match.interactionBlocked && !match.handover && match.tiles.map((tile) => tile.unit && (
            <button type="button" key={tile.unit.id} onClick={(event) => {
              inspectionTrigger.current = event.currentTarget;
              setAccessiblePeek({ unitId: tile.unit!.id, origin: boardTileCentre(tile.p, scene.current!.layout.arena) });
            }}>Inspect {tile.label}</button>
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
