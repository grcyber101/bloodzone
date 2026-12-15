import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { cameraDelay, cameraDuration, cameraMinGap, pulseEnvelope, type AtmosphereEffect } from "./atmosphereTiming";
import { boardPoint, sceneWidth, type MatchLayout } from "./layout";

const cameraPositions = [
  [.22, .57], [.31, .63], [.43, .58],
  [.56, .58], [.69, .66], [.75, .55],
];
const cyan = 0x37e4ed;
const magenta = 0xff42b5;

export function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) return;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#fff");
  gradient.addColorStop(0.26, "#ffffffbc");
  gradient.addColorStop(0.64, "#ffffff3f");
  gradient.addColorStop(1, "#ffffff00");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return Texture.from(canvas, true);
}

function drawLight(housing: Graphics, core: Graphics, x: number, y: number, w: number, h: number, tint: number) {
  housing.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 1.8)
    .fill(0x17111a).stroke({ color: 0xa88d9c, alpha: 0.64, width: 0.7 });
  core.roundRect(x - 0.7, y - 0.7, w + 1.4, h + 1.4, 1).fill({ color: tint, alpha: 0.27 })
    .rect(x, y, w, h).fill(tint)
    .rect(x + 0.2, y + 0.2, w > h ? w - 0.4 : 0.55, w > h ? 0.55 : h - 0.4)
    .fill({ color: 0xfff2f8, alpha: 0.68 });
}

export function arenaAtmosphere(layout: MatchLayout, texture: Texture | undefined) {
  const { arena } = layout;
  const layer = new Container({ eventMode: "none" });
  const perimeter = new Container({ eventMode: "none" });

  function glow(tint: number, width: number, height: number) {
    const sprite = new Sprite({ texture: texture ?? Texture.EMPTY, tint, blendMode: "add" });
    sprite.anchor.set(0.5);
    sprite.setSize(width, height);
    return sprite;
  }

  const housing = new Graphics();
  const endCores = new Graphics();
  const sideCores = new Container();
  const reflections = new Container();
  const industrial = new Container();
  const north = arena.y - 3;
  const south = arena.y + arena.height + 3;
  for (const [y, tint] of [[north, magenta], [south, cyan]]) {
    const edge = boardPoint(arena, 0, y === north ? 0 : arena.height / arena.tile).x;
    const span = sceneWidth - 2 * edge;
    for (let i = 0; i < 4; i++)
      drawLight(housing, endCores, edge + (i + .14) * span / 4, y, span * .15, 1.7, tint);
    const light = glow(tint, span, 32);
    light.position.set(sceneWidth / 2, y);
    reflections.addChild(light);
  }
  const sweeps = [glow(magenta, 24, 104), glow(cyan, 24, 104)];
  const railX = (y: number, right: boolean) => {
    const x = boardPoint(arena, 0, (y - arena.y) / arena.tile).x - 13;
    return right ? sceneWidth - x : x;
  };
  for (const right of [false, true]) {
    // Painted cage lights and the amber bulb inside the hydraulic assembly.
    const lamp = glow(0xffae3b, 29, arena.height * .25);
    const y = arena.y + arena.height * .715;
    lamp.position.set(railX(y, right) + (right ? -3 : 3), y);
    sideCores.addChild(lamp);
    const bulb = glow(0xffb546, 24, 34);
    const upper = arena.y + arena.height * .367;
    bulb.position.set(railX(upper, right), upper);
    industrial.addChild(bulb);
  }
  perimeter.addChild(housing, reflections, ...sweeps, endCores, sideCores, industrial);

  const flash = glow(0xdaf4ff, 41, 39);
  const cameraCore = new Graphics().poly([0, -5, 1.6, -1.6, 5.8, 0, 1.6, 1.6, 0, 5, -1.6, 1.6, -5.8, 0, -1.6, -1.6])
    .fill(0xe8f7ff).circle(0, 0, 1.7).fill(0xffffff);
  const camera = new Container({ visible: false });
  camera.addChild(flash, cameraCore);
  layer.addChild(camera);

  const towers = [.19, .81].map(x => {
    const lamp = glow(0xffd996, 69, 51);
    layer.addChild(lamp);
    return { lamp, x };
  });

  // Cosmetic randomness never consumes the engine's random stream.
  let seed = crypto.getRandomValues(new Uint32Array(1))[0];
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  let cameraIndex = -1;
  let flashCount = 0;
  let flashAge = cameraDuration;
  let cameraWait = cameraDelay(random(), true);
  let cameraCooldown = 0;
  let time = 0;
  let combat = 0;
  let response = 0;
  let preview: AtmosphereEffect | undefined;
  let previewAge = 0;
  let pendingCamera = false;
  let wasActive = false;
  let placeCamera = () => {};

  function resize(fit: MatchLayout) {
    const top = -fit.y / fit.scale;
    const gallery = fit.opponentPlate.y + 10;
    const overhang = Math.min(fit.x / fit.scale, 26);
    for (const { lamp, x } of towers) {
      lamp.position.set(x * sceneWidth, gallery * .07);
      lamp.visible = gallery >= 110;
    }
    placeCamera = () => {
      if (cameraIndex < 0) return;
      const [x, y] = cameraPositions[cameraIndex];
      camera.position.set(x * (sceneWidth + overhang * 2) - overhang, top + (layout.opponentPlate.y - top) * y);
    };
    placeCamera();
  }

  function startFlash() {
    if (cameraCooldown > 0) return false;
    cameraIndex = (cameraIndex + 1 + Math.floor(random() * (cameraPositions.length - 1))) % cameraPositions.length;
    placeCamera();
    flash.alpha = cameraCore.alpha = 0;
    camera.visible = true;
    flashAge = 0;
    flashCount++;
    cameraCooldown = cameraMinGap;
    cameraWait = cameraDelay(random());
    return true;
  }

  function trigger(effect: AtmosphereEffect) {
    if (effect === "camera") {
      pendingCamera = true;
      return true;
    }
    preview = effect;
    previewAge = 0;
    return true;
  }

  function render(active: boolean, strength = 0) {
    const wave = active ? 0.5 + 0.5 * Math.sin(time / 560) : 0.54;
    const railWave = active ? 0.5 + 0.5 * Math.sin(time / 805 + 1.9) : 0.45;
    const neon = preview === "neon" ? strength : 0;
    const fixture = preview === "industrial" ? strength : 0;
    const crt = preview === "broadcast" ? strength : 0;
    endCores.alpha = Math.min(1, 0.67 + wave * 0.19 + combat * 0.1 + neon * 0.28);
    sideCores.alpha = Math.min(1, 0.18 + railWave * 0.27 + combat * 0.13 + fixture * 0.25);
    reflections.alpha = 0.36 + wave * 0.16 + combat * 0.16 + response * 0.12 + neon * 0.23;
    industrial.alpha = Math.min(1, 0.36 + railWave * 0.35 + fixture * 0.42 + combat * 0.18);
    for (let i = 0; i < sweeps.length; i++) {
      const sweep = sweeps[i];
      sweep.y = arena.y + 74 + (0.5 + 0.5 * Math.sin(time / (1380 + i * 410) + i * 2.1)) * (arena.height - 145);
      sweep.x = railX(sweep.y, i === 1);
      sweep.alpha = active ? Math.min(1, 0.22 + railWave * 0.29 + combat * 0.17 + response * 0.19 + fixture * 0.23) : 0;
    }
    for (let i = 0; i < towers.length; i++) {
      const phase = active ? Math.sin(time / (650 + i * 146) + i * 2.8) : 0;
      towers[i].lamp.alpha = .27 + phase * .14 + crt * .36 + combat * .18;
    }
    return Math.min(1, 0.74 + wave * 0.16 + combat * 0.15 + response * 0.13 + (preview === "floor" ? strength * 0.34 : 0));
  }

  const staticFloor = render(false);

  function update(delta: number, active: boolean, resolving: boolean, impact = false) {
    if (!active) {
      if (wasActive) {
        camera.visible = false;
        combat = response = 0;
        preview = undefined;
        pendingCamera = false;
        render(false);
      }
      wasActive = false;
      return staticFloor;
    }
    wasActive = true;
    time += delta;
    previewAge += delta;
    if (previewAge >= 1800) preview = undefined;
    const previewCombat = preview === "combat";
    const activeCombat = resolving || previewCombat;
    combat += ((activeCombat ? 1 : 0) - combat) * (1 - Math.exp(-delta / (activeCombat ? 230 : 480)));
    response = impact ? 1 : response * Math.exp(-delta / 260);
    cameraCooldown = Math.max(0, cameraCooldown - delta);
    cameraWait -= delta * (activeCombat ? 1.55 : 1);
    if (pendingCamera || cameraWait <= 0) {
      const flashed = startFlash();
      if (flashed && pendingCamera) {
        pendingCamera = false;
        preview = "camera";
        previewAge = 0;
      }
    }
    if (camera.visible) {
      flashAge += delta;
      const brightness = pulseEnvelope(flashAge, cameraDuration, 0.23);
      flash.alpha = brightness * (0.86 + combat * 0.13);
      cameraCore.alpha = brightness;
      camera.visible = flashAge < cameraDuration;
    }
    return render(true, pulseEnvelope(previewAge, 1800, 0.26));
  }

  return { layer, perimeter, resize, update, trigger, staticFloor,
    get flashCount() { return flashCount; }, get preview() { return preview; } };
}
