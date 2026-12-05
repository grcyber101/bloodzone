import { Application, Container, Graphics } from "pixi.js";
import { isAura } from "../../engine/abilities";
import { auraArea, effectiveAttribute } from "../../engine/auras";
import { cardAllowedInPhase, cardDefinition } from "../../engine/cardDefinitions";
import { otherTeam, teamName } from "../../engine/config";
import type { CardDefinitionId, Position, ResolutionEvent, Unit } from "../../engine/types";
import { arenaArt, broadcastPlate, color, displayFont, label, obstacleArt, plate, resultPlate, teamColor, teamStrip, turnSwitch } from "./art";
import { arena, attackBadgePosition, cardContains, cardPreviewPlacement, cardPreviewSize, contains, cycleArea, dockHitArea, fighterCardPlacement, fitScene, handPlacement, liftedCardY, opponentCardPlacement, opponentPlate, ownPlate, promptRow, sceneWidth, tileCentre, turnArea, type Bounds } from "./layout";
import type { CardPeek, FighterPeek, SceneControl, SceneMatch } from "./model";
import type { FighterReadout } from "./fighterReadout";
import { compactCard, drawStatusSymbol, fullCard, handCard, loadCardTextures, opponentBack, updateCompactNumber } from "./cardArt";
import { battlefieldEffects, deployedPresentation, handPresentation } from "./cardPresentation";
import { arenaEnvironment, loadArenaEnvironment, loadArenaFloor } from "./arenaEnvironment";
import { atmospherePause, type AtmospherePause } from "./atmosphereTiming";
import { atmospherePreview } from "./atmospherePreview";

type CardNode = ReturnType<typeof handCard> & { definitionId: CardDefinitionId; team: SceneMatch["viewer"]; x: number; y: number; angle: number; scale: number; order: number };
type UnitNode = ReturnType<typeof compactCard> & {
  x: number;
  y: number;
  opacity: number;
  flags: string;
  shownDefence: number;
  targetDefence: number;
};
const deployedScale = 0.84;

function updateCompactCard(fighter: ReturnType<typeof compactCard>, unit: Unit, readout?: FighterReadout,
  effects = battlefieldEffects(readout), chargeReady = false) {
  const change = readout?.attackChange ?? 0;
  updateCompactNumber(fighter.attack, readout?.attack ?? unit.attack);
  fighter.attack.style.fill = change > 0 ? 0xffdf8b : change < 0 ? 0xe3baff : 0xfff6e9;
  const trim = fighter.trim.clear();
  if (change) trim.moveTo(-15, change > 0 ? 1 : -2).lineTo(-12, change > 0 ? -2 : 1)
    .lineTo(-9, change > 0 ? 1 : -2).stroke({ color: change > 0 ? 0xffdf8b : 0xe3baff, width: 1.5 });

  const g = fighter.status.clear();
  if (effects.cover) {
    g.moveTo(-17, -20).lineTo(-22, -15).lineTo(-22, -6)
      .moveTo(17, -20).lineTo(22, -15).lineTo(22, -6).stroke({ color: 0xe5d8e0, width: 1.85 });
  }
  if (effects.shield) {
    g.moveTo(-21, 0).quadraticCurveTo(-22, -15, -13, -19).quadraticCurveTo(0, -25, 13, -19)
      .quadraticCurveTo(22, -15, 21, 0).stroke({ color: 0x9ef5ff, width: 1.25, alpha: 0.9 });
  }
  if (effects.enrage) g.moveTo(-11, -19).lineTo(-6, -19).moveTo(6, -19).lineTo(11, -19)
    .stroke({ color: 0xff914b, width: 1.8 });
  if (effects.freeze || effects.previewFreeze) {
    const tint = effects.freeze ? 0xcdf5ff : 0x86a6be;
    g.poly([-19, -18, -9, -18, -15, -9, -14, -6, -19, -3]).fill({ color: tint, alpha: effects.freeze ? 0.34 : 0.16 });
    drawStatusSymbol(g, "freeze", -13, -14, tint);
  }
  if (effects.ensnare || effects.previewEnsnare) {
    const tint = effects.ensnare ? 0xead1ff : 0xb298ce;
    g.moveTo(-20, 0).lineTo(-8, -1).moveTo(9, -1).lineTo(20, -3).stroke({ color: tint, width: 1.1 });
    drawStatusSymbol(g, "ensnare", 13, -14, tint);
  }
  if (effects.inspire) drawStatusSymbol(g, "inspire", 15, -3, 0xc7f59d);
  if (effects.fear) drawStatusSymbol(g, "fear", -15, -3, 0xffb37d);
  if (chargeReady) drawStatusSymbol(g, "charge", 0, -15, color.ready);
}

export async function createMatchScene(host: HTMLElement) {
  const [textures, surroundings, floor] = await Promise.all([loadCardTextures(), loadArenaEnvironment(), loadArenaFloor()]);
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
  const environment = arenaEnvironment(surroundings);
  const terrain = new Container();
  const obstacles = new Graphics();
  const highlights = new Graphics();
  const auraField = new Graphics();
  const orders = new Graphics();
  const orderLabels = new Container();
  const ghosts = new Container();
  const fighters = new Container();
  const effects = new Container();
  const broadcast = new Container();
  const hands = new Container({ sortableChildren: true });
  const foreground = new Container({ sortableChildren: true });
  const controls = new Container();
  const rallyShade = new Graphics({ eventMode: "none" });
  const cardAim = new Graphics({ eventMode: "none" });
  root.addChild(environment.layer, terrain, environment.atmosphere.perimeter, auraField, obstacles, highlights, orders, ghosts, fighters, orderLabels, broadcast, effects, hands, controls, rallyShade, foreground, cardAim);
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
    environment.resize(h, fit);
    if (latest) {
      updateControls(latest);
      updateCards(latest, latestPeek);
      drawRallyFocus(latest);
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let inView = false;
  let floorReflections: Graphics | undefined;
  const atmosphere = environment.atmosphere;
  const diagnostics = import.meta.env.DEV && new URLSearchParams(window.location.search).get("atmosphere") === "preview"
    ? atmospherePreview(host, (effect) => {
      const reason = pauseReason();
      if (reason) return `Paused · ${reason}`;
      return atmosphere.trigger(effect) ? "" : "Spectator artwork unavailable.";
    })
    : undefined;
  function pauseReason(): AtmospherePause | undefined {
    return atmospherePause(motion.matches || !!diagnostics?.reduced, document.hidden, inView);
  }
  const pauseAtmosphere = () => {
    const light = atmosphere.update(0, false, false);
    if (floorReflections) floorReflections.alpha = light;
    diagnostics?.update(pauseReason(), false, atmosphere.flashCount);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!inView) pauseAtmosphere();
  });
  visibility.observe(host);
  document.addEventListener("visibilitychange", pauseAtmosphere);
  motion.addEventListener("change", pauseAtmosphere);
  const cards = new Map<string, CardNode>();
  const units = new Map<string, UnitNode>();
  const backing = new Container();
  const nameplates = new Graphics();
  function teamDisplay(bounds: Bounds) {
    const { x, y, width, height } = bounds;
    const midY = y + height / 2;
    const count = label("", 17, color.white, "900");
    count.style.fontFamily = displayFont;
    count.style.fontStyle = "italic";
    count.anchor.set(0.5);
    count.position.set(x + width - 46, midY);
    const resource = label("ACT", 8, color.muted);
    resource.anchor.set(0.5);
    resource.position.set(x + width - 22, midY);
    const team = label("", 14, color.white, "900");
    team.style.fontFamily = displayFont;
    team.style.fontStyle = "italic";
    team.style.letterSpacing = 0.65;
    team.anchor.set(0, 0.5);
    team.position.set(x + 15, midY);
    const status = label("", 10, color.white, "600");
    status.anchor.set(0.5);
    status.position.set(x + width / 2, midY);
    return { bounds, count, resource, team, status, total: -1, pulse: 0 };
  }
  const topTeam = teamDisplay(opponentPlate);
  const bottomTeam = teamDisplay(ownPlate);
  broadcast.addChild(backing, nameplates);
  for (const team of [topTeam, bottomTeam]) broadcast.addChild(team.team, team.status, team.count, team.resource);
  const availabilityMarks = new Graphics();
  const availabilityText = label("", 10);
  availabilityText.anchor.set(0.5);
  broadcast.addChild(availabilityMarks, availabilityText);

  const effectGraphics = new Graphics();
  const effectText = label("", 21, color.white, "900");
  effectText.anchor.set(0.5);
  const turnGraphic = new Graphics();
  turnGraphic.visible = false;
  let turnGraphicTint = -1;
  const turnText = label("", 21, color.white, "900");
  turnText.style.fontFamily = displayFont;
  turnText.style.fontStyle = "italic";
  turnText.style.letterSpacing = 2;
  turnText.anchor.set(0.5);
  effects.addChild(effectGraphics, effectText, turnGraphic, turnText);
  const forecastBacking = new Graphics();
  const forecast = label("", 12, 0xffc1c6, "900");
  forecast.anchor.set(0.5);
  const abilitySummary = label("", 11, color.white, "800");
  abilitySummary.style.wordWrap = true;
  abilitySummary.style.wordWrapWidth = 280;
  abilitySummary.anchor.set(0.5);
  effects.addChild(forecastBacking, forecast, abilitySummary);
  const result = new Container();
  const resultBack = resultPlate(new Graphics());
  const resultKicker = label("BLOODZONE  /  FINAL RESULT", 11, 0xff879a, "900");
  resultKicker.anchor.set(0.5);
  resultKicker.y = -20;
  const resultTitle = label("", 32, color.white, "900");
  resultTitle.style.fontFamily = displayFont;
  resultTitle.style.fontStyle = "italic";
  resultTitle.style.letterSpacing = 1.5;
  resultTitle.anchor.set(0.5);
  resultTitle.y = 10;
  result.addChild(resultBack, resultKicker, resultTitle);
  result.position.set(210, 352);
  broadcast.addChild(result);

  const controlNodes = Array.from({ length: 3 }, () => {
    const graphics = new Graphics();
    const text = label("", 14);
    text.anchor.set(0.5);
    controls.addChild(graphics, text);
    return { graphics, text, visible: false };
  });
  const controlHits: (Bounds & { action: SceneControl })[] = [];
  const confirmGlow = new Graphics();
  confirmGlow.visible = false;
  controls.addChild(confirmGlow);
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
  let confirmFlash = 0;
  let latest: SceneMatch | undefined;
  let latestPeek: CardPeek | null = null;
  let inspectionKey = "";
  let inspection: Container | undefined;
  let inspectedAlpha = 0;
  let inspectionScale = 1;
  let auraFieldKey = "";
  resize();

  function drawTerrain(match: SceneMatch) {
    const size = `${match.width}:${match.height}`;
    if (dimensions !== size) {
      for (const child of terrain.removeChildren()) child.destroy({ children: true });
      const art = arenaArt(match.width, match.height, floor);
      floorReflections = art.reflections;
      floorReflections.alpha = atmosphere.staticFloor;
      terrain.addChild(art.layer);
      dimensions = size;
    }
    const state = match.tiles.map((t) => +t.obstacle + 2 * +t.deployment + 4 * +t.move + 8 * +(t.attack || t.previewHit)
      + 16 * +t.targetLater + 32 * +t.cardTile + 64 * +t.cardPreviewTile + 128 * +t.firingTile + 256 * +t.retreat).join(",");
    const signature = `${match.viewer}:${state}`;
    if (arenaDrawing === signature) return;
    arenaDrawing = signature;
    obstacles.clear();
    highlights.clear();
    for (const t of match.tiles) {
      const p = tileCentre(t.p);
      if (t.obstacle) obstacleArt(obstacles, p.x, p.y);
      const cardTile = t.cardTile;
      const tint = t.retreat ? 0xc397ff : t.attack || t.previewHit ? 0xff596a : cardTile ? color.ready
        : t.move || t.deployment ? teamColor[match.viewer] : t.firingTile ? 0xff596a : undefined;
      const edge = arena.tile / 2 - 2;
      if (tint !== undefined) {
        const shape = plate(highlights, p.x - edge, p.y - edge, edge * 2, edge * 2, 5);
        const emptyFiringTile = t.firingTile && !t.attack && !t.previewHit;
        shape.fill({ color: tint, alpha: t.cardPreviewTile ? 0.36 : emptyFiringTile || (t.deployment && !cardTile) ? 0.10 : 0.18 });
        if (cardTile || t.move || t.retreat || t.attack || t.previewHit || t.firingTile)
          shape.stroke({ color: tint, width: t.cardPreviewTile || t.attack ? 2 : 1, alpha: emptyFiringTile ? 0.48 : t.move ? 0.65 : 0.9 });
        if (emptyFiringTile) highlights.circle(p.x + (t.move ? 11 : 0), p.y - (t.move ? 11 : 0), 2.5)
          .stroke({ color: 0xff596a, width: 1, alpha: 0.76 });
        if (t.move) highlights.circle(p.x, p.y, 3).fill(tint);
        if (t.retreat) highlights.moveTo(p.x - 5, p.y - 2).lineTo(p.x, p.y + 3).lineTo(p.x + 5, p.y - 2)
          .stroke({ color: tint, width: 1.6 });
        if (cardTile) highlights.poly([p.x, p.y - 5, p.x + 5, p.y, p.x, p.y + 5, p.x - 5, p.y]).fill(tint);
      }
      if (t.targetLater) {
        highlights.moveTo(p.x - edge, p.y - edge + 10).lineTo(p.x - edge, p.y - edge).lineTo(p.x - edge + 10, p.y - edge)
          .moveTo(p.x + edge, p.y + edge - 10).lineTo(p.x + edge, p.y + edge).lineTo(p.x + edge - 10, p.y + edge)
          .stroke({ color: 0xff97b8, width: 1.25, alpha: 0.46 });
      }
    }
  }

  function drawPreview(match: SceneMatch) {
    const signature = JSON.stringify([match.ghost, match.ghostReadout, match.cardGhost, match.cardGhostReadout, match.cardObstacle, match.route, match.retreatRoute,
      match.aim, match.forecastLines, match.rallyPreview, match.attackOrder, match.activationTag]);
    if (previewDrawing === signature) return;
    previewDrawing = signature;
    orders.clear();
    for (const child of orderLabels.removeChildren()) child.destroy({ children: true });
    forecastBacking.clear();
    forecast.visible = !!match.aim;
    abilitySummary.visible = match.forecastLines.length > 0;
    for (const child of ghosts.removeChildren()) child.destroy({ children: true });
    for (const unit of [match.ghost, match.cardGhost]) {
      if (!unit) continue;
      const isOrigin = unit === match.ghost;
      const readout = isOrigin ? match.ghostReadout : match.cardGhostReadout;
      const art = compactCard(textures, unit, readout);
      if (!isOrigin) updateCompactCard(art, unit, readout);
      const ghost = art.node;
      ghost.scale.set(deployedScale);
      const p = tileCentre(unit);
      ghost.position.set(p.x, p.y);
      ghost.alpha = isOrigin ? 0.32 : 0.65;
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
      const tint = teamColor[match.viewer];
      orders.stroke({ color: tint, width: 2.5, alpha: 0.86 });
      for (const waypoint of path.slice(0, -1)) orders.circle(waypoint.x, waypoint.y, 3).fill(tint);
    }
    if (match.retreatRoute?.length) {
      const [start, ...path] = match.retreatRoute.map(tileCentre);
      orders.moveTo(start.x, start.y);
      for (const p of path) orders.lineTo(p.x, p.y);
      orders.stroke({ color: 0xc397ff, width: 2.5, alpha: 0.9 });
      const end = path.at(-1)!;
      orders.circle(end.x, end.y, 11).stroke({ color: 0xc397ff, width: 2.5 });
    }
    if (match.activationTag || (match.attackOrder?.length ?? 0) > 1) {
      for (const attack of match.attackOrder ?? []) {
        const a = tileCentre(attack.from);
        const b = tileCentre(attack.to);
        orders.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: 0xff596a, width: 1.5, alpha: 0.68 });
        const directKO = attack.knockouts.some((unit) => unit.x === attack.to.x && unit.y === attack.to.y);
        const number = label(directKO ? `${attack.index} KO` : String(attack.index), 10, 0xffa2ad, "900");
        const marker = new Graphics();
        const width = number.width + 8;
        marker.rect(-3, -2, width, 14).fill(0x241522).stroke({ color: 0xff596a, width: 1 });
        const node = new Container();
        node.addChild(marker, number);
        node.position.set(b.x - width / 2 + 3, b.y - 18);
        orderLabels.addChild(node);
      }
    }
    if (match.aim) {
      const a = tileCentre(match.aim.from);
      const b = tileCentre(match.aim.to);
      orders.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: 0xff596a, width: 2, alpha: 0.8 });
      orders.circle(b.x, b.y, 17).stroke({ color: 0xff596a, width: 2 });
      const { current, remaining, knockout, amount, absorbed } = match.aim;
      forecast.text = absorbed ? `SHIELD ABSORBS ${absorbed} · DEF ${current} → ${knockout ? "KO" : remaining}`
        : `−${amount ?? 0}   DEF ${current} → ${knockout ? "KO" : remaining}`;
      forecast.style.fill = absorbed ? 0x91defd : knockout ? 0xffa2ad : 0xffd4d7;
      const width = Math.ceil(forecast.width) + 16;
      const occupied = match.tiles.flatMap((tile) => tile.unit ? [tileCentre(tile.p)] : []);
      const badge = attackBadgePosition(b, width, [...occupied, b]);
      forecast.position.set(badge.x, badge.y);
      plate(forecastBacking, badge.x - width / 2, badge.y - 10, width, 20, 5)
        .fill(knockout ? 0x551b2b : 0x211821).stroke({ color: knockout ? 0xff596a : 0xb96472, width: 1 });
    }
    if (match.rallyPreview && match.cardGhost) {
      const from = tileCentre(match.cardGhost);
      const target = tileCentre(match.rallyPreview);
      orders.moveTo(from.x, from.y).lineTo(target.x, target.y).stroke({ color: 0x91defd, width: 2, alpha: 0.8 });
      orders.circle(target.x, target.y, 17).stroke({ color: 0x91defd, width: 2 });
    }
    if (abilitySummary.visible) {
      abilitySummary.text = match.forecastLines.join("\n");
      const y = match.aim && tileCentre(match.aim.to).y < (arena.y + ownPlate.y) / 2
        ? ownPlate.y - abilitySummary.height / 2 - 26 : arena.y + abilitySummary.height / 2 + 12;
      abilitySummary.position.set(sceneWidth / 2, y);
      const width = abilitySummary.width + 20;
      const height = abilitySummary.height + 12;
      plate(forecastBacking, (sceneWidth - width) / 2, y - height / 2, width, height, 5)
        .fill({ color: 0x191824, alpha: 0.94 }).stroke({ color: 0xb96472, width: 1 });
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
      display.status.text = secondary;
    };
    show(topTeam, enemy, match.opposingActions, `${match.opposingUnits} ACTIVE`);
    show(bottomTeam, match.viewer, match.ownActions, match.winner ? `${match.ownUnits} ACTIVE`
      : match.handover ? "PASS DEVICE" : !match.turn ? "OPENING SETUP"
      : match.activeTeam === match.viewer ? match.activationTag ?? "YOUR TURN" : "OPPONENT TURN");
    availabilityMarks.clear();
    availabilityText.text = "";
    const showReady = !!match.turn && !match.winner && !match.handover;
    const x = ownPlate.x + ownPlate.width / 2;
    const centreY = ownPlate.y + ownPlate.height / 2;
    const y = centreY + 6;
    bottomTeam.status.y = showReady ? centreY - 5 : centreY;
    if (showReady) {
      const tint = teamColor[match.viewer];
      if (match.ownUnits > 7) {
        availabilityText.text = `${match.ready}/${match.ownUnits} READY`;
        availabilityText.position.set(x, y);
        availabilityText.style.fill = tint;
        availabilityText.style.fontSize = 8;
      } else {
        for (let i = 0; i < match.ownUnits; i++) {
          const pip = availabilityMarks.circle(x + (i - (match.ownUnits - 1) / 2) * 8, y, 2.2);
          if (i < match.ready) pip.fill(tint);
          else pip.stroke({ color: 0xa69da9, width: 1 });
        }
      }
      if (match.cycleFighter) availabilityMarks.moveTo(x + 36, y - 4).lineTo(x + 40, y).lineTo(x + 36, y + 4)
        .stroke({ color: tint, width: 1.3, alpha: 0.8 });
    }
    const teams = `${match.viewer}:${match.activeTeam}`;
    if (teams !== teamDrawing) {
      teamDrawing = teams;
      nameplates.clear();
      for (const [display, team] of [[topTeam, enemy], [bottomTeam, match.viewer]] as const) {
        teamStrip(nameplates, display.bounds, teamColor[team], team === match.activeTeam);
      }
    }
    const backKey = `${enemy}:${match.opposingCount}`;
    if (backKey === backDrawing) return;
    backDrawing = backKey;
    for (const child of backing.removeChildren()) child.destroy({ children: true });
    for (let index = 0; index < match.opposingCount; index++) {
      const { x, y, rotation } = opponentCardPlacement(index, match.opposingCount);
      const back = opponentBack(textures, teamColor[enemy]);
      back.position.set(x, y);
      back.rotation = rotation;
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
      if (!card || card.definitionId !== instance.definitionId || card.team !== match.viewer) {
        card?.node.destroy({ children: true });
        const art = handCard(textures, instance, match.viewer);
        const { node } = art;
        node.position.set(x, y);
        node.rotation = angle;
        node.scale.set(scale);
        card = { ...art, definitionId: instance.definitionId, team: match.viewer, x, y, angle, scale, order: index };
        hands.addChild(node);
        cards.set(instance.id, card);
      }
      const drag = match.drag?.cardId === instance.id ? match.drag : undefined;
      const selected = match.selectedCardId === instance.id;
      const held = peek?.cardId === instance.id;
      card.name.visible = match.hand.length < 8 || index === match.hand.length - 1 || !!drag;
      card.code.visible = !card.name.visible;
      const definition = cardDefinition(instance);
      card.node.alpha = definition.cost <= match.ownActions && cardAllowedInPhase(definition, match.phase) ? 1 : 0.59;
      const parent = drag ? foreground : hands;
      if (card.node.parent !== parent) parent.addChild(card.node);
      card.order = drag ? 45 : held ? 20 : index;
      card.node.zIndex = card.order;
      card.x = drag ? Math.max(41, Math.min(379, drag.x + 12)) : x;
      card.y = drag ? Math.max(53, drag.y - 84) : liftedCardY(rest, held ? 17 : selected ? 9 : 0);
      card.angle = drag ? -0.1 : angle;
      card.scale = drag ? 0.92 : scale;
      if (drag) card.node.position.set(card.x, card.y);
    });
  }

  function updateInspection(match: SceneMatch, peek: CardPeek | null, fighterPeek: FighterPeek | null) {
    const card = peek ? match.hand.find((entry) => entry.id === peek.cardId) : undefined;
    const affordable = card ? cardDefinition(card).cost <= match.ownActions : false;
    const allowed = !!card && cardAllowedInPhase(cardDefinition(card), match.phase);
    const tile = fighterPeek && match.tiles.find(({ unit }) => unit?.id === fighterPeek.unitId);
    const unit = tile?.unit;
    const readout = unit && (match.inspectProjection(unit) ?? tile.readout);
    const fighter = unit && readout && deployedPresentation(unit, readout);
    const signature = card ? `${card.id}:${card.definitionId}:${card.deck}:${match.viewer}:${affordable}:${allowed}`
      : fighter && unit ? JSON.stringify([unit.id, fighter]) : "";
    const position = peek ? cardPreviewPlacement(peek.origin) : fighterPeek && fighterCardPlacement(fighterPeek.origin);
    if (signature === inspectionKey) {
      if (inspection && position) inspection.position.set(position.x, position.y);
      return;
    }
    inspectionKey = signature;
    const wasVisible = !!inspection;
    inspection?.destroy({ children: true });
    inspection = undefined;
    if (!position) return;
    if (card) inspection = fullCard(textures, handPresentation(card, match.viewer),
      !allowed ? "COMBAT ONLY" : !affordable ? "NOT ENOUGH ACTIONS" : undefined).node;
    else if (fighter) inspection = fullCard(textures, fighter).node;
    else return;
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

  function drawAuraArea(match: SceneMatch, peek: FighterPeek | null) {
    const id = peek?.unitId ?? match.inspectingUnit?.id ?? match.selectedUnit?.id;
    const focus = id ? match.tiles.find((tile) => tile.unit?.id === id) : undefined;
    const source = focus?.unit;
    const auras = focus?.traits?.abilities.map(({ definition }) => definition).filter(isAura) ?? [];
    const recipients = source && auras.length ? match.tiles.filter(({ readout }) =>
      readout?.effects.some(({ sourceId, kind }) => sourceId === source.id && auras.some((aura) => aura.kind === kind))) : [];
    const vision = peek && source && !match.selectedCardId && !match.selectedUnit ? match.inspectVision(source) : [];
    const signature = source && !match.resolving ? JSON.stringify([source.x, source.y, auras.map(({ kind }) => kind),
      recipients.map(({ p }) => p), vision]) : "";
    if (signature === auraFieldKey) return;
    auraFieldKey = signature;
    auraField.clear();
    if (!source || !signature) return;
    for (const tile of vision) {
      const { x, y } = tileCentre(tile);
      auraField.circle(x, y, 2).fill({ color: 0xe0bd9a, alpha: 0.58 });
    }
    if (!auras.length) return;
    const tint = auras.some(({ kind }) => kind === "fear") ? 0xe9ac74 : auras.some(({ kind }) => kind === "inspire") ? 0xadd895 : 0xadc5e6;
    for (const tile of auraArea(match, source)) {
      const { x, y } = tileCentre(tile);
      auraField.rect(x - 17, y - 17, 34, 34)
        .fill({ color: tint, alpha: 0.11 }).stroke({ color: tint, width: 1, alpha: 0.55 });
    }
    for (const { p } of recipients) {
      const { x, y } = tileCentre(p);
      auraField.moveTo(x - 18, y - 10).lineTo(x - 18, y - 18).lineTo(x - 10, y - 18)
        .moveTo(x + 18, y + 10).lineTo(x + 18, y + 18).lineTo(x + 10, y + 18)
        .stroke({ color: tint, width: 2.2 });
    }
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
        fighter = { ...compactCard(textures, unit, tile.readout), x, y, opacity: 1, flags: "", shownDefence: unit.defence, targetDefence: unit.defence };
        fighter.node.position.set(x, y);
        fighter.node.scale.set(motion.matches ? deployedScale : 0.48);
        fighters.addChild(fighter.node);
        units.set(unit.id, fighter);
      }
      fighter.x = x;
      fighter.y = y;
      const inspected = match.inspectingUnit?.id === unit.id;
      fighter.opacity = tile.completed ? 0.94 : 1;
      fighter.targetDefence = unit.defence;
      if (match.event?.kind !== "damage" || motion.matches) fighter.shownDefence = unit.defence;
      const flags = `${tile.active}${tile.available}${tile.waiting}${tile.charge}${tile.attack}${tile.previewHit}${inspected}${tile.completed}`;
      const effects = battlefieldEffects(tile.readout, tile.previewStatuses);
      const statusFlags = JSON.stringify([flags, tile.readout?.attack, tile.readout?.attackChange, effects]);
      if (statusFlags === fighter.flags) continue;
      fighter.flags = statusFlags;
      fighter.ring.clear();
      updateCompactCard(fighter, unit, tile.readout, effects, tile.charge);
      if (tile.active || tile.available || tile.attack || tile.waiting || tile.previewHit || inspected || tile.completed) {
        const tint = tile.attack || tile.previewHit ? 0xff596a : tile.active || inspected ? teamColor[unit.player] : color.ready;
        if (tile.active || inspected || tile.attack || tile.previewHit) fighter.ring
          .moveTo(-23, -12).lineTo(-23, -23).lineTo(-12, -23)
          .moveTo(12, 23).lineTo(23, 23).lineTo(23, 12)
          .stroke({ color: tint, width: tile.active ? 2.25 : 1.6 });
        if (tile.waiting) {
          fighter.trim.circle(0, 17.5, 4.2).fill(color.black).stroke({ color: color.white, width: 0.9 });
          fighter.trim.moveTo(0, 15).lineTo(0, 17.7).lineTo(2, 18.5).stroke({ color: color.white, width: 0.9 });
        } else if (tile.completed) {
          fighter.trim.moveTo(-3, 17).lineTo(-0.5, 19.5).lineTo(3.5, 15).stroke({ color: 0xb0a9b2, width: 1.35 });
        } else if (tile.active || tile.available) fighter.trim.rect(-3.5, 20, 7, 2).fill(tile.active ? tint : color.ready);
      }
    }
    for (const [id, fighter] of units) {
      if (present.has(id)) continue;
      if (match.defeatedFighters.includes(id)) continue;
      fighter.node.destroy({ children: true });
      units.delete(id);
    }
  }

  function updateControls(match: SceneMatch) {
    controlHits.length = 0;
    controlHits.push({ ...turnArea, action: match.turnControl });
    const touch = Math.max(56, Math.min(68, 44 / root.scale.x));
    let x = promptRow.x;
    for (const action of match.controls) {
      const width = Math.max(touch, action.label.length * 7.6 + 24);
      controlHits.push({ x, y: promptRow.y, width, height: promptRow.height, action });
      x += width + 5;
    }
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
      const turn = index === 0;
      graphics.clear();
      if (turn) {
        turnSwitch(graphics, area, !!action.disabled, !!action.emphasis);
      } else {
        const primary = action.label !== "Cancel";
        const accent = primary ? 0xe76b87 : 0xa599ae;
        broadcastPlate(graphics, area, !action.disabled && primary ? 0x38202f : 0x201c27,
          accent, action.disabled ? 0.45 : 0.85);
      }
      text.text = action.label.toUpperCase();
      text.style.fontSize = turn && action.label.length > 9 ? 11 : 13;
      text.style.letterSpacing = turn ? 0.55 : 0.35;
      text.style.fill = action.disabled ? color.muted : color.white;
      text.position.set(x + width / 2 - (turn ? 9 : 0), y + height / 2);
    });
  }

  function drawRallyFocus(match: SceneMatch) {
    rallyShade.visible = match.rallyFocus;
    if (!match.rallyFocus) return;
    const scale = root.scale.x;
    rallyShade.clear().rect(-root.x / scale, -root.y / scale, app.screen.width / scale, app.screen.height / scale)
      .fill({ color: color.black, alpha: 0.68 });
    for (const tile of match.tiles) {
      if (!tile.cardTile || tile.disabled) continue;
      const { x, y } = tileCentre(tile.p);
      rallyShade.roundRect(x - arena.tile / 2 + 1, y - arena.tile / 2 + 1, arena.tile - 2, arena.tile - 2, 4).cut();
    }
    for (const { x, y, width, height, action } of controlHits) {
      if (!action.disabled) rallyShade.roundRect(x - 1, y - 1, width + 2, height + 2, 3).cut();
    }
  }

  let cardAimKey = "";
  function drawCardAim(aim: SceneMatch["cardAim"]) {
    const signature = aim ? `${aim.tile.x},${aim.tile.y}:${aim.valid}` : "";
    if (signature === cardAimKey) return;
    cardAimKey = signature;
    cardAim.clear();
    if (!aim) return;

    const { x, y } = tileCentre(aim.tile);
    const half = arena.tile / 2 + 2;
    if (aim.valid) {
      cardAim.rect(x - half + 2, y - half + 2, arena.tile, arena.tile)
        .fill({ color: color.ready, alpha: 0.15 });
      const corners = () => {
        for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
          const cx = x + half * dx;
          const cy = y + half * dy;
          cardAim.moveTo(cx - 10 * dx, cy).lineTo(cx, cy).lineTo(cx, cy - 10 * dy);
        }
        return cardAim;
      };
      corners().stroke({ color: color.black, width: 5, join: "round" });
      corners().stroke({ color: color.ready, width: 2.4, join: "round" });
    } else {
      const tint = 0xa59aa4;
      const bx = x + half;
      const by = y + half;
      cardAim.roundRect(x - half, y - half, half * 2, half * 2, 3).stroke({ color: tint, width: 1.5 });
      cardAim.circle(bx, by, 6).fill(color.black).stroke({ color: tint, width: 1.2 });
      cardAim.moveTo(bx - 2.3, by - 2.3).lineTo(bx + 2.3, by + 2.3)
        .moveTo(bx - 2.3, by + 2.3).lineTo(bx + 2.3, by - 2.3).stroke({ color: tint, width: 1.5 });
    }
  }

  function sync(match: SceneMatch, peek: CardPeek | null = null, fighterPeek: FighterPeek | null = null) {
    if (match.confirmed && !latest?.confirmed) confirmFlash = 1;
    latest = match;
    latestPeek = match.cardsLocked || match.drag ? null : peek;
    if (event !== match.event) {
      event = match.event;
      eventAge = 0;
      effectGraphics.clear();
      effectText.visible = false;
    }
    const turn = `${match.turn}:${match.activeTeam}`;
    if (roundKey !== turn) {
      if (roundKey && match.turn) roundFlash = 1;
      roundKey = turn;
    }
    drawTerrain(match);
    drawAuraArea(match, fighterPeek);
    drawPreview(match);
    drawTeams(match);
    updateCards(match, latestPeek);
    updateInspection(match, latestPeek, fighterPeek);
    updateUnits(match);
    updateControls(match);
    drawRallyFocus(match);
    drawCardAim(match.cardAim);
    result.visible = !!match.winner;
    if (match.winner) {
      resultTitle.text = match.winner === "draw" ? "DRAW" : `${teamName(match.winner).toUpperCase()} WINS`;
      resultTitle.style.fill = match.winner === "draw" ? color.white : teamColor[match.winner];
    }
  }

  app.ticker.add((tick) => {
    if (!latest) return;
    const dt = Math.min(40, tick.deltaMS);
    const reason = pauseReason();
    const impact = eventAge === 0 && (event?.kind === "shot" || event?.kind === "damage");
    const light = atmosphere.update(Math.min(100, tick.elapsedMS), !reason, latest.resolving, impact);
    if (floorReflections) floorReflections.alpha = light;
    diagnostics?.update(reason, latest.resolving || atmosphere.preview === "combat", atmosphere.flashCount, atmosphere.preview);
    const ease = motion.matches ? 1 : 1 - Math.exp(-dt / 58);
    const movementEase = event?.kind === "move" && !motion.matches ? 1 - Math.exp(-dt / (latest.eventMs / 4)) : ease;
    for (const [id, fighter] of units) {
      fighter.node.x += (fighter.x - fighter.node.x) * movementEase;
      fighter.node.y += (fighter.y - fighter.node.y) * movementEase;
      const fallen = latest.defeatedFighters.includes(id);
      const scale = fallen ? 0.43 : deployedScale;
      fighter.node.scale.set(fighter.node.scale.x + (scale - fighter.node.scale.x) * ease);
      fighter.node.alpha += ((fallen ? 0 : fighter.opacity) - fighter.node.alpha) * ease;
      fighter.shownDefence += (fighter.targetDefence - fighter.shownDefence) * (motion.matches ? 1 : 1 - Math.exp(-dt / 36));
      updateCompactNumber(fighter.defence, Math.round(fighter.shownDefence));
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
    if (confirmFlash > 0 || confirmGlow.visible) {
      confirmFlash = Math.max(0, confirmFlash - dt / 190);
      confirmGlow.clear();
      confirmGlow.visible = confirmFlash > 0;
      if (confirmGlow.visible) plate(confirmGlow, turnArea.x, turnArea.y, turnArea.width, turnArea.height, 8)
        .stroke({ color: 0xffd3d9, width: 2, alpha: motion.matches ? 0.8 : confirmFlash });
    }
    if (roundFlash > 0 || turnText.visible) {
      roundFlash = Math.max(0, roundFlash - dt / (latest.fast ? 175 : 500));
      turnGraphic.visible = turnText.visible = roundFlash > 0 && !latest.winner;
      if (turnText.visible) {
        const tint = teamColor[latest.activeTeam];
        const x = motion.matches ? 52 : 52 - Math.max(0, roundFlash - 0.78) * 86;
        if (turnGraphicTint !== tint) {
          turnGraphicTint = tint;
          broadcastPlate(turnGraphic.clear(), { x: 0, y: arena.y + 7, width: 316, height: 33 }, 0x150e1b, tint);
          turnGraphic.rect(17, arena.y + 15, 3, 17).fill(tint);
        }
        turnGraphic.x = x;
        turnText.position.set(x + 158, arena.y + 23);
        const ownership = latest.manual ? `${teamName(latest.activeTeam).toUpperCase()} TURN`
          : latest.activeTeam === latest.viewer ? "YOUR TURN" : "OPPONENT TURN";
        turnText.text = `R${latest.turn}   ${ownership}`;
        turnText.style.fill = tint;
        turnGraphic.alpha = turnText.alpha = motion.matches ? 1 : Math.min(1, roundFlash * 4);
      }
    }
    if (!event && !effectText.visible) return;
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
        const attacker = event.state.units.find((unit) => unit.id === action.unitId);
        const progress = motion.matches ? 1 : Math.min(1, phase * 2.7);
        if (attacker && effectiveAttribute(event.state, attacker, "range") === 1) {
          const reach = motion.matches ? 1 : Math.sin(Math.PI * phase);
          const hitX = a.x + (p.x - a.x) * (0.62 + 0.38 * reach);
          const hitY = a.y + (p.y - a.y) * (0.62 + 0.38 * reach);
          effectGraphics.moveTo(hitX - 10, hitY + 7).lineTo(hitX + 9, hitY - 7)
            .moveTo(hitX - 6, hitY + 11).lineTo(hitX + 12, hitY - 2)
            .stroke({ color: tint, width: 3, alpha: 1 - phase });
        } else {
          const tipX = a.x + (p.x - a.x) * progress;
          const tipY = a.y + (p.y - a.y) * progress;
          const tail = Math.max(0, progress - 0.65);
          effectGraphics.moveTo(a.x + (p.x - a.x) * tail, a.y + (p.y - a.y) * tail).lineTo(tipX, tipY)
            .stroke({ color: tint, width: 3, alpha: 1 - phase });
          effectGraphics.circle(tipX, tipY, 2.6).fill({ color: color.white, alpha: 1 - phase });
          if (phase < 0.48) effectGraphics.circle(a.x, a.y, 8 * (1 - phase)).fill({ color: color.white, alpha: 0.8 });
        }
      } else if (["damage", "knockout", "card", "ability"].includes(event.kind)) {
        const tint = event.status ? event.status.kind === "freeze" ? 0xbceaff : 0xdfb4ff
          : event.feedback?.includes("SHIELD") ? 0x91defd : event.trigger ? 0xffb46a
          : event.kind === "card" ? teamColor[latest.activeTeam] : 0xff6b76;
        effectGraphics.circle(p.x, p.y, 9 + (motion.matches ? 0 : phase * 20)).stroke({ color: tint, width: 2, alpha: 1 - phase });
        if (event.status) for (const extra of event.actions.slice(1)) {
          const centre = tileCentre(extra.to);
          effectGraphics.circle(centre.x, centre.y, 9 + (motion.matches ? 0 : phase * 20)).stroke({ color: tint, width: 2, alpha: 1 - phase });
        }
        if (event.kind !== "card" && phase < 0.45) effectGraphics.circle(p.x, p.y, 16).fill({ color: tint, alpha: 0.45 - phase });
        if (event.kind === "knockout") {
          const r = 7 + (motion.matches ? 0 : phase * 9);
          for (const victim of event.knockouts ?? []) {
            const { x, y } = tileCentre(victim);
            effectGraphics.moveTo(x - r, y - r).lineTo(x + r, y + r)
              .moveTo(x + r, y - r).lineTo(x - r, y + r).stroke({ color: tint, width: 2, alpha: 1 - phase });
          }
        } else if (event.trigger && event.kind === "damage") {
          effectGraphics.moveTo(a.x, a.y).lineTo(p.x, p.y).stroke({ color: tint, width: 1.8, alpha: 1 - phase });
        }
        const impact = event.kind === "knockout" ? "KO" : event.kind === "card" ? "✦"
          : [event.trigger === "ensnare" ? undefined : event.trigger?.toUpperCase(), event.kind === "damage" && !event.damage?.absorbed ? `−${action.amount}` : undefined,
            event.feedback].filter(Boolean).join(" · ");
        effectText.text = impact;
        effectText.style.fontSize = impact.length > 8 ? 11 : 21;
        effectText.style.fill = tint;
        effectText.position.set(Math.max(effectText.width / 2 + 6, Math.min(sceneWidth - effectText.width / 2 - 6, p.x)),
          p.y - 12 - (motion.matches ? 0 : phase * 13));
        effectText.alpha = 1 - phase * 0.5;
        effectText.visible = true;
      }
    }
  });

  function cardAt(point: Position) {
    const ordered = [...cards.entries()].sort((a, b) => b[1].order - a[1].order);
    const visibleCard = ordered.find(([, { node }]) => cardContains(point, {
      x: node.x, y: node.y, rotation: node.rotation, scale: node.scale.x,
    }))?.[0];
    if (visibleCard) return visibleCard;
    const hand = latest?.hand ?? [];
    for (let i = hand.length - 1; i >= 0; i--)
      if (cardContains(point, handPlacement(i, hand.length, handGap))) return hand[i].id;
  }

  return {
    canvas,
    sync,
    controlAt(point: Position) {
      const dockControl = controlHits.find((control) => contains(control, point));
      if (dockControl) return dockControl.action;
      const paddedDockControl = controlHits.find((control) => contains(dockHitArea(control, root.scale.x), point));
      if (paddedDockControl && (latest?.cardsLocked || !cardAt(point))) return paddedDockControl.action;
      if (latest?.cycleFighter && contains({ ...cycleArea, height: Math.max(cycleArea.height, 44 / root.scale.x) }, point) &&
          (latest.cardsLocked || !cardAt(point))) return latest.cycleFighter;
    },
    cardAt,
    destroy() {
      observer.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", pauseAtmosphere);
      motion.removeEventListener("change", pauseAtmosphere);
      diagnostics?.destroy();
      app.destroy({ removeView: true }, { children: true });
    },
  };
}
