import { Application, Container, Graphics } from "pixi.js";
import { CARDS } from "../../engine/cardDefinitions";
import { otherTeam, teamName, UNIT_DEFINITIONS } from "../../engine/config";
import type { Position, ResolutionEvent, Unit } from "../../engine/types";
import { arenaArt, cardArt, color, insignia, label, obstacleArt, plate, teamColor } from "./art";
import { actionPosition, arena, fitScene, sceneWidth, tileCentre, type Bounds } from "./layout";
import type { SceneControl, SceneMatch } from "./model";

type CardNode = { node: Container; x: number; y: number; angle: number; scale: number; order: number };
type UnitNode = {
  node: Container;
  defence: ReturnType<typeof label>;
  ring: Graphics;
  x: number;
  y: number;
  opacity: number;
  flags: string;
};

const hit = ({ x, y, width, height }: Bounds, p: Position) =>
  p.x >= x && p.y >= y && p.x < x + width && p.y < y + height;
const unitArt = (unit: Unit) => {
  const tint = teamColor[unit.player];
  const body = new Graphics().ellipse(1, 12, 17, 8).fill({ color: 0, alpha: 0.64 });
  plate(body, -15, -15, 31, 30, 5).fill(0x100e13).stroke({ color: tint, width: 1.3 });
  plate(body, -12, -12, 24, 22, 4).fill({ color: tint, alpha: 0.15 });
  body.rect(7, 6, 15, 14).fill(color.black).stroke({ color: tint, width: 1 });
  const mark = insignia(new Graphics(), unit.kind, tint);
  mark.scale.set(0.7);
  mark.y = -3;
  const defence = label(String(unit.defence), 10);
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
  const controls = new Container();
  root.addChild(terrain, obstacles, highlights, orders, ghosts, fighters, effects, broadcast, hands, controls);
  app.stage.addChild(root);
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    app.renderer.resize(w, h);
    const fit = fitScene(w, h);
    root.position.set(fit.x, fit.y);
    root.scale.set(fit.scale);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const cards = new Map<string, CardNode>();
  const units = new Map<string, UnitNode>();
  const backing = new Graphics();
  const nameplates = new Graphics();
  const context = label("", 12, color.muted, "600");
  context.anchor.set(0.5);
  context.position.set(sceneWidth / 2, 671);
  context.style.wordWrap = true;
  context.style.wordWrapWidth = 394;
  const contextBack = plate(new Graphics(), 9, 658, 402, 27, 5)
    .fill(0x18161b).stroke({ color: 0x51474e, width: 1 });
  const title = label("", 11, color.muted);
  title.position.set(19, 786);
  const status = label("", 14);
  status.position.set(19, 804);
  const rival = label("", 11);
  rival.position.set(17, 13);
  const own = label("", 12);
  own.position.set(20, 642);
  broadcast.addChild(backing, nameplates, rival, own);
  controls.addChild(contextBack, context, title, status);

  const effectGraphics = new Graphics();
  const effectText = label("", 21, color.white, "900");
  effectText.anchor.set(0.5);
  effects.addChild(effectGraphics, effectText);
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

  const controlNodes = Array.from({ length: 4 }, () => {
    const graphics = new Graphics();
    const text = label("", 14);
    text.anchor.set(0.5);
    controls.addChild(graphics, text);
    return { graphics, text };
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

  function drawTerrain(match: SceneMatch) {
    const size = `${match.width}:${match.height}`;
    if (dimensions !== size) {
      for (const child of terrain.removeChildren()) child.destroy();
      terrain.addChild(arenaArt(match.width, match.height));
      dimensions = size;
    }
    const state = match.tiles.map((t) => +t.obstacle + 2 * +t.deployment + 4 * +t.move + 8 * +(t.attack || t.previewHit || t.targetNow)
      + 16 * +t.targetLater + 32 * +t.cardTile + 64 * +t.cardPreviewTile).join(",");
    if (arenaDrawing === `${match.viewer}:${state}`) return;
    arenaDrawing = `${match.viewer}:${state}`;
    obstacles.clear();
    highlights.clear();
    for (const t of match.tiles) {
      const p = tileCentre(t.p);
      if (t.obstacle) obstacleArt(obstacles, p.x, p.y);
      const tint = t.attack || t.previewHit || t.targetNow ? color.red : t.targetLater ? 0xde70a4
        : t.cardTile || t.move ? teamColor[match.viewer] : t.deployment ? teamColor[match.viewer] : undefined;
      if (tint === undefined) continue;
      const edge = arena.tile / 2 - 2;
      const shape = plate(highlights, p.x - edge, p.y - edge, edge * 2, edge * 2, 5);
      shape.fill({ color: tint, alpha: t.cardPreviewTile ? 0.38 : t.deployment && !t.cardTile ? 0.12 : 0.24 });
      if (t.cardTile || t.move || t.attack || t.previewHit || t.targetNow || t.targetLater)
        shape.stroke({ color: tint, width: t.cardPreviewTile || t.attack ? 2.5 : 1, alpha: t.targetLater ? 0.5 : 0.9 });
      if (t.move || t.cardTile) highlights.circle(p.x, p.y, t.cardPreviewTile ? 3.5 : 2.5).fill(tint);
    }
  }

  function drawPreview(match: SceneMatch) {
    const signature = JSON.stringify([match.ghost, match.cardGhost, match.cardObstacle, match.route, match.aim]);
    if (previewDrawing === signature) return;
    previewDrawing = signature;
    orders.clear();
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
    }
  }

  function drawTeams(match: SceneMatch) {
    const enemy = otherTeam(match.viewer);
    rival.text = `${teamName(enemy).toUpperCase()}     ${match.opposingActions} ACT   /   ${match.opposingCount} CARDS`;
    own.text = `${teamName(match.viewer).toUpperCase()}   /   ${match.ownActions} ACT`;
    rival.style.fill = teamColor[enemy];
    own.style.fill = teamColor[match.viewer];
    const teams = `${match.viewer}:${match.activeTeam}`;
    if (teams !== teamDrawing) {
      teamDrawing = teams;
      nameplates.clear();
      plate(nameplates, 8, 6, 232, 26, 7).fill(0x1c1920).stroke({ color: teamColor[enemy], width: 1 });
      plate(nameplates, 14, 635, 143, 24, 6).fill(0x1c1920).stroke({ color: teamColor[match.viewer], width: 1 });
      nameplates.rect(245, 16, 6, 6).fill(teamColor[match.activeTeam]);
    }
    const backKey = `${enemy}:${match.opposingCount}`;
    if (backKey === backDrawing) return;
    backDrawing = backKey;
    backing.clear();
    for (let index = 0; index < match.opposingCount; index++) {
      const x = 210 - (match.opposingCount - 1) * 13 + index * 26;
      const edge = Math.abs(x - 210) * 0.055;
      plate(backing, x - 18, 42 + edge, 36, 45, 5).fill(0x251d2a).stroke({ color: teamColor[enemy], width: 1 });
      backing.poly([x, 50 + edge, x + 9, 62 + edge, x, 74 + edge, x - 9, 62 + edge])
        .stroke({ color: teamColor[enemy], width: 1, alpha: 0.55 });
    }
  }

  function updateCards(match: SceneMatch) {
    const ids = new Set(match.hand.map((c) => c.id));
    for (const [id, card] of cards) {
      if (!ids.has(id)) {
        card.node.destroy({ children: true });
        cards.delete(id);
      }
    }
    const step = Math.min(47, 322 / Math.max(match.hand.length - 1, 1));
    match.hand.forEach((instance, index) => {
      const offset = index - (match.hand.length - 1) / 2;
      const x = 210 + offset * step;
      const y = 726 + offset * offset * 0.55;
      const angle = offset * 0.056;
      let card = cards.get(instance.id);
      if (!card) {
        const node = cardArt(instance, teamColor[match.viewer]);
        node.position.set(x, y);
        node.rotation = angle;
        node.scale.set(0.92);
        card = { node, x, y, angle, scale: 0.92, order: index };
        hands.addChild(node);
        cards.set(instance.id, card);
      }
      const drag = match.drag?.cardId === instance.id ? match.drag : undefined;
      const selected = match.selectedCardId === instance.id;
      card.node.alpha = CARDS[instance.definitionId].cost <= match.ownActions ? 1 : 0.54;
      card.order = drag ? 30 : selected ? 20 : index;
      card.node.zIndex = card.order;
      card.x = drag ? Math.max(45, Math.min(375, drag.x)) : x;
      card.y = drag ? Math.max(66, drag.y - 54) : selected ? 713 : y;
      card.angle = drag || selected ? 0 : angle;
      card.scale = drag || selected ? 1.16 : 0.92;
      if (drag) card.node.position.set(card.x, card.y);
    });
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
        fighter.node.scale.set(motion.matches ? 1 : 0.55);
        fighters.addChild(fighter.node);
        units.set(unit.id, fighter);
      }
      fighter.x = x;
      fighter.y = y;
      fighter.opacity = tile.completed ? 0.6 : 1;
      fighter.defence.text = tile.previewHit && match.aim?.amount !== undefined
        ? `−${match.aim.amount}` : String(unit.defence);
      const flags = `${tile.active}${tile.available}${tile.waiting}${tile.attack}${tile.previewHit}`;
      if (flags === fighter.flags) continue;
      fighter.flags = flags;
      fighter.ring.clear();
      if (tile.active || tile.available || tile.attack || tile.waiting || tile.previewHit) {
        const tint = tile.attack || tile.previewHit ? 0xff596a : tile.active ? teamColor[unit.player] : color.ready;
        fighter.ring.circle(0, 0, 18).stroke({ color: tint, width: tile.active ? 2 : 1.5, alpha: tile.waiting ? 0.45 : 0.95 });
        if (tile.active || tile.available) fighter.ring.rect(-9, 20, 18, 2).fill(tint);
        if (tile.waiting) fighter.ring.moveTo(-4, -20).lineTo(0, -17).lineTo(4, -20).stroke({ color: tint, width: 1.5 });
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
    const widths = (group: SceneControl[]) => group.map(({ label: text }) => Math.max(54, text.length * 7.6 + 25));
    const dockWidths = widths(match.controls);
    let x = 398 - dockWidths.reduce((total, width) => total + width + 5, -5);
    match.controls.forEach((action, index) => {
      controlHits.push({ x, y: 781, width: dockWidths[index], height: 52, action });
      x += dockWidths[index] + 5;
    });
    if (match.selectedUnit && match.unitControls.length) {
      const unitWidths = widths(match.unitControls);
      const pos = actionPosition(match.selectedUnit, match.tiles.filter((t) => t.move || t.attack || t.previewHit).map((t) => t.p),
        unitWidths.reduce((total, width) => total + width + 5, -5), 52);
      x = pos.x;
      match.unitControls.forEach((action, index) => {
        controlHits.push({ x, y: pos.y, width: unitWidths[index], height: 52, action });
        x += unitWidths[index] + 5;
      });
    }
    const signature = JSON.stringify(controlHits);
    if (controlDrawing === signature) return;
    controlDrawing = signature;
    controlNodes.forEach(({ graphics, text }, index) => {
      const area = controlHits[index];
      graphics.visible = text.visible = !!area;
      if (!area) return;
      const { x, y, width, height, action } = area;
      const primary = index === controlHits.length - 1;
      graphics.clear();
      const face = action.disabled ? 0x343138 : primary ? color.white : 0x25222a;
      plate(graphics, x + 2, y + 3, width, height, 7).fill({ color: 0, alpha: 0.7 });
      plate(graphics, x, y, width, height, 7).fill(face).stroke({ color: primary ? color.red : 0x93848b, width: 1.1 });
      if (primary) graphics.rect(x + 2, y + 9, 3, height - 15).fill(color.red);
      text.text = action.label.toUpperCase();
      text.style.fill = action.disabled ? color.muted : primary ? color.black : color.white;
      text.position.set(x + width / 2, y + height / 2);
    });
  }

  function sync(match: SceneMatch) {
    latest = match;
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
    updateCards(match);
    updateUnits(match);
    updateControls(match);
    title.text = match.turnLabel.toUpperCase();
    status.text = match.banner;
    const selected = match.selectedUnit;
    context.text = match.cardInfo ?? (selected
      ? `${UNIT_DEFINITIONS[selected.kind].name.toUpperCase()}   /   MOV ${selected.movement}    RNG ${selected.range}    ATK ${selected.attack}    DEF ${selected.defence}`
      : "");
    contextBack.visible = context.visible = !!context.text;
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
      const scale = fallen ? 0.68 : 1;
      fighter.node.scale.set(fighter.node.scale.x + (scale - fighter.node.scale.x) * ease);
      fighter.node.alpha += ((fallen ? 0 : fighter.opacity) - fighter.node.alpha) * ease;
    }
    for (const card of cards.values()) {
      card.node.x += (card.x - card.node.x) * ease;
      card.node.y += (card.y - card.node.y) * ease;
      card.node.rotation += (card.angle - card.node.rotation) * ease;
      card.node.scale.set(card.node.scale.x + (card.scale - card.node.scale.x) * ease);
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
      plate(effectGraphics, 85, 74, 250, 32, 6).fill({ color: color.black, alpha: 0.94 })
        .stroke({ color: teamColor[latest.activeTeam], width: 1.5 });
      effectText.position.set(210, 90);
      effectText.text = `${teamName(latest.activeTeam).toUpperCase()} TO ACT`;
      effectText.style.fill = teamColor[latest.activeTeam];
      effectText.alpha = motion.matches ? 1 : Math.min(1, roundFlash * 3);
      effectText.visible = true;
    }
  });

  return {
    canvas,
    sync,
    controlAt(point: Position) {
      return controlHits.find((control) => hit(control, point))?.action;
    },
    cardAt(point: Position) {
      const ordered = [...cards.entries()].sort((a, b) => b[1].order - a[1].order);
      return ordered.find(([, { node }]) => {
        const dx = point.x - node.x;
        const dy = point.y - node.y;
        const sin = Math.sin(node.rotation);
        const cos = Math.cos(node.rotation);
        return hit({ x: -39, y: -59, width: 78, height: 111 }, {
          x: (dx * cos + dy * sin) / node.scale.x,
          y: (-dx * sin + dy * cos) / node.scale.y,
        });
      })?.[0];
    },
    destroy() {
      observer.disconnect();
      app.destroy({ removeView: true }, { children: true });
    },
  };
}
