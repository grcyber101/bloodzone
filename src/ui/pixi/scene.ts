import { TurnSignal } from "./turnSignal";
import { pitLights } from "./turnLighting";
import { rail, type Projection } from "./intelligence";
import { drawRail, predictedWell } from "./railArt";
import { brackets, chevron, drawTerritory, vectorPath, yellow } from "./tacticalArt";
import { tracking, travelPoint } from "./tactics";
import { loadPit, paintPit, physicalObstacle } from "./pitArt";
import { printedScale } from "./pitGeometry";
import { venueLayout, rearRail, frontRail } from "./layout";
import { loadImage } from "../assetPool";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import { Application, Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { auraArea, auraSources } from "../../engine/auras";
import { cardAllowedInPhase, cardDefinition } from "../../engine/cardDefinitions";
import { otherTeam, teamName } from "../../engine/config";
import type { CardDefinitionId, Position, ResolutionEvent, Unit } from "../../engine/types";
import { arenaArt, floorLighting, color, displayFont, label, plate, resultPlate, teamColor } from "./art";
import { boardPoint, boardQuad, rowScale, boardTileCentre, cardContains, cardPreviewPlacement, cardPreviewSize, contains, dockHitArea, fighterCardPlacement, fitScene, handPlacement, liftedCardY, opponentCardPlacement, sceneWidth, type Bounds } from "./layout";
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
  acquisition?: number;
  ready?:boolean;
  predictedDefence?: number | string;
  shownDefence: number;
  targetDefence: number;
};

function updateCompactCard(fighter: ReturnType<typeof compactCard>, unit: Unit, readout: FighterReadout | undefined,
  standard:boolean, preview?:Projection, chargeReady = false) {
  const effects=battlefieldEffects(readout);
  const change = readout?.attackChange ?? 0;
  updateCompactNumber(fighter.attack, preview?.attack ?? readout?.attack ?? unit.attack);
  fighter.attack.style.fill = change > 0 ? 0xffdf8b : change < 0 ? 0xe3baff : 0xfff6e9;
  const trim = fighter.trim.clear();
  if (change) trim.moveTo(-15, change > 0 ? 1 : -2).lineTo(-12, change > 0 ? -2 : 1)
    .lineTo(-9, change > 0 ? 1 : -2).stroke({ color: change > 0 ? 0xffdf8b : 0xe3baff, width: 1.5 });

  const g = fighter.status.clear();
  drawRail(g,preview?.conditions ?? rail(unit),standard);
  // Conditional abilities use the flanks, leaving the rail for stored conditions.
  if (effects.enrage) g.poly([-19,-5,-12,-6,-16,-1,-12,-2,-19,5,-17,0,-20,1]).fill(0xff862e).stroke({color:0x180f13,width:1});
  if (chargeReady) drawStatusSymbol(g,"charge",14,-1,color.ready);
  if (preview?.attackChanged) predictedWell(trim,-11,false);
  if (preview?.defenceChanged) predictedWell(trim,11,preview.eliminated);
  if (preview?.attackChanged) fighter.attack.style.fill=0x100913;
  fighter.defence.style.fill=preview?.defenceChanged && !preview.eliminated ? 0x100913 : 0xfff6e1;
  if(standard) {
    fighter.attack.style.stroke={color:0x080509,width:preview?.attackChanged ? 0 : 1.5};
    fighter.defence.style.stroke={color:0x080509,width:preview?.defenceChanged && !preview.eliminated ? 0 : 1.5};
    fighter.node.addChild(fighter.attack,fighter.defence);
  }
}

export async function prepareArena(standard=true) {
  const assets=standard ? ["logo","card-back","arena-lab/stadium","arena/viper","arena/reaper"]
    : ["arena/orbit","arena/impact","arena/viper","arena/reaper"];
  const [textures,pit,venue,ink]=await Promise.all([
    loadCardTextures(),standard?loadPit():undefined,standard?undefined:loadVenue(),
    Assets.load<Texture>(import.meta.env.BASE_URL+"assets/ca7/arena/knockout.webp"),
    ...assets.map(file=>loadImage(import.meta.env.BASE_URL+"assets/ca7/"+file+".webp"))
  ] as const);
  return {textures,pit,venue,ink};
}

export async function createMatchScene(host: HTMLElement, development: boolean, cols: number, rows: number, signal: AbortSignal) {
  const standard=cols===7 && rows===7;
  const {textures,pit,venue,ink}=await prepareArena(standard);
  signal.throwIfAborted();
  async function initialize(software: boolean) {
    const app = new Application();
    try {
      await app.init({
        preference: software ? ["canvas"] : ["webgl","canvas"], antialias: true, autoDensity: true, autoStart: false,
        resolution: Math.min(2, Math.max(1, window.devicePixelRatio || 1)), background: color.black, backgroundAlpha:standard?0:1,
        width: Math.max(1, host.clientWidth), height: Math.max(1, host.clientHeight),
        eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
      });
      signal.throwIfAborted();
      return app;
    } catch (error) {
      if (app.renderer) app.destroy({ removeView: true }, { children: true });
      throw error;
    }
  }
  const app = await initialize(false).catch(error => {
    signal.throwIfAborted();
    console.warn("BLOODZONE graphics initialization failed, retrying with Pixi Canvas", error);
    return initialize(true);
  });
  const cleanup: Array<() => void> = [];
  try {
    return mount();
  } catch (error) {
    for (const release of cleanup) release();
    app.destroy({ removeView: true }, { children: true });
    throw error;
  }

  function mount() {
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
  const glow = glowTexture();
  const activation = new TurnSignal();
  const lamps = pit && glow ? pitLights(glow,host,app.renderer.name==="canvas") : undefined;
  const homeActions=dock?.querySelector<HTMLElement>(".lab-actions");
  const awayActions=host.querySelector<HTMLElement>(".lab-rival .lab-actions");
  let transferFromOther=false;
  let environment = venue && arenaEnvironment(layout, venue, Math.max(1, host.clientHeight), glow);
  let atmosphere = environment?.atmosphere;
  const terrain = new Container();
  const obstacles = new Graphics();
  const blocks = new Container();
  const highlights = new Graphics();
  const auraField = new Graphics();
  const auraInspection = new Graphics();
  const orders = new Graphics();
  const tracer = new Graphics();
  chevron(tracer,0,0,0,0xfff9c1);
  tracer.visible=false;
  let travel: Position[] = [];
  let elapsed=0;
  let territoryKey="";
  let selectedKey="";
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
  root.addChild(environment?.layer ?? new Container(), terrain, atmosphere?.perimeter ?? new Container(), lamps?.layer ?? new Container(), auraField, auraInspection, obstacles, blocks, highlights, orders, ghosts, tracer, fighters, orderLabels, broadcast, effects, hands, controls, rallyShade, foreground, cardAim, footprint);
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
    territoryKey = dimensions = arenaDrawing = previewDrawing = backDrawing = controlDrawing = "";
    auraFieldKey = auraInspectionKey = inspectionKey = cardAimKey = "";
    lamps?.layout(arena);
    if (latest) {
      sync(latest, latestPeek, latestFighterPeek);
      for (const fighter of units.values()) fighter.node.position.set(fighter.x, fighter.y);
    }
  };
  const observer = new ResizeObserver(resize);
  cleanup.push(() => observer.disconnect());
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
      latest?.silenceTurn();
      activation.settle();
      if(latest) paintSignal(latest);
      app.stop();
      pauseAtmosphere();
    } else app.start();
  };
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncVisibility();
  });
  cleanup.push(() => visibility.disconnect());
  visibility.observe(host);
  const unsubscribe = observeVisibility(syncVisibility);
  cleanup.push(unsubscribe, () => motion.removeEventListener("change", pauseAtmosphere), () => diagnostics?.destroy());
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

  const combat = combatEffects(arena,ink);
  let demo: { frames: readonly (readonly CombatCue[])[]; index: number; age: number; reduced: boolean; play: (cues: readonly CombatCue[]) => void } | undefined;
  let conclusionAge = 900;
  let conclusion: CombatCue[] = [];
  effects.addChild(combat.layer);
  const forecastBacking = new Graphics();
  const abilitySummary = label("", 11, color.white, "800");
  abilitySummary.style.wordWrap = true;
  abilitySummary.style.wordWrapWidth = 280;
  abilitySummary.anchor.set(0.5);
  effects.addChild(forecastBacking, abilitySummary);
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

  let confirmFlash = 0;
  let latest: SceneMatch | undefined;
  let latestPeek: CardPeek | null = null;
  let latestFighterPeek: FighterPeek | null = null;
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
        paintPit(floor,arena.height+frontRail+rearRail,pit,app.renderer.name==="canvas");
        terrain.addChild(floor);
      } else if(venue && lights && atmosphere) {
        const art = arenaArt(match.width, match.height, arena, venue.floor, lights);
        floorReflections = art.reflections;
        floorReflections.alpha = atmosphere.staticFloor;
        terrain.addChild(art.layer);
      }
      dimensions = size;
    }
    const signature = match.tiles.map(t=>t.terrain ?? (t.obstacle?"block":"-")).join(",");
    const placement = match.terrainPreview?.valid ? match.terrainPreview.tiles : undefined;
    const key = JSON.stringify([match.viewer,match.tactics,placement,match.tiles.map(t=>[
      t.moveHazard, t.obstacle, !!t.unit, t.deployment,t.move,t.firingTile,t.retreat
    ])]);
    if (territoryKey !== key) {
      territoryKey = key;
      highlights.clear();
      if (match.tactics) drawTerritory(highlights,match.tiles,arena,match.tactics,match.viewer==="blue",placement);
    }
    if (arenaDrawing === signature) return;
    arenaDrawing = signature;
    for (const block of blocks.removeChildren()) block.destroy({children:true});
    obstacles.clear();
    for (const t of match.tiles) {
      const p = tileCentre(t.p);
      const size = arena.tile * rowScale(arena, p.y);
      if (t.terrain === "solid" || t.obstacle) {
        if(!pit) obstacles.roundRect(p.x - size * .4, p.y - size * .28, size * .94, size * .89, 4)
          .fill({ color: 0x04030a, alpha: .64 });
        blocks.addChild(coverBlock(p,t.obstacle && t.p.x===5 && t.p.y===4 ? "block":"barricade"));
      } else if (t.terrain) terrainTileArt(obstacles, t.p, arena, t.terrain);
    }
  }

  function drawPreview(match: SceneMatch) {
    const { ownPlate } = layout;
    const signature = JSON.stringify([!!match.tactics,match.ghost, match.ghostReadout, match.cardGhost, match.cardGhostReadout, match.cardObstacle, match.terrainPreview, match.route, match.retreatRoute,
      match.aim, match.ranged, match.casualties, match.cardGhost && match.prediction.get(match.cardGhost.id), match.forecastLines, match.rallyPreview, match.attackOrder, match.activationTag]);
    if (previewDrawing === signature) return;
    previewDrawing = signature;
    orders.clear();
    for (const child of orderLabels.removeChildren()) child.destroy({ children: true });
    forecastBacking.clear();

    abilitySummary.visible = match.forecastLines.length > 0;
    for (const child of ghosts.removeChildren()) child.destroy({ children: true });
    footprint.clear();
    travel=[];
    elapsed=0;
    tracer.visible=false;
    if (!match.tactics) {

      abilitySummary.visible=false;
      return;
    }
    if (match.terrainPreview) terrainFootprintArt(footprint, match.terrainPreview, match, arena);
    for (const unit of [match.ghost, match.cardGhost]) {
      if (!unit) continue;
      const isOrigin = unit === match.ghost;
      const readout = isOrigin ? match.ghostReadout : match.cardGhostReadout;
      const art = compactCard(textures, unit, readout,standard);
      updateCompactCard(art,unit,readout,standard,isOrigin?undefined:match.prediction.get(unit.id));
      if (!isOrigin) {
        brackets(art.ring,"selected",standard);
        art.node.addChild(art.ring);
      }
      const ghost = art.node;
      const p = tileCentre(unit);
      ghost.scale.set(deployedScale(p.y));
      ghost.position.set(p.x, p.y);
      if (standard) ghost.rotation=(p.x/sceneWidth-.5)*.13;
      ghost.alpha = isOrigin ? 1 : .68;
      ghosts.addChild(ghost);
    }
    // A multi-step draft can already omit a victim for picking. Keep its printed
    // card visible without putting it back into pathfinding or hit testing.
    for(const unit of match.casualties){
      const art=compactCard(textures,unit,undefined,standard);
      updateCompactCard(art,unit,undefined,standard,match.prediction.get(unit.id));
      updateCompactNumber(art.defence,"KO");
      const p=tileCentre(unit);
      art.node.position.set(p.x,p.y);
      art.node.scale.set(deployedScale(p.y));
      if(standard) art.node.rotation=(p.x/sceneWidth-.5)*.13;
      ghosts.addChild(art.node);
    }
    if (match.cardObstacle) {
      const ghost = coverBlock(tileCentre(match.cardObstacle));
      ghost.alpha = 0.62;
      terrainFootprintArt(footprint,{anchor:match.cardObstacle,tiles:[match.cardObstacle],valid:true},match,arena);
      ghosts.addChild(ghost);
    }
    for (const route of [match.route,match.retreatRoute]) {
      if (!route || route.length<2) continue;
      travel=route.map(tileCentre);
      vectorPath(orders,travel);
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
      if (match.ranged) vectorPath(orders,[a,b],true);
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
    const id = peek?.unitId ?? match.inspectingUnit?.id ?? match.selectedUnit?.id;
    const source = !match.resolving && id ? tiles.find(tile=>tile.unit?.id===id)?.unit : undefined;
    const fields = source ? battlefieldAuraFields({width,height,units:[source]}) : [];
    const fieldKey = JSON.stringify(fields);
    if (fieldKey !== auraFieldKey) {
      auraFieldKey = fieldKey;
      drawBattlefieldFields(auraField.clear(), fields, arena);
    }
    auraField.alpha = match.selectedUnit ? .68 : 1;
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

  function updateUnits(match: SceneMatch, sourceId?:string) {
    const present = new Set<string>();
    const activeId=match.tactics && match.selectedUnit?.id || "";
    const acquire=activeId!==selectedKey;
    selectedKey=activeId;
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
      const projected = unit.id===match.ghost?.id;
      if (projected || (!match.resolving && fighter.opacity<1)) fighter.node.position.set(x,y);
      fighter.x = x;
      fighter.y = y;
      const inspected = match.inspectingUnit?.id === unit.id;
      fighter.opacity = projected ? .62 : 1;
      const normal=tracking(tile,match.tactics);
      const opponent=match.activeTeam!==match.viewer && !match.handover && !match.interactionBlocked;
      const eligible=match.readiness.has(unit.id) && !match.winner;
      const mark=(opponent || match.event?.kind==="setup" && !match.handover) && eligible ? "ready" : normal==="ready" && !eligible ? undefined : normal;
      fighter.ready=mark==="ready";
      if (tile.active && acquire && mark==="selected" && !motion.matches) fighter.acquisition=160;
      if (mark!=="selected") {fighter.acquisition=0; fighter.ring.scale.set(1);}
      fighter.targetDefence = unit.defence;
      if (match.event?.kind !== "damage" || motion.matches) fighter.shownDefence = unit.defence;
      const flags = `${tile.active}${tile.available}${tile.waiting}${tile.charge}${tile.attack}${tile.previewHit}${inspected}${tile.completed}`;
      const preview=match.prediction.get(unit.id);
      fighter.predictedDefence=preview?.defenceChanged ? preview.eliminated ? "KO" : preview.defence : undefined;
      const effects = battlefieldEffects(tile.readout);
      const influences=sourceId ? tile.readout?.effects.filter(e=>e.sourceId===sourceId).map(e=>e.kind) : undefined;
      const statusFlags = JSON.stringify([flags, mark, match.tactics?.command, tile.readout?.attack, tile.readout?.attackChange, effects, preview, influences]);
      if (statusFlags === fighter.flags) continue;
      fighter.flags = statusFlags;
      fighter.ring.clear();
      updateCompactCard(fighter, unit, tile.readout, standard, preview, tile.charge);
      const g=fighter.status;
      if(influences?.includes("inspire")) g.moveTo(9,2).lineTo(14,-3).lineTo(19,2).stroke({color:0xffda23,width:2.6});
      if(influences?.includes("fear")) g.moveTo(-19,-3).lineTo(-14,2).lineTo(-9,-3).stroke({color:0xf6acff,width:2.6});
      if(influences?.includes("cover")) g.poly([-5,-5,5,-5,4,0,0,4,-4,0]).fill(0x111529).stroke({color:0x9ce8ff,width:1.6});
      brackets(fighter.ring,mark,standard,tile.active?match.tactics?.command:undefined,!!(preview?.conditions.length || unit.statuses?.length));
      if (!standard) fighter.node.addChild(fighter.ring);
      if (!tile.active) {
        if (tile.waiting) {
          fighter.trim.rect(-6, -24, 12, 5).fill(color.black)
            .moveTo(-4, -23).lineTo(-1, -20).moveTo(0, -23).lineTo(3, -20).stroke({ color: color.white, width: 1.15 });
        } else if (tile.completed) {
          fighter.trim.rect(-6, -24, 12, 5).fill(color.black)
            .moveTo(-4, -21).lineTo(4, -21).stroke({ color: 0xa5a3a3, width: 1.25 });
        }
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
      cardAim.poly(quad).fill({ color: yellow, alpha: 0.15 });
      const corners = () => {
        quad.forEach(({ x, y }, i) => {
          const dx = i === 0 || i === 3 ? 1 : -1;
          cardAim.moveTo(x + 10 * dx, y).lineTo(x, y).lineTo(x, y + (i < 2 ? 10 : -10));
        });
        return cardAim;
      };
      corners().stroke({ color: color.black, width: 5, join: "round" });
      corners().stroke({ color: yellow, width: 2.4, join: "round" });
    } else {
      const tint = 0xa59aa4;
      const {x: bx, y: by} = quad[2];
      cardAim.poly(quad).stroke({ color: tint, width: 1.5 });
      cardAim.circle(bx, by, 6).fill(color.black).stroke({ color: tint, width: 1.2 });
      cardAim.moveTo(bx - 2.3, by - 2.3).lineTo(bx + 2.3, by + 2.3)
        .moveTo(bx - 2.3, by + 2.3).lineTo(bx + 2.3, by - 2.3).stroke({ color: tint, width: 1.5 });
    }
  }

  function paintSignal(match:SceneMatch){
    const home=match.activeTeam===match.viewer;
    const active=match.authority.phase==="combat" && !match.authority.winner;
    const {transfer,surge,acquire}=activation.sample(performance.now(),motion.matches || !!match.quietTurn,()=>{
      if(!scenePaused() && inView && !match.turnMuted) match.previewSound("turn");
    });
    if(lamps){
      lamps.layer.visible=active;
      lamps.paint(home,transfer,surge,transferFromOther);
    }
    const emphasis=acquire ? "brightness("+(1+acquire*.9)+") drop-shadow(0 0 "+(acquire*4)+"px #ffcc52)" : "";
    if(homeActions) homeActions.style.filter=home ? emphasis : "";
    if(awayActions) awayActions.style.filter=home ? "" : emphasis;
    for(const fighter of units.values()) if(fighter.ready) fighter.ring.scale.set(1-.14*acquire);
  }

  function sync(match: SceneMatch, peek: CardPeek | null = null, fighterPeek: FighterPeek | null = null) {
    if (match.confirmed && !latest?.confirmed) confirmFlash = 1;
    if (match.winner && !latest?.winner) {
      conclusionAge = 0;
      conclusion = [{ kind: match.winner === "draw" ? "draw" : "victory", at: { x: 3, y: 5 } }];
    }
    if (match.resolving) demo = undefined;
    if(latest?.activeTeam!==match.activeTeam || latest.phase!==match.phase){
      latest?.silenceTurn();
      transferFromOther=latest?.phase==="combat" && (latest.activeTeam===latest.viewer) !== (match.activeTeam===match.viewer);
    }
    activation.sync(match.authority,performance.now(),scenePaused() || !inView || !!match.handover || match.interactionBlocked,
      !!(match.selectedUnit || match.selectedCardId || match.drag || peek || fighterPeek || match.inspectingUnit));
    latest = match;
    latestPeek = match.cardsLocked || match.drag ? null : peek;
    if (event !== match.event) {
      event = match.event;
      eventAge = 0;
      combat.draw([], 1, motion.matches);
    }
    drawTerrain(match);
    drawAuraArea(match, fighterPeek);
    drawPreview(match);
    if (!standard) drawTeams(match);
    latestFighterPeek = fighterPeek;
    updateCards(match, latestPeek);
    updateInspection(match, latestPeek, fighterPeek);
    updateUnits(match,match.resolving ? undefined : fighterPeek?.unitId ?? match.inspectingUnit?.id ?? match.selectedUnit?.id);
    paintSignal(match);
    if (!standard) updateControls(match);
    drawRallyFocus(match);
    drawCardAim(match.cardAim);
    result.visible = !standard && !!match.winner;
    if (match.winner) {
      resultTitle.text = match.winner === "draw" ? "DRAW" : `${teamName(match.winner).toUpperCase()} WINS`;
      resultTitle.style.fill = match.winner === "draw" ? color.white : teamColor[match.winner];
    }
  }

  app.ticker.add((tick) => {
    if (!latest) return;
    const dt = Math.min(40, tick.deltaMS);
    if(activation.running) paintSignal(latest);
    if (atmosphere) {
      const reason = pauseReason();
      const impact = (eventAge === 0 && (event?.kind === "knockout" || latest.combatCues.some(({ kind, value }) =>
        kind === "aftershock" || kind === "shield-break" || (kind === "damage" && (value ?? 0) >= 6)))) || conclusionAge === 0;
      const light = atmosphere.update(Math.min(100, tick.elapsedMS), !reason, latest.resolving || conclusionAge < 700, impact);
      if (floorReflections) floorReflections.alpha = light;
      diagnostics?.update(reason, latest.resolving || atmosphere.preview === "combat", atmosphere.flashCount, atmosphere.preview);
    }
    const ease = motion.matches ? 1 : 1 - Math.exp(-dt / 58);
    if (travel.length>1 && !motion.matches) {
      elapsed=(elapsed+dt)%1250;
      const p=travelPoint(travel,Math.min(1,elapsed/950));
      tracer.position.set(p.x,p.y);
      tracer.rotation=p.angle;
      tracer.visible=elapsed<950;
    } else tracer.visible=false;
    const phase = Math.min(1, (eventAge + dt) / latest.eventMs);
    const cue = motion.matches ? undefined : latest.combatCues.find(({ kind }) =>
      kind === "move" || kind === "retreat" || kind === "melee" || kind === "ranged" || kind === "deploy" || kind === "damage");
    const from = cue?.from && tileCentre(cue.from);
    const to = cue && tileCentre(cue.at);
    for (const [id, fighter] of units) {
      if (fighter.acquisition) {
        fighter.acquisition=motion.matches ? 0 : Math.max(0,fighter.acquisition-dt);
        fighter.ring.scale.set(1+.22*(fighter.acquisition/160)**2);
      }
      const dropping = !motion.matches && (event?.kind==="setup" || (cue?.unitId===id && cue.kind==="deploy"));
      const lift = dropping ? 24*Math.max(0,1-(phase/.48)**2)
        : cue?.unitId===id && (cue.kind==="move" || cue.kind==="retreat") ? Math.sin(Math.PI*phase)*5 : 0;
      if(fighter.contact) {
        fighter.contact.y=lift;
        fighter.contact.alpha=1-lift/34;
      }
      if(dropping) fighter.node.position.set(fighter.x,fighter.y-lift);
      else if (cue?.unitId === id && from && to) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        if (cue.kind === "move" || cue.kind === "retreat") {
          const travel = movementProgress(phase);
          fighter.node.position.set(from.x + dx * travel, from.y + dy * travel - lift);
        } else {
          const impulse = cue.kind==="melee"
            ? phase<.22 ? -5*Math.sin(phase/.22*Math.PI/2) : phase<.65 ? -5+23*movementProgress((phase-.22)/.43) : 18*movementProgress((1-phase)/.35)
            : Math.sin(Math.PI*phase)*(cue.kind==="ranged" ? -6 : cue.recoil ?? 4.5);
          const recoil = impulse / (Math.hypot(dx, dy) || 1);
          fighter.node.position.set(fighter.x + dx * recoil, fighter.y + dy * recoil);
        }
      } else {
        fighter.node.x += (fighter.x - fighter.node.x) * ease;
        fighter.node.y += (fighter.y - fighter.node.y) * ease;
      }
      const fallen = latest.defeatedFighters.includes(id);
      if (fallen && !motion.matches) {
        const strike = latest.combatCues.find(c => c.kind === "knockout" && c.unitId === id);
        if (strike?.from) {
          const source = tileCentre(strike.from);
          const vx = fighter.x - source.x, vy = fighter.y - source.y;
          const travel = Math.min(1, phase * 3);
          const thrust = 17 * travel / (Math.hypot(vx, vy) || 1);
          fighter.node.position.set(fighter.x + vx * thrust, fighter.y + vy * thrust);
          fighter.node.rotation = (vx < 0 ? -1 : 1) * travel * .5;
        }
      }
      const scale = fallen ? 0.43 : deployedScale(fighter.node.y);
      fighter.node.scale.set(fighter.node.scale.x + (scale - fighter.node.scale.x) * ease);
      fighter.node.alpha += ((fallen ? 0 : fighter.opacity) - fighter.node.alpha) * ease;
      fighter.shownDefence += (fighter.targetDefence - fighter.shownDefence) * (motion.matches ? 1 : 1 - Math.exp(-dt / 36));
      updateCompactNumber(fighter.defence, fighter.predictedDefence ?? Math.round(fighter.shownDefence));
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
    const { turnArea } = layout;
    if (confirmFlash > 0 || confirmGlow.visible) {
      confirmFlash = Math.max(0, confirmFlash - dt / 190);
      confirmGlow.clear();
      confirmGlow.visible = confirmFlash > 0;
      if (confirmGlow.visible) plate(confirmGlow, turnArea.x, turnArea.y, turnArea.width, turnArea.height, 8)
        .stroke({ color: 0xffd3d9, width: 2, alpha: motion.matches ? 0.8 : confirmFlash });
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
      latest?.silenceTurn();
      activation.settle();
      if(homeActions) homeActions.style.filter="";
      if(awayActions) awayActions.style.filter="";
      for (const release of cleanup) release();
      app.destroy({ removeView: true }, { children: true });
      glow?.destroy(true);
      lights?.destroy();
    },
  };
}
}
