import { loadPit, paintPit, physicalObstacle } from "./pitArt";
import { printedScale } from "./pitGeometry";
import { venueLayout, rearRail, frontRail } from "./layout";
import { loadImage } from "../assetPool";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import { Application, Container, Graphics, Sprite } from "pixi.js";
import { auraArea, auraSources } from "../../engine/auras";
import { cardAllowedInPhase, cardDefinition } from "../../engine/cardDefinitions";
import { otherTeam, teamName } from "../../engine/config";
import type { CardDefinitionId, Position, ResolutionEvent, Unit } from "../../engine/types";
import { arenaArt, floorLighting, broadcastPlate, color, displayFont, label, plate, resultPlate, teamColor } from "./art";
import { attackBadgePosition, boardPoint, boardQuad, rowScale, boardTileCentre, cardContains, cardPreviewPlacement, cardPreviewSize, contains, dockHitArea, fighterCardPlacement, fitScene, handPlacement, liftedCardY, opponentCardPlacement, sceneWidth, type Bounds } from "./layout";
import type { CardPeek, FighterPeek, SceneControl, SceneMatch } from "./model";
import type { FighterReadout } from "./fighterReadout";
import { compactCard, drawStatusSymbol, fullCard, handCard, loadCardTextures, opponentBack, updateCompactNumber } from "./cardArt";
import { battlefieldEffects, deployedPresentation, handPresentation } from "./cardPresentation";
import { glowTexture } from "./arenaAtmosphere";
import { arenaEnvironment, loadVenue } from "./arenaEnvironment";
import { atmospherePause, type AtmospherePause } from "./atmosphereTiming";
import { atmospherePreview } from "./atmospherePreview";
import { combatEffects, movementProgress } from "./combatEffects";
import type { CombatCue } from "./combatCues";
import { terrainFootprintArt, terrainTileArt } from "./terrainArt";
import { battlefieldAuraFields, drawBattlefieldFields } from "./battlefieldAuras";

type CardNode = ReturnType<typeof handCard> & { definitionId: CardDefinitionId; team: SceneMatch["viewer"]; x: number; y: number; angle: number; scale: number; order: number };
type UnitNode = ReturnType<typeof compactCard> & {
  x: number;
  y: number;
  opacity: number;
  flags: string;
  shownDefence: number;
  targetDefence: number;
};

function updateCompactCard(fighter: ReturnType<typeof compactCard>, unit: Unit, readout?: FighterReadout,
  effects = battlefieldEffects(readout), chargeReady = false) {
  const change = readout?.attackChange ?? 0;
  updateCompactNumber(fighter.attack, readout?.attack ?? unit.attack);
  fighter.attack.style.fill = change > 0 ? 0xffdf8b : change < 0 ? 0xe3baff : 0xfff6e9;
  const trim = fighter.trim.clear();
  if (change) trim.moveTo(-15, change > 0 ? 1 : -2).lineTo(-12, change > 0 ? -2 : 1)
    .lineTo(-9, change > 0 ? 1 : -2).stroke({ color: change > 0 ? 0xffdf8b : 0xe3baff, width: 1.5 });

  const g = fighter.status.clear();
  if ("tint" in fighter.portrait) fighter.portrait.tint = effects.freeze ? 0xa1caff : 0xffffff;
  if (effects.enrage) {
    for (const side of [-1, 1]) g.poly([
      side * 19, -13, side * 14, -6, side * 18, -7, side * 12, 4, side * 19, 0, side * 20, 4,
    ]).fill(0xff832e).stroke({ color: 0x32140e, width: 1 });
  }
  if (effects.shield) {
    g.poly([-20, 2, -20, -11, -14, -17, 0, -20, 14, -17, 20, -11, 20, 2, 15, 6, -15, 6])
      .fill({ color: 0x51ccff, alpha: .14 }).stroke({ color: 0x8cf8ff, width: 1.5, alpha: .9 });
    g.moveTo(-17, -7).lineTo(-17, -10).lineTo(-12, -15).lineTo(-6, -16)
      .stroke({ color: 0xecffff, width: 1.4 });
  }
  if (effects.freeze || effects.previewFreeze) {
    const alpha = effects.freeze ? .83 : .35;
    g.poly([-21, -16, -16, -11, -14, -17, -11, -9, -8, -7, -12, -6, -16, 3, -19, -4, -21, 1])
      .poly([21, -14, 17, -10, 17, -15, 11, -6, 15, -7, 19, 1, 21, -1])
      .fill({ color: 0xc6f2ff, alpha }).stroke({ color: 0x508abc, width: .8, alpha });
    g.moveTo(-18, -10).lineTo(-15, -6).lineTo(-17, -2)
      .stroke({ color: 0xf5ffff, width: .8, alpha });
  }
  if (effects.ensnare || effects.previewEnsnare) {
    for (const offset of [-16, -10, -4, 2, 8, 14]) {
      g.ellipse(offset, 1.5 - offset * .1, 3.75, 1.8)
        .stroke({ color: 0x351b49, width: 2, alpha: .9 })
        .stroke({ color: 0xe6c2ff, width: 1, alpha: effects.ensnare ? .92 : .42 });
    }
  }
  if (effects.cover) g.moveTo(-22, -15).lineTo(-22, -22).lineTo(-15, -22)
    .moveTo(15, -22).lineTo(22, -22).lineTo(22, -15).stroke({ color: 0xa9d7ff, width: 1.9 });
  if (effects.inspire) g.moveTo(12, 0).lineTo(17, -4).lineTo(21, 0)
    .moveTo(12, 4).lineTo(17, 0).lineTo(21, 4).stroke({ color: 0xffd361, width: 1.7 });
  if (effects.fear) g.poly([-21, -4, -13, 1, -18, 0, -14, 4, -21, 2]).fill(0xe68cff);
  if (chargeReady) drawStatusSymbol(g, "charge", 0, -15, color.ready);
}

export async function prepareArena(standard=true) {
  const assets=standard ? ["logo","card-back","arena-lab/stadium","arena/viper","arena/reaper"]
    : ["arena/orbit","arena/impact","arena/viper","arena/reaper"];
  const [textures,pit,venue]=await Promise.all([
    loadCardTextures(),standard?loadPit():undefined,standard?undefined:loadVenue(),
    ...assets.map(file=>loadImage(import.meta.env.BASE_URL+"assets/ca7/"+file+".webp"))
  ] as const);
  return {textures,pit,venue};
}

export async function createMatchScene(host: HTMLElement, development: boolean, cols: number, rows: number, signal: AbortSignal) {
  const standard=cols===7 && rows===7;
  const {textures,pit,venue}=await prepareArena(standard);
  signal.throwIfAborted();
  const app = new Application();
  try {
    await app.init({
      preference: ["webgl"], antialias: true, autoDensity: true,
      resolution: Math.min(2, Math.max(1, window.devicePixelRatio || 1)), background: color.black, backgroundAlpha:standard?0:1,
      width: Math.max(1, host.clientWidth), height: Math.max(1, host.clientHeight),
      eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
    });
    signal.throwIfAborted();
  } catch (error) {
    if (app.renderer) app.destroy({ removeView: true }, { children: true });
    throw error;
  }
  const canvas = app.canvas;
  canvas.dataset.backend = app.renderer.name;
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  const root = new Container();
  const slot = host.querySelector<HTMLElement>(".lab-pit");
  const dock = host.querySelector<HTMLElement>(".lab-turn");
  function measure(w:number,h:number) {
    if(!slot || !dock) return fitScene(w,h,cols,rows);
    const box=slot.getBoundingClientRect();
    return venueLayout(w,h,box.top-host.getBoundingClientRect().top,box.height,dock.getBoundingClientRect().height);
  }
  let layout = measure(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
  const arena = { ...layout.arena };
  const tileCentre = (tile: Position) => boardTileCentre(tile, arena);
  const deployedScale = (y: number) => arena.rowHeight ? printedScale(arena.tile*rowScale(arena,y),arena.rowHeight) : (arena.tile * rowScale(arena, y) - 4) / 44;
  const restingCard = (index: number, count: number) => handPlacement(index, count, layout.handGap, layout.handScale, layout.fanRatio);
  // The last render batch can still reference the lighting textures during resize.
  const lights = venue && floorLighting();
  const glow = venue && glowTexture();
  let environment = venue && arenaEnvironment(layout, venue, Math.max(1, host.clientHeight), glow);
  let atmosphere = environment?.atmosphere;
  const terrain = new Container();
  const obstacles = new Graphics();
  const blocks = new Container();
  const highlights = new Graphics();
  const auraField = new Graphics();
  const auraInspection = new Graphics();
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
  const footprint = new Graphics({ eventMode: "none" });
  root.addChild(environment?.layer ?? new Container(), terrain, atmosphere?.perimeter ?? new Container(), auraField, auraInspection, obstacles, blocks, highlights, orders, ghosts, fighters, orderLabels, broadcast, effects, hands, controls, rallyShade, foreground, cardAim, footprint);
  app.stage.addChild(root);
  let renderedWidth = 0;
  let renderedHeight = 0;
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    const fit = measure(w,h);
    if (w === renderedWidth && h === renderedHeight && fit.arena.y===arena.y && fit.arena.height===arena.height) return;
    if (renderedWidth && environment && venue) {
      const { layer, atmosphere: before } = environment;
      layer.destroy({ children: true });
      before.perimeter.destroy({ children: true });
      environment = arenaEnvironment(fit, venue, h, glow);
      atmosphere = environment.atmosphere;
      root.addChildAt(environment.layer, 0);
      root.addChildAt(atmosphere.perimeter, 2);
    }
    renderedWidth = w;
    renderedHeight = h;
    layout = fit;
    Object.assign(arena, fit.arena);
    app.renderer.resize(w, h);
    root.position.set(fit.x, fit.y);
    root.scale.set(fit.scale);
    canvas.dataset.tileCss = String(arena.tile * fit.scale);
    const far = boardPoint(arena, 0, 0), near = boardPoint(arena, 0, rows);
    canvas.dataset.boardWidthCss = String((sceneWidth - 2 * near.x) * fit.scale);
    canvas.dataset.farWidthCss = String((sceneWidth - 2 * far.x) * fit.scale);
    canvas.dataset.boardHeightCss = String(arena.height * fit.scale);
    canvas.dataset.boardLeftCss = String(fit.x + near.x * fit.scale);
    canvas.dataset.boardTopCss = String(fit.y + arena.y * fit.scale);
    host.style.setProperty("--menu-y", (fit.y + (fit.ownPlate.y + fit.ownPlate.height / 2) * fit.scale) + "px");
    host.style.setProperty("--menu-x", (fit.x + 45 * fit.scale) + "px");
    host.style.setProperty("--menu-width", Math.max(44, 72 * fit.scale) + "px");
    if (!standard) {
      placeTeam(topTeam, fit.opponentPlate);
      placeTeam(bottomTeam, fit.ownPlate);
    }
    result.position.set(sceneWidth / 2, arena.y + arena.height / 2);
    dimensions = arenaDrawing = previewDrawing = backDrawing = controlDrawing = "";
    auraFieldKey = auraInspectionKey = inspectionKey = cardAimKey = "";
    turnGraphicTint = -1;
    if (latest) {
      sync(latest);
      for (const fighter of units.values()) fighter.node.position.set(fighter.x, fighter.y);
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  if(slot) observer.observe(slot);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let inView = false;
  let floorReflections: Graphics | undefined;
  const diagnostics = venue && development && import.meta.env.DEV && new URLSearchParams(window.location.search).get("atmosphere") === "preview"
    ? atmospherePreview(host, (effect) => {
      const reason = pauseReason();
      if (reason) return `Paused · ${reason}`;
      return atmosphere?.trigger(effect) ? "" : "Spectator artwork unavailable.";
    })
    : undefined;
  function pauseReason(): AtmospherePause | undefined {
    return atmospherePause(motion.matches || !!diagnostics?.reduced, scenePaused(), inView);
  }
  const pauseAtmosphere = () => {
    if (!atmosphere) return;
    const light = atmosphere.update(0, false, false);
    if (floorReflections) floorReflections.alpha = light;
    diagnostics?.update(pauseReason(), false, atmosphere.flashCount);
  };
  const syncVisibility = () => {
    if (scenePaused() || !inView) {
      app.stop();
      pauseAtmosphere();
    } else app.start();
  };
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncVisibility();
  });
  visibility.observe(host);
  const unsubscribe = observeVisibility(syncVisibility);
  motion.addEventListener("change", pauseAtmosphere);
  const cards = new Map<string, CardNode>();
  const units = new Map<string, UnitNode>();
  const backing = new Container();

  const sportsFont = "BloodzoneDisplay, Impact, sans-serif";
  function teamDisplay() {
    const housing = new Graphics();
    const gauge = new Graphics();
    const count = label("", 20, color.white, "900");
    const resource = label("ACTIONS", 13);
    const team = label("", 18, color.white, "400");
    const status = label("", 17, color.white, "900");
    for (const text of [count, resource, team, status]) {
      text.style.fontFamily = sportsFont;
      text.style.fontStyle = "italic";
      text.anchor.set(.5);
    }
    team.style.fontFamily = "Shout";
    team.style.fontStyle = "normal";
    team.style.letterSpacing = .35;
    return { housing, gauge, count, resource, team, status, total: -1, pulse: 0 };
  }
  function placeTeam(display: ReturnType<typeof teamDisplay>, bounds: Bounds, extras = 0) {
    const upper = display === topTeam;
    const barY = bounds.y + (upper ? -2 : 3);
    const h = bounds.height - 1;
    display.housing.clear().rect(0, barY, sceneWidth, h).fill(0x0b0b14)
      .poly([0, barY, 100, barY, 90, barY+h, 0, barY+h]).fill(0x24212b);
    display.gauge.visible = !extras;
    display.gauge.clear().poly([103,barY+5,184,barY+5,176,barY+h-5,95,barY+h-5])
      .fill({color:0xffffff, alpha:.16});
    const { x, y, height } = bounds;
    const midY = y + height / 2 + (upper ? -2 : 1);
    const editing = extras > 0;
    // Reserve the left dock slot for Menu, including two-control edit states.
    const offset = extras === 1 ? 80 : 60;
    display.count.position.set(editing ? x + 89 + offset : 159, midY + (editing ? 8 : 0));
    display.resource.position.set(editing ? x + 49 + offset : 124, midY + (editing ? 8 : 0));
    display.team.visible = upper;
    display.team.position.set(60, midY - 1.5);
    display.status.position.set(x + (editing ? 61 + offset : upper ? 275 : 238), midY - (editing ? 9 : 0));
  }
  const topTeam = teamDisplay();
  const bottomTeam = teamDisplay();
  const handMask = new Graphics();
  backing.mask = handMask;
  broadcast.addChild(handMask, backing);
  for (const team of [topTeam, bottomTeam]) broadcast.addChild(team.housing, team.gauge, team.team, team.status, team.count, team.resource);
  const availabilityMarks = new Graphics();
  const availabilityText = label("", 10);
  availabilityText.anchor.set(0.5);
  broadcast.addChild(availabilityMarks, availabilityText);

  const combat = combatEffects(arena);
  let demo: { frames: readonly (readonly CombatCue[])[]; index: number; age: number; reduced: boolean; play: (cues: readonly CombatCue[]) => void } | undefined;
  let conclusionAge = 900;
  let conclusion: CombatCue[] = [];
  const turnGraphic = new Graphics();
  turnGraphic.visible = false;
  let turnGraphicTint = -1;
  const turnText = label("", 21, color.white, "900");
  turnText.style.fontFamily = displayFont;
  turnText.style.fontStyle = "italic";
  turnText.style.letterSpacing = 2;
  turnText.anchor.set(0.5);
  effects.addChild(combat.layer);
  foreground.addChild(turnGraphic, turnText);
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
    text.style.fontFamily = sportsFont;
    text.style.fontStyle = "italic";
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
  let auraInspectionKey = "";

  function coverBlock(p: Position,style="barricade") {
    if (pit) {
      const piece=physicalObstacle(pit,style,arena.tile*rowScale(arena,p.y),arena.rowHeight!);
      piece.position.copyFrom(p);
      return piece;
    }
    const block = new Sprite(venue!.block);
    block.anchor.set(.5);
    const size = arena.tile * rowScale(arena, p.y);
    block.setSize(size * .94, size * .96);
    block.position.set(p.x, p.y - 1);
    return block;
  }

  function drawTerrain(match: SceneMatch) {
    const size = `${match.width}:${match.height}`;
    if (dimensions !== size) {
      for (const child of terrain.removeChildren()) child.destroy({ children: true });
      if (pit) {
        const floor=new Container({y:arena.y-rearRail});
        paintPit(floor,arena.height+frontRail+rearRail,pit);
        terrain.addChild(floor);
      } else if(venue && lights && atmosphere) {
        const art = arenaArt(match.width, match.height, arena, venue.floor, lights);
        floorReflections = art.reflections;
        floorReflections.alpha = atmosphere.staticFloor;
        terrain.addChild(art.layer);
      }
      dimensions = size;
    }
    const state = match.tiles.map((t) => [t.terrain, t.moveHazard, +t.obstacle + 2 * +t.deployment + 4 * +t.move + 8 * +(t.attack || t.previewHit)
      + 16 * +t.targetLater + 32 * +t.cardTile + 64 * +t.cardPreviewTile + 128 * +t.firingTile + 256 * +t.retreat].join(":")).join(",");
    const signature = `${match.viewer}:${state}`;
    if (arenaDrawing === signature) return;
    arenaDrawing = signature;
    for (const block of blocks.removeChildren()) block.destroy({children:true});
    obstacles.clear();
    highlights.clear();
    for (const t of match.tiles) {
      const p = tileCentre(t.p);
      const size = arena.tile * rowScale(arena, p.y);
      if (t.terrain === "solid" || t.obstacle) {
        if(!pit) obstacles.roundRect(p.x - size * .4, p.y - size * .28, size * .94, size * .89, 4)
          .fill({ color: 0x04030a, alpha: .64 });
        blocks.addChild(coverBlock(p,t.obstacle && t.p.x===5 && t.p.y===4 ? "block":"barricade"));
      } else if (t.terrain) terrainTileArt(obstacles, t.p, arena, t.terrain);
      const cardTile = t.cardTile;
      const tint = t.retreat ? 0xc397ff : t.attack || t.previewHit ? 0xff596a : cardTile ? color.ready
        : t.move || t.deployment ? teamColor[match.viewer] : t.firingTile ? 0xff596a : undefined;
      if (tint !== undefined) {
        const shape = highlights.poly(boardQuad(arena, t.p, 2));
        const emptyFiringTile = t.firingTile && !t.attack && !t.previewHit;
        shape.fill({ color: tint, alpha: t.cardPreviewTile ? 0.36 : emptyFiringTile || (t.deployment && !cardTile) ? 0.10 : 0.18 });
        if (cardTile || t.move || t.retreat || t.attack || t.previewHit || t.firingTile)
          shape.stroke({ color: tint, width: t.cardPreviewTile || t.attack ? 2 : 1, alpha: emptyFiringTile ? 0.48 : t.move ? 0.65 : 0.9 });
        if (emptyFiringTile) highlights.circle(p.x + (t.move ? 11 : 0), p.y - (t.move ? 11 : 0), 2.5)
          .stroke({ color: 0xff596a, width: 1, alpha: 0.76 });
        if (t.move) highlights.circle(p.x, p.y, 3).fill(t.moveHazard ? 0xffad62 : tint);
        if (t.retreat) highlights.moveTo(p.x - 5, p.y - 2).lineTo(p.x, p.y + 3).lineTo(p.x + 5, p.y - 2)
          .stroke({ color: t.moveHazard ? 0xffad62 : tint, width: 1.6 });
        if (cardTile) highlights.poly([p.x, p.y - 5, p.x + 5, p.y, p.x, p.y + 5, p.x - 5, p.y]).fill(tint);
      }
      if (t.targetLater) {
        const [a,,c] = boardQuad(arena, t.p, 2);
        highlights.moveTo(a.x, a.y + 10).lineTo(a.x, a.y).lineTo(a.x + 10, a.y)
          .moveTo(c.x, c.y - 10).lineTo(c.x, c.y).lineTo(c.x - 10, c.y)
          .stroke({ color: 0xff97b8, width: 1.25, alpha: 0.46 });
      }
    }
  }

  function drawPreview(match: SceneMatch) {
    const { ownPlate } = layout;
    const signature = JSON.stringify([match.ghost, match.ghostReadout, match.cardGhost, match.cardGhostReadout, match.cardObstacle, match.terrainPreview, match.route, match.retreatRoute,
      match.aim, match.forecastLines, match.rallyPreview, match.attackOrder, match.activationTag]);
    if (previewDrawing === signature) return;
    previewDrawing = signature;
    orders.clear();
    for (const child of orderLabels.removeChildren()) child.destroy({ children: true });
    forecastBacking.clear();
    forecast.visible = !!match.aim;
    abilitySummary.visible = match.forecastLines.length > 0;
    for (const child of ghosts.removeChildren()) child.destroy({ children: true });
    footprint.clear();
    if (match.terrainPreview) terrainFootprintArt(footprint, match.terrainPreview, match, arena);
    for (const unit of [match.ghost, match.cardGhost]) {
      if (!unit) continue;
      const isOrigin = unit === match.ghost;
      const readout = isOrigin ? match.ghostReadout : match.cardGhostReadout;
      const art = compactCard(textures, unit, readout,standard);
      if (!isOrigin) updateCompactCard(art, unit, readout);
      const ghost = art.node;
      const p = tileCentre(unit);
      ghost.scale.set(deployedScale(p.y));
      ghost.position.set(p.x, p.y);
      ghost.alpha = isOrigin ? 0.32 : 0.65;
      ghosts.addChild(ghost);
    }
    if (match.cardObstacle) {
      const ghost = coverBlock(tileCentre(match.cardObstacle));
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
      const badge = attackBadgePosition(b, width, [...occupied, b], arena);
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
    const { ownPlate } = layout;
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
      display.gauge.tint = team === "blue" ? 0x72faff : 0xff729c;
      display.housing.tint = match.turn && team !== match.activeTeam ? 0xb8b0ac : 0xffffff;
      display.status.text = secondary;
      display.status.style.fill = match.turn && team === match.activeTeam && !match.winner && !match.handover
        ? teamColor[team] : 0xf3e7da;
    };
    const editing = !!match.controls.length;
    placeTeam(bottomTeam, ownPlate, match.controls.length);
    const mine = match.activeTeam === match.viewer;
    const paused = match.winner ? "FINAL" : match.handover ? "PASS DEVICE" : "";
    show(topTeam, enemy, match.opposingActions, paused || (!match.turn ? "OPENING SETUP" : mine ? "STANDING BY" : "OPPONENT’S TURN"));
    show(bottomTeam, match.viewer, match.ownActions, paused || (!match.turn ? "OPENING SETUP"
      : mine ? match.activationTag ?? "YOUR TURN" : "STANDING BY"));
    for (const display of [topTeam, bottomTeam]) {
      display.status.scale.x = 1;
      const space = display === topTeam ? 151 : editing ? 85 : 105;
      if (display.status.width > space) display.status.width = space;
    }
    availabilityMarks.clear();
    availabilityText.text = "";
    const showReady = mine && !editing && !!match.turn && !match.winner && !match.handover;
    const x = bottomTeam.status.x;
    const centreY = ownPlate.y + ownPlate.height / 2;
    const y = centreY + 10;
    if (showReady) bottomTeam.status.y = centreY - 5;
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
    const backKey = `${enemy}:${match.opposingCount}`;
    if (backKey === backDrawing) return;
    backDrawing = backKey;
    handMask.clear().rect(0, 0, sceneWidth, layout.opponentPlate.y + 10).fill(0xffffff);
    for (const child of backing.removeChildren()) child.destroy({ children: true });
    for (let index = 0; index < match.opposingCount; index++) {
      const { x, y, rotation, scale } = opponentCardPlacement(index, match.opposingCount, layout);
      const back = opponentBack(textures, teamColor[enemy]);
      back.position.set(x, y);
      back.scale.set(scale);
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
      const rest = restingCard(index, match.hand.length);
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
      card.y = drag ? Math.max(53, drag.y - 84) : liftedCardY(rest, held ? 17 : selected ? 9 : 0, layout.dockRail.y + layout.dockRail.height);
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
    const position = peek ? cardPreviewPlacement(peek.origin, layout) : fighterPeek && fighterCardPlacement(fighterPeek.origin, layout);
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
    const { width, height, tiles } = match;
    const fields = battlefieldAuraFields({ width, height, units: tiles.flatMap(({ unit }) => unit ? [unit] : []) });
    const fieldKey = JSON.stringify(fields);
    if (fieldKey !== auraFieldKey) {
      auraFieldKey = fieldKey;
      drawBattlefieldFields(auraField.clear(), fields, arena);
    }
    auraField.alpha = match.selectedCardId || match.selectedUnit ? .77 : 1;

    const id = peek?.unitId ?? match.inspectingUnit?.id ?? match.selectedUnit?.id;
    const source = id ? match.tiles.find((tile) => tile.unit?.id === id)?.unit : undefined;
    const fear = source && auraSources(source).some(({ kind }) => kind === "fear");
    const area = source && fear && !match.resolving ? auraArea(match, source) : [];
    const vision = source && peek && !match.resolving && !match.selectedCardId && !match.selectedUnit ? match.inspectVision(source) : [];
    const signature = JSON.stringify([area, vision]);
    if (signature === auraInspectionKey) return;
    auraInspectionKey = signature;
    auraInspection.clear();
    for (const tile of vision) {
      const { x, y } = tileCentre(tile);
      auraInspection.circle(x, y, 2).fill({ color: 0xe0bd9a, alpha: 0.58 });
    }
    for (const tile of area) {
      auraInspection.poly(boardQuad(arena, tile, 4))
        .fill({ color: 0xe68cff, alpha: .10 }).stroke({ color: 0xe68cff, width: 1, alpha: .55 });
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
        fighter = { ...compactCard(textures, unit, tile.readout,standard), x, y, opacity: 1, flags: "", shownDefence: unit.defence, targetDefence: unit.defence };
        fighter.node.position.set(x, y);
        fighter.node.scale.set(motion.matches ? deployedScale(y) : 0.48);
        fighters.addChild(fighter.node);
        units.set(unit.id, fighter);
      }
      if(standard) fighter.node.rotation=(x/sceneWidth-.5)*.13;
      fighter.x = x;
      fighter.y = y;
      const inspected = match.inspectingUnit?.id === unit.id;
      fighter.opacity = tile.completed ? .93 : 1;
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
          fighter.trim.rect(-6, -24, 12, 5).fill(color.black)
            .moveTo(-4, -23).lineTo(-1, -20).moveTo(0, -23).lineTo(3, -20).stroke({ color: color.white, width: 1.15 });
        } else if (tile.completed) {
          fighter.trim.rect(-6, -24, 12, 5).fill(color.black)
            .moveTo(-4, -21).lineTo(4, -21).stroke({ color: 0xa5a3a3, width: 1.25 });
        } else if (tile.active || tile.available) fighter.trim.poly([-6, -19, 0, -25, 6, -19]).fill(0x141210)
          .stroke({ color: tile.active ? tint : color.ready, width: 1.3 });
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
    const { turnArea, promptRow } = layout;
    controlHits.length = 0;
    controlHits.push({ ...turnArea, action: match.turnControl });
    const slot = Math.min(94, (turnArea.x - Math.max(170, promptRow.x)) / Math.max(1, match.controls.length));
    match.controls.forEach((action, i) => {
      controlHits.push({ x: turnArea.x - slot * (i + 1), y: promptRow.y, width: slot - 3, height: promptRow.height, action });
    });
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
      plate(graphics.clear(), x, y + 6, width, height - 9, 7)
        .fill(action.disabled ? 0x393642 : turn ? 0xffc900 : 0x373346);
      text.text = action.label.toUpperCase();
      text.style.fontSize = turn ? 19 : 16;
      text.style.letterSpacing = turn ? 0.55 : 0.35;
      text.style.fill = action.disabled ? 0xf3e6dd : turn ? 0x141210 : 0xf2e7ce;
      text.scale.x = 1;
      const space = width - (turn ? 21 : 25);
      if (text.width > space) text.width = space;
      text.position.set(x + width / 2, y + height / 2 + 1.5);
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
      rallyShade.poly(boardQuad(arena, tile.p, 1)).cut();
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

    const quad = boardQuad(arena, aim.tile, 1);
    if (aim.valid) {
      cardAim.poly(quad).fill({ color: color.ready, alpha: 0.15 });
      const corners = () => {
        quad.forEach(({ x, y }, i) => {
          const dx = i === 0 || i === 3 ? 1 : -1;
          cardAim.moveTo(x + 10 * dx, y).lineTo(x, y).lineTo(x, y + (i < 2 ? 10 : -10));
        });
        return cardAim;
      };
      corners().stroke({ color: color.black, width: 5, join: "round" });
      corners().stroke({ color: color.ready, width: 2.4, join: "round" });
    } else {
      const tint = 0xa59aa4;
      const {x: bx, y: by} = quad[2];
      cardAim.poly(quad).stroke({ color: tint, width: 1.5 });
      cardAim.circle(bx, by, 6).fill(color.black).stroke({ color: tint, width: 1.2 });
      cardAim.moveTo(bx - 2.3, by - 2.3).lineTo(bx + 2.3, by + 2.3)
        .moveTo(bx - 2.3, by + 2.3).lineTo(bx + 2.3, by - 2.3).stroke({ color: tint, width: 1.5 });
    }
  }

  function sync(match: SceneMatch, peek: CardPeek | null = null, fighterPeek: FighterPeek | null = null) {
    if (match.confirmed && !latest?.confirmed) confirmFlash = 1;
    if (match.winner && !latest?.winner) {
      conclusionAge = 0;
      conclusion = [{ kind: match.winner === "draw" ? "draw" : "victory", at: { x: 3, y: 5 } }];
    }
    if (match.resolving) demo = undefined;
    latest = match;
    latestPeek = match.cardsLocked || match.drag ? null : peek;
    if (event !== match.event) {
      event = match.event;
      eventAge = 0;
      combat.draw([], 1, motion.matches);
    }
    const turn = `${match.turn}:${match.activeTeam}`;
    if (roundKey !== turn) {
      if (roundKey && match.turn) roundFlash = 1;
      roundKey = turn;
    }
    drawTerrain(match);
    drawAuraArea(match, fighterPeek);
    drawPreview(match);
    if (!standard) drawTeams(match);
    updateCards(match, latestPeek);
    updateInspection(match, latestPeek, fighterPeek);
    updateUnits(match);
    if (!standard) updateControls(match);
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
    if (atmosphere) {
      const reason = pauseReason();
      const impact = (eventAge === 0 && (event?.kind === "knockout" || latest.combatCues.some(({ kind, value }) =>
        kind === "aftershock" || kind === "shield-break" || (kind === "damage" && (value ?? 0) >= 6)))) || conclusionAge === 0;
      const light = atmosphere.update(Math.min(100, tick.elapsedMS), !reason, latest.resolving || conclusionAge < 700, impact);
      if (floorReflections) floorReflections.alpha = light;
      diagnostics?.update(reason, latest.resolving || atmosphere.preview === "combat", atmosphere.flashCount, atmosphere.preview);
    }
    const ease = motion.matches ? 1 : 1 - Math.exp(-dt / 58);
    const phase = Math.min(1, (eventAge + dt) / latest.eventMs);
    const cue = motion.matches ? undefined : latest.combatCues.find(({ kind }) =>
      kind === "move" || kind === "retreat" || kind === "melee" || kind === "damage");
    const from = cue?.from && tileCentre(cue.from);
    const to = cue && tileCentre(cue.at);
    for (const [id, fighter] of units) {
      if (cue?.unitId === id && from && to) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        if (cue.kind === "move" || cue.kind === "retreat") {
          const travel = movementProgress(phase);
          fighter.node.position.set(from.x + dx * travel, from.y + dy * travel);
        } else {
          const recoil = Math.sin(Math.PI * phase) * (cue.kind === "melee" ? 9 : cue.recoil ?? 4.5) / (Math.hypot(dx, dy) || 1);
          fighter.node.position.set(fighter.x + dx * recoil, fighter.y + dy * recoil);
        }
      } else {
        fighter.node.x += (fighter.x - fighter.node.x) * ease;
        fighter.node.y += (fighter.y - fighter.node.y) * ease;
      }
      const fallen = latest.defeatedFighters.includes(id);
      const scale = fallen ? 0.43 : deployedScale(fighter.node.y);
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
    const { turnArea, opponentPlate: visitorPlate } = layout;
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
          broadcastPlate(turnGraphic.clear(), { x: 0, y: visitorPlate.y - 38, width: 316, height: 33 }, 0x150e1b, tint);
          turnGraphic.rect(17, visitorPlate.y - 30, 3, 17).fill(tint);
        }
        turnGraphic.x = x;
        turnText.position.set(x + 158, visitorPlate.y - 22);
        const ownership = latest.manual ? `${teamName(latest.activeTeam).toUpperCase()} TURN`
          : latest.activeTeam === latest.viewer ? "YOUR TURN" : "OPPONENT TURN";
        turnText.text = `R${latest.turn}   ${ownership}`;
        turnText.style.fill = tint;
        turnGraphic.alpha = turnText.alpha = motion.matches ? 1 : Math.min(1, roundFlash * 4);
      }
    }
    eventAge += dt;
    if (demo) {
      demo.age += dt;
      if (demo.age >= 620) {
        demo.index++;
        demo.age = 0;
        const next = demo.frames[demo.index];
        if (next) demo.play(next);
        else demo = undefined;
      }
    }
    conclusionAge += conclusionAge < 900 ? dt : 0;
    if (development && import.meta.env.DEV && !latest.winner) {
      const outcome = demo?.frames[demo.index].find(({ kind }) => kind === "victory" || kind === "draw");
      result.visible = !!outcome;
      if (outcome) {
        resultTitle.text = outcome.kind === "draw" ? "DRAW" : "CYAN WINS";
        resultTitle.style.fill = outcome.kind === "draw" ? color.white : teamColor.blue;
      }
    }
    if (event) combat.draw(latest.combatCues, phase, motion.matches);
    else if (demo) combat.draw(demo.frames[demo.index], demo.age / 620, motion.matches || demo.reduced);
    else if (conclusionAge <= 900) combat.draw(conclusion, conclusionAge / 900, motion.matches);
    else combat.draw([], 1, motion.matches);
  });

  function cardAt(point: Position) {
    const ordered = [...cards.entries()].sort((a, b) => b[1].order - a[1].order);
    const visibleCard = ordered.find(([, { node }]) => cardContains(point, {
      x: node.x, y: node.y, rotation: node.rotation, scale: node.scale.x,
    }))?.[0];
    if (visibleCard) return visibleCard;
    const hand = latest?.hand ?? [];
    for (let i = hand.length - 1; i >= 0; i--)
      if (cardContains(point, restingCard(i, hand.length))) return hand[i].id;
  }

  if(standard) {
    for(const child of broadcast.children) child.visible=child===result;
    for(const child of controls.children) child.visible=false;
  }
  resize();
  return {
    canvas,
    render: () => app.render(),
    get layout() { return layout; },
    sync,
    controlAt(point: Position) {
      if(standard) return;
      const dockControl = controlHits.find((control) => contains(control, point));
      if (dockControl) return dockControl.action;
      const paddedDockControl = controlHits.find((control) => contains(dockHitArea(control, root.scale.x, layout.dockRail.y), point));
      if (paddedDockControl && (latest?.cardsLocked || !cardAt(point))) return paddedDockControl.action;
      const { cycleArea } = layout;
      if (latest?.cycleFighter && contains({ ...cycleArea, height: Math.max(cycleArea.height, 44 / root.scale.x) }, point) &&
          (latest.cardsLocked || !cardAt(point))) return latest.cycleFighter;
    },
    cardAt,
    previewCombat(frames: readonly (readonly CombatCue[])[], play: (cues: readonly CombatCue[]) => void, reduced: boolean) {
      if (!development || !import.meta.env.DEV || latest?.resolving || !frames[0]) return;
      demo = { frames, index: 0, age: 0, play, reduced };
      play(frames[0]);
    },
    destroy() {
      observer.disconnect();
      visibility.disconnect();
      unsubscribe();
      motion.removeEventListener("change", pauseAtmosphere);
      diagnostics?.destroy();
      app.destroy({ removeView: true }, { children: true });
      glow?.destroy(true);
      lights?.destroy();
    },
  };
}
