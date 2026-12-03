import { Application, Container, Graphics } from "pixi.js";
import { CARDS } from "../../engine/cardDefinitions";
import { otherTeam, teamName, UNIT_DEFINITIONS } from "../../engine/config";
import type { Position, ResolutionEvent, Unit } from "../../engine/types";
import { arenaArt, cardArt, color, insignia, inspectionArt, label, obstacleArt, plate, teamColor, teamStrip } from "./art";
import { actionPosition, arena, cardContains, cardPreviewPlacement, cardPreviewSize, contains, draggedCardPlacement, fitScene, handPlacement, opponentCardPlacement, opponentPlate, ownPlate, promptRow, tileCentre, turnArea, type Bounds } from "./layout";
import type { CardPeek, SceneControl, SceneMatch } from "./model";

type CardNode = ReturnType<typeof cardArt> & { x: number; y: number; angle: number; scale: number; order: number };
type UnitNode = {
  node: Container;
  defence: ReturnType<typeof label>;
  ring: Graphics;
  x: number;
  y: number;
  opacity: number;
  flags: string;
};

const unitArt = (unit: Unit) => {
  const tint = teamColor[unit.player];
  const body = new Graphics().ellipse(1, 12, 17, 8).fill({ color: 0, alpha: 0.64 });
  plate(body, -15, -15, 31, 30, 5).fill(0x100e13).stroke({ color: tint, width: 1.3 });
  plate(body, -12, -12, 24, 22, 4).fill({ color: tint, alpha: 0.15 });
  body.circle(14.5, 13, 8.6).fill(color.black).stroke({ color: tint, width: 1 });
  const mark = insignia(new Graphics(), unit.kind, tint);
  mark.scale.set(0.7);
  mark.y = -3;
  const defence = label(String(unit.defence), 13);
  defence.anchor.set(0.5);
  defence.position.set(14.5, 13);
  const ring = new Graphics();
  const node = new Container();
  node.addChild(ring, body, mark, defence);
  return { node, defence, ring };
};

export async function createMatchScene(host: HTMLElement) {
  const app = new Application();
  try {
    await app.init({
      preference: ["webgl"], antialias: true, autoDensity: true,
      resolution: Math.min(2, Math.max(1, window.devicePixelRatio || 1)), background: color.black,
      width: Math.max(1, host.clientWidth), height: Math.max(1, host.clientHeight),
      eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
    });
  } catch (error) {
    if (app.renderer) app.destroy({ removeView: true }, { children: true });
    throw error;
  }
  const canvas = app.canvas;
  canvas.dataset.backend = app.renderer.name;
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  const root = new Container();
  const terrain = new Container();
  const obstacles = new Graphics();
  const highlights = new Graphics();
  const orders = new Graphics();
  const ghosts = new Container();
  const fighters = new Container();
  const effects = new Container();
  const broadcast = new Container();
  const hands = new Container({ sortableChildren: true });
  const foreground = new Container({ sortableChildren: true });
  const controls = new Container();
  root.addChild(terrain, obstacles, highlights, orders, ghosts, fighters, broadcast, effects, hands, controls, foreground);
  app.stage.addChild(root);
  let handGap = 0;
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    app.renderer.resize(w, h);
    const fit = fitScene(w, h);
    root.position.set(fit.x, fit.y);
    root.scale.set(fit.scale);
    handGap = fit.handGap;
    if (latest) {
      updateControls(latest);
      updateCards(latest, latestPeek);
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const cards = new Map<string, CardNode>();
  const units = new Map<string, UnitNode>();
  const backing = new Container();
  const nameplates = new Graphics();
  const context = label("", 14, color.white);
  context.anchor.set(1, 0.5);
  context.position.set(385, promptRow.y + promptRow.height / 2);
  context.style.wordWrap = true;
  context.style.wordWrapWidth = 162;
  context.style.lineHeight = 17;
  function teamDisplay(bounds: Bounds, large: boolean) {
    const { x, y, width, height } = bounds;
    const centre = { x: x + width - (large ? 29 : 35), y: y + height / 2 };
    const count = label("", large ? 24 : 19, color.white, "900");
    count.anchor.set(0.5);
    count.position.set(centre.x, centre.y);
    const team = label("", 13);
    team.anchor.set(0, 0.5);
    team.position.set(x + 23, centre.y);
    const fighters = label("", 10, color.white, "600");
    fighters.anchor.set(0.5);
    fighters.position.set(x + width * (large ? 0.53 : 0.51), centre.y);
    return { bounds, centre, count, team, fighters, radius: large ? 19 : 17, total: -1, pulse: 0 };
  }
  const topTeam = teamDisplay(opponentPlate, false);
  const bottomTeam = teamDisplay(ownPlate, true);
  broadcast.addChild(backing, nameplates, topTeam.count, topTeam.team, topTeam.fighters,
    bottomTeam.count, bottomTeam.team, bottomTeam.fighters);
  controls.addChild(context);

  const effectGraphics = new Graphics();
  const dropMarker = new Graphics();
  const effectText = label("", 21, color.white, "900");
  effectText.anchor.set(0.5);
  effects.addChild(dropMarker, effectGraphics, effectText);
  const forecast = label("", 11, 0xffa1a8, "900");
  forecast.anchor.set(0.5);
  effects.addChild(forecast);
  const knockout = new Map<string, number>();
  const result = new Container();
  const resultBack = plate(new Graphics(), -179, -43, 358, 86, 10).fill(0x18141b).stroke({ color: color.red, width: 2 });
  const resultKicker = label("BLOODZONE  /  FINAL RESULT", 11, color.red, "900");
  resultKicker.anchor.set(0.5);
  resultKicker.y = -20;
  const resultTitle = label("", 32, color.white, "900");
  resultTitle.anchor.set(0.5);
  resultTitle.y = 10;
  result.addChild(resultBack, resultKicker, resultTitle);
  result.position.set(210, 352);
  broadcast.addChild(result);

  const controlNodes = Array.from({ length: 5 }, () => {
    const graphics = new Graphics();
    const text = label("", 14);
    text.anchor.set(0.5);
    controls.addChild(graphics, text);
    return { graphics, text, visible: false };
  });
  const controlHits: (Bounds & { action: SceneControl })[] = [];
  let controlDrawing = "";
  let dimensions = "";
  let arenaDrawing = "";
  let backDrawing = "";
  let previewDrawing = "";
  let teamDrawing = "";
  let event: ResolutionEvent | undefined;
  let eventAge = 0;
  let roundKey = "";
  let roundFlash = 0;
  let latest: SceneMatch | undefined;
  let latestPeek: CardPeek | null = null;
  let inspectionKey = "";
  let inspection: Container | undefined;
  let inspectedAlpha = 0;
  let inspectionScale = 1;
  resize();

  function drawTerrain(match: SceneMatch) {
    const size = `${match.width}:${match.height}`;
    if (dimensions !== size) {
      for (const child of terrain.removeChildren()) child.destroy();
      terrain.addChild(arenaArt(match.width, match.height));
      dimensions = size;
    }
    const state = match.tiles.map((t) => +t.obstacle + 2 * +t.deployment + 4 * +t.move + 8 * +(t.attack || t.previewHit || t.targetNow)
      + 16 * +t.targetLater + 32 * +t.cardTile + 64 * +t.cardPreviewTile).join(",");
    const signature = `${match.viewer}:${state}`;
    if (arenaDrawing === signature) return;
    arenaDrawing = signature;
    obstacles.clear();
    highlights.clear();
    for (const t of match.tiles) {
      const p = tileCentre(t.p);
      if (t.obstacle) obstacleArt(obstacles, p.x, p.y);
      const cardTile = t.cardTile;
      const tint = t.attack || t.previewHit || t.targetNow ? color.red : t.targetLater ? 0xde70a4
        : cardTile ? color.ready : t.move || t.deployment ? teamColor[match.viewer] : undefined;
      if (tint === undefined) continue;
      const edge = arena.tile / 2 - 2;
      const shape = plate(highlights, p.x - edge, p.y - edge, edge * 2, edge * 2, 5);
      shape.fill({ color: tint, alpha: t.cardPreviewTile ? 0.36 : t.deployment && !cardTile ? 0.10 : 0.18 });
      if (cardTile || t.move || t.attack || t.previewHit || t.targetNow)
        shape.stroke({ color: tint, width: t.cardPreviewTile || t.attack ? 2.5 : 1, alpha: 0.9 });
      if (t.targetLater) {
        highlights.moveTo(p.x - edge, p.y - edge + 10).lineTo(p.x - edge, p.y - edge).lineTo(p.x - edge + 10, p.y - edge)
          .moveTo(p.x + edge, p.y + edge - 10).lineTo(p.x + edge, p.y + edge).lineTo(p.x + edge - 10, p.y + edge)
          .stroke({ color: tint, width: 2, alpha: 0.7 });
      }
      if (t.move) highlights.circle(p.x, p.y, 3).fill(tint);
      if (cardTile) highlights.poly([p.x, p.y - 5, p.x + 5, p.y, p.x, p.y + 5, p.x - 5, p.y]).fill(tint);
    }
  }

  function drawPreview(match: SceneMatch) {
    const drop = match.drag?.target;
    const legalDrop = drop ? match.tiles[drop.y * match.width + drop.x]?.cardPreviewTile : false;
    const signature = JSON.stringify([match.ghost, match.cardGhost, match.cardObstacle, match.route, match.aim, drop, legalDrop]);
    if (previewDrawing === signature) return;
    previewDrawing = signature;
    orders.clear();
    dropMarker.clear();
    if (drop) {
      const p = tileCentre(drop);
      const edge = arena.tile / 2 - 2;
      for (const stroke of [{ color: color.black, width: 4.5 }, { color: legalDrop ? color.ready : 0xff858f, width: 2 }]) {
        for (const h of [-1, 1]) {
          for (const v of [-1, 1]) {
            const x = p.x + h * edge;
            const y = p.y + v * edge;
            dropMarker.moveTo(x - h * 7, y).lineTo(x, y).lineTo(x, y - v * 7);
          }
        }
        dropMarker.stroke(stroke);
      }
    }
    forecast.visible = !!match.aim;
    for (const child of ghosts.removeChildren()) child.destroy({ children: true });
    for (const unit of [match.ghost, match.cardGhost]) {
      if (!unit) continue;
      const ghost = unitArt(unit).node;
      const p = tileCentre(unit);
      ghost.position.set(p.x, p.y);
      ghost.alpha = 0.47;
      ghosts.addChild(ghost);
    }
    if (match.cardObstacle) {
      const { x, y } = tileCentre(match.cardObstacle);
      const ghost = new Graphics();
      obstacleArt(ghost, x, y);
      ghost.alpha = 0.62;
      ghosts.addChild(ghost);
    }
    if (match.route?.length) {
      const [start, ...path] = match.route.map(tileCentre);
      orders.moveTo(start.x, start.y);
      for (const p of path) orders.lineTo(p.x, p.y);
      orders.stroke({ color: teamColor[match.viewer], width: 2, alpha: 0.85 });
    }
    if (match.aim) {
      const a = tileCentre(match.aim.from);
      const b = tileCentre(match.aim.to);
      orders.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: 0xff596a, width: 2, alpha: 0.8 });
      orders.circle(b.x, b.y, 17).stroke({ color: 0xff596a, width: 2 });
      const target = match.tiles.find((tile) => tile.previewHit)?.unit;
      const amount = match.aim.amount ?? 0;
      forecast.text = target && amount >= target.defence ? `−${amount} KO` : `−${amount}`;
      forecast.position.set(b.x, b.y - 18);
    }
  }

  function drawTeams(match: SceneMatch) {
    const enemy = otherTeam(match.viewer);
    const show = (display: ReturnType<typeof teamDisplay>, team: typeof enemy, actions: number, secondary: string) => {
      if (display.total !== actions) {
        if (display.total >= 0) display.pulse = 1;
        display.total = actions;
      }
      display.count.text = String(actions);
      display.team.text = teamName(team).toUpperCase();
      display.team.style.fill = teamColor[team];
      display.count.style.fill = teamColor[team];
      display.fighters.text = secondary;
    };
    show(topTeam, enemy, match.opposingActions, `${match.opposingUnits} ACTIVE`);
    show(bottomTeam, match.viewer, match.ownActions, match.winner ? `${match.ownUnits} ACTIVE`
      : match.handover ? "PASS DEVICE" : !match.turn ? "OPENING SETUP"
      : match.activeTeam === match.viewer ? "YOUR TURN" : "OPPONENT TURN");
    const teams = `${match.viewer}:${match.activeTeam}`;
    if (teams !== teamDrawing) {
      teamDrawing = teams;
      nameplates.clear();
      for (const [display, team] of [[topTeam, enemy], [bottomTeam, match.viewer]] as const) {
        const { bounds, centre, radius } = display;
        const tint = teamColor[team];
        teamStrip(nameplates, bounds).fill(team === "blue" ? 0x143037 : 0x35182e).stroke({ color: tint, width: 1.2 });
        nameplates.circle(centre.x, centre.y, radius).fill(color.black)
          .stroke({ color: tint, width: team === match.activeTeam ? 2.6 : 1.8 });
      }
    }
    const backKey = `${enemy}:${match.opposingCount}`;
    if (backKey === backDrawing) return;
    backDrawing = backKey;
    for (const child of backing.removeChildren()) child.destroy({ children: true });
    for (let index = 0; index < match.opposingCount; index++) {
      const { x, y, rotation } = opponentCardPlacement(index, match.opposingCount);
      const back = new Container({ x, y, rotation });
      const tint = teamColor[enemy];
      const shell = new Graphics().roundRect(-26, -32, 52, 65, 4).fill(0x321d2c).stroke({ color: tint, alpha: 0.54, width: 1.2 });
      shell.roundRect(-21, -27, 42, 55, 2).fill(0x19151d).stroke({ color: tint, alpha: 0.28, width: 1.1 });
      const mark = label("B", 19, tint, "900");
      mark.anchor.set(0.5);
      mark.alpha = 0.62;
      back.addChild(shell, mark);
      backing.addChild(back);
    }
  }

  function updateCards(match: SceneMatch, peek: CardPeek | null) {
    const ids = new Set(match.hand.map((c) => c.id));
    for (const [id, card] of cards) {
      if (!ids.has(id)) {
        card.node.destroy({ children: true });
        cards.delete(id);
      }
    }
    match.hand.forEach((instance, index) => {
      const rest = handPlacement(index, match.hand.length, handGap);
      const { x, y, rotation: angle, scale } = rest;
      let card = cards.get(instance.id);
      if (!card) {
        const art = cardArt(instance, teamColor[match.viewer]);
        const { node } = art;
        node.position.set(x, y);
        node.rotation = angle;
        node.scale.set(scale);
        card = { ...art, x, y, angle, scale, order: index };
        hands.addChild(node);
        cards.set(instance.id, card);
      }
      const drag = match.drag?.cardId === instance.id ? match.drag : undefined;
      const selected = match.selectedCardId === instance.id;
      const held = peek?.cardId === instance.id;
      card.name.visible = match.hand.length < 8 || index === match.hand.length - 1 || !!drag;
      card.code.visible = !card.name.visible;
      card.node.alpha = CARDS[instance.definitionId].cost <= match.ownActions ? 1 : 0.59;
      const parent = drag ? foreground : hands;
      if (card.node.parent !== parent) parent.addChild(card.node);
      card.order = drag ? 45 : held ? 20 : index;
      card.node.zIndex = card.order;
      const floating = drag && draggedCardPlacement(drag);
      card.x = floating ? floating.x : x;
      card.y = floating ? floating.y : held ? y - 17 : selected ? y - 9 : y;
      card.angle = floating ? 0 : angle;
      card.scale = floating ? floating.scale : scale;
      if (floating) {
        card.node.position.set(card.x, card.y);
        card.node.rotation = card.angle;
        card.node.scale.set(card.scale);
      }
    });
  }

  function updateInspection(match: SceneMatch, peek: CardPeek | null) {
    const card = peek ? match.hand.find((entry) => entry.id === peek.cardId) : undefined;
    const affordable = card ? CARDS[card.definitionId].cost <= match.ownActions : false;
    const signature = card ? `${card.id}:${match.viewer}:${affordable}` : "";
    const position = peek && cardPreviewPlacement(peek.origin);
    if (signature === inspectionKey) {
      if (inspection && position) inspection.position.set(position.x, position.y);
      return;
    }
    inspectionKey = signature;
    const wasVisible = !!inspection;
    inspection?.destroy({ children: true });
    inspection = undefined;
    if (!card || !position) return;
    inspection = inspectionArt(card, teamColor[match.viewer], affordable);
    inspection.zIndex = 40;
    inspectionScale = position.scale;
    inspection.pivot.set(cardPreviewSize.width / 2, cardPreviewSize.height);
    inspection.position.set(position.x, position.y);
    const showImmediately = motion.matches || wasVisible;
    inspection.scale.set(inspectionScale * (showImmediately ? 1 : 0.93));
    inspectedAlpha = showImmediately ? 1 : 0;
    inspection.alpha = inspectedAlpha;
    foreground.addChild(inspection);
  }

  function updateUnits(match: SceneMatch) {
    const present = new Set<string>();
    for (const tile of match.tiles) {
      const unit = tile.unit;
      if (!unit) continue;
      const { x, y } = tileCentre(unit);
      present.add(unit.id);
      let fighter = units.get(unit.id);
      if (!fighter) {
        fighter = { ...unitArt(unit), x, y, opacity: 1, flags: "" };
        fighter.node.position.set(x, y);
        fighter.node.scale.set(motion.matches ? 0.79 : 0.48);
        fighters.addChild(fighter.node);
        units.set(unit.id, fighter);
      }
      fighter.x = x;
      fighter.y = y;
      const inspected = match.inspectingUnit?.id === unit.id;
      fighter.opacity = tile.completed ? 0.86 : 1;
      fighter.defence.text = String(unit.defence);
      const flags = `${tile.active}${tile.available}${tile.waiting}${tile.attack}${tile.previewHit}${inspected}`;
      if (flags === fighter.flags) continue;
      fighter.flags = flags;
      fighter.ring.clear();
      if (tile.active || tile.available || tile.attack || tile.waiting || tile.previewHit || inspected) {
        const tint = tile.attack || tile.previewHit ? 0xff596a : tile.active || inspected || tile.waiting ? teamColor[unit.player] : color.ready;
        if (tile.active || inspected || tile.attack || tile.previewHit) fighter.ring.circle(0, 0, 19).stroke({ color: tint, width: 1.8 });
        if (tile.active || tile.available) {
          fighter.ring.ellipse(0, 16, 17, 7).fill({ color: tint, alpha: 0.25 });
          fighter.ring.rect(-11, 20, 22, 2.5).fill(tint);
        }
        if (tile.waiting) fighter.ring.moveTo(-5, -20).lineTo(0, -16).lineTo(5, -20).stroke({ color: tint, width: 2 });
      }
    }
    for (const [id, fighter] of units) {
      if (present.has(id)) continue;
      if (match.event?.kind === "knockout" && match.event.actions.some((action) => action.unitId === id))
        knockout.set(id, 1);
      else {
        fighter.node.destroy({ children: true });
        units.delete(id);
      }
    }
  }

  function updateControls(match: SceneMatch) {
    controlHits.length = 0;
    const touch = Math.max(56, Math.min(68, 44 / root.scale.x));
    const widths = (group: SceneControl[]) => group.map(({ label: text }) => Math.max(touch, text.length * 7.6 + 24));
    const dockWidths = widths(match.controls);
    let x = promptRow.x;
    match.controls.forEach((action, index) => {
      controlHits.push({ x, y: promptRow.y, width: dockWidths[index], height: promptRow.height, action });
      x += dockWidths[index] + 5;
    });
    if (match.selectedUnit && match.unitControls.length) {
      const unitWidths = widths(match.unitControls);
      const pos = actionPosition(match.selectedUnit, match.tiles.filter((t) => t.move || t.attack || t.previewHit).map((t) => t.p),
        unitWidths.reduce((total, width) => total + width + 5, -5), touch);
      x = pos.x;
      match.unitControls.forEach((action, index) => {
        controlHits.push({ x, y: pos.y, width: unitWidths[index], height: touch, action });
        x += unitWidths[index] + 5;
      });
    }
    controlHits.push({ ...turnArea, action: match.turnControl });
    const signature = JSON.stringify(controlHits);
    if (controlDrawing === signature) return;
    controlDrawing = signature;
    controlNodes.forEach((node, index) => {
      const { graphics, text } = node;
      const area = controlHits[index];
      graphics.visible = text.visible = !!area;
      if (!area) {
        node.visible = false;
        return;
      }
      if (!node.visible && !motion.matches) graphics.alpha = text.alpha = 0.25;
      node.visible = true;
      const { x, y, width, height, action } = area;
      const turn = area.y === turnArea.y && area.x === turnArea.x;
      const primary = action.emphasis || (!turn && action.label !== "Cancel" && action.label !== "Close");
      graphics.clear();
      if (turn) {
        graphics.poly([x + 17, y, x + width, y, x + width, y + height, x, y + height])
          .fill(action.disabled ? 0x48232d : action.emphasis ? 0xac1e33 : 0x892035)
          .stroke({ color: action.disabled ? 0x77414b : 0xe65d70, width: action.emphasis && !action.disabled ? 2.1 : 1.2 });
        if (!action.disabled) graphics.moveTo(x + 20, y + 3).lineTo(x + width - 3, y + 3)
          .stroke({ color: 0xf87786, alpha: 0.32, width: 1 });
      } else {
        const face = action.disabled ? 0x27232a : primary ? color.white : 0x312329;
        plate(graphics, x + 2, y + 2, width - 2, height - 2, 11).fill({ color: 0, alpha: 0.58 });
        plate(graphics, x, y, width, height - 2, 11).fill(face)
          .stroke({ color: action.disabled ? 0x504751 : primary ? color.red : 0x93848b, width: 1.2 });
      }
      text.text = action.label.toUpperCase();
      text.style.fontSize = turn ? (action.label.length > 9 ? 10 : 12) : 14;
      text.style.fill = action.disabled ? color.muted : turn || !primary ? color.white : color.black;
      text.position.set(x + width / 2 + (turn ? 5 : 0), y + height / 2);
    });
  }

  function sync(match: SceneMatch, peek: CardPeek | null = null) {
    latest = match;
    latestPeek = match.cardsLocked || match.drag ? null : peek;
    if (event !== match.event) {
      event = match.event;
      eventAge = 0;
      effectGraphics.clear();
      effectText.visible = false;
      knockout.clear();
    }
    const turn = `${match.turn}:${match.activeTeam}`;
    if (roundKey !== turn) {
      if (roundKey && match.turn) roundFlash = 1;
      roundKey = turn;
    }
    drawTerrain(match);
    drawPreview(match);
    drawTeams(match);
    updateCards(match, latestPeek);
    updateInspection(match, latestPeek);
    updateUnits(match);
    updateControls(match);
    const selected = match.selectedUnit ?? match.inspectingUnit;
    context.text = selected
      ? `${UNIT_DEFINITIONS[selected.kind].name.toUpperCase()}\nMOV ${selected.movement}  RNG ${selected.range}  ATK ${selected.attack}  DEF ${selected.defence}`
      : "";
    context.visible = !!context.text;
    result.visible = !!match.winner;
    if (match.winner) {
      resultTitle.text = `${teamName(match.winner).toUpperCase()} WINS`;
      resultTitle.style.fill = teamColor[match.winner];
    }
  }

  app.ticker.add((tick) => {
    if (!latest) return;
    const dt = Math.min(40, tick.deltaMS);
    const ease = motion.matches ? 1 : 1 - Math.exp(-dt / 58);
    const movementEase = event?.kind === "move" && !motion.matches ? 1 - Math.exp(-dt / (latest.eventMs / 4)) : ease;
    for (const [id, fighter] of units) {
      fighter.node.x += (fighter.x - fighter.node.x) * movementEase;
      fighter.node.y += (fighter.y - fighter.node.y) * movementEase;
      const fallen = knockout.has(id);
      const scale = fallen ? 0.58 : 0.79;
      fighter.node.scale.set(fighter.node.scale.x + (scale - fighter.node.scale.x) * ease);
      fighter.node.alpha += ((fallen ? 0 : fighter.opacity) - fighter.node.alpha) * ease;
    }
    for (const card of cards.values()) {
      card.node.x += (card.x - card.node.x) * ease;
      card.node.y += (card.y - card.node.y) * ease;
      card.node.rotation += (card.angle - card.node.rotation) * ease;
      card.node.scale.set(card.node.scale.x + (card.scale - card.node.scale.x) * ease);
    }
    for (const team of [topTeam, bottomTeam]) {
      team.pulse = motion.matches ? 0 : Math.max(0, team.pulse - dt / 330);
      team.count.scale.set(1 + team.pulse * 0.18);
    }
    if (inspection) {
      inspectedAlpha += (1 - inspectedAlpha) * ease;
      inspection.scale.set(inspectionScale * (0.93 + inspectedAlpha * 0.07));
      inspection.alpha = inspectedAlpha;
    }
    for (const { graphics, text, visible } of controlNodes) {
      if (!visible) continue;
      graphics.alpha += (1 - graphics.alpha) * ease;
      text.alpha = graphics.alpha;
    }
    if (!event && roundFlash <= 0 && !effectText.visible) return;
    roundFlash = Math.max(0, roundFlash - dt / 520);
    eventAge += dt;
    effectGraphics.clear();
    effectText.visible = false;
    const action = event?.actions[0];
    const phase = Math.min(1, eventAge / latest.eventMs);
    if (event && action && phase < 1) {
      const p = tileCentre(action.to);
      const a = tileCentre(action.from);
      if (event.kind === "shot") {
        const tint = 0xff9f76;
        const end = motion.matches ? 1 : Math.min(1, phase * 2.7);
        effectGraphics.moveTo(a.x, a.y).lineTo(a.x + (p.x - a.x) * end, a.y + (p.y - a.y) * end)
          .stroke({ color: tint, width: 4, alpha: (1 - phase) * 0.9 });
        effectGraphics.circle(a.x, a.y, 8 * (1 - phase)).fill({ color: color.white, alpha: 0.8 });
      } else if (["damage", "knockout", "card"].includes(event.kind)) {
        const tint = event.kind === "card" ? teamColor[latest.activeTeam] : 0xff6b76;
        effectGraphics.circle(p.x, p.y, 9 + (motion.matches ? 0 : phase * 20)).stroke({ color: tint, width: 2, alpha: 1 - phase });
        effectText.text = event.kind === "knockout" ? "KO" : event.kind === "card" ? "✦" : `−${action.amount}`;
        effectText.style.fill = tint;
        effectText.position.set(p.x, p.y - 12 - (motion.matches ? 0 : phase * 13));
        effectText.alpha = 1 - phase * 0.5;
        effectText.visible = true;
      }
    } else if (roundFlash > 0 && !latest.winner) {
      plate(effectGraphics, 99, arena.y + 7, 222, 29, 6).fill({ color: color.black, alpha: 0.94 })
        .stroke({ color: teamColor[latest.activeTeam], width: 1.5 });
      effectText.position.set(210, arena.y + 21);
      effectText.text = `R${latest.turn}   ${teamName(latest.activeTeam).toUpperCase()} TO ACT`;
      effectText.style.fill = teamColor[latest.activeTeam];
      effectText.alpha = motion.matches ? 1 : Math.min(1, roundFlash * 3);
      effectText.visible = true;
    }
  });

  return {
    canvas,
    sync,
    controlAt(point: Position) {
      return controlHits.find((control) => contains(control, point) ||
        (control.x === turnArea.x && control.y === turnArea.y &&
          contains({ ...turnArea, height: turnArea.height + 20 }, point)))?.action;
    },
    cardAt(point: Position) {
      const ordered = [...cards.entries()].sort((a, b) => b[1].order - a[1].order);
      const visibleCard = ordered.find(([, { node }]) => cardContains(point, {
        x: node.x, y: node.y, rotation: node.rotation, scale: node.scale.x,
      }))?.[0];
      if (visibleCard) return visibleCard;
      const hand = latest?.hand ?? [];
      for (let i = hand.length - 1; i >= 0; i--)
        if (cardContains(point, handPlacement(i, hand.length, handGap))) return hand[i].id;
    },
    destroy() {
      observer.disconnect();
      app.destroy({ removeView: true }, { children: true });
    },
  };
}
