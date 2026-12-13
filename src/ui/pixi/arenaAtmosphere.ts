import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { cameraDelay, cameraDuration, cameraMinGap, pulseEnvelope, type AtmosphereEffect } from "./atmosphereTiming";
import { dockRail, sceneWidth, visitorOffset, type ArenaGeometry, type fitScene } from "./layout";

const cameraPositions = [
  [0.085, 0.051], [0.2, 0.069], [0.34, 0.044],
  [0.64, 0.042], [0.8, 0.063], [0.93, 0.049],
];
const cyan = 0x37e4ed;
const magenta = 0xff42b5;

function glowTexture() {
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

export function arenaAtmosphere(hasSurroundings: boolean, arena: ArenaGeometry) {
  const layer = new Container({ eventMode: "none" });
  const perimeter = new Container({ eventMode: "none" });
  const texture = glowTexture();
  if (texture) layer.once("destroyed", () => texture.destroy(true));

  function glow(tint: number, width: number, height: number) {
    const sprite = new Sprite({ texture: texture ?? Texture.EMPTY, tint, blendMode: "add" });
    sprite.anchor.set(0.5);
    sprite.setSize(width, height);
    return sprite;
  }

  const housing = new Graphics();
  const endCores = new Graphics();
  const sideCores = new Graphics();
  const reflections = new Container();
  const industrial = new Graphics();
  const south = arena.y + arena.height;
  for (const [y, tint] of [[arena.y + 3, magenta], [south - 4, cyan]]) {
    for (let i = 0; i < 3; i++) {
      const segment = arena.width / 3;
      drawLight(housing, endCores, arena.x + i * segment + 5, y, segment - 10, 1, tint);
    }
    const light = glow(tint, arena.width, 28);
    light.position.set(arena.x + arena.width / 2, y);
    reflections.addChild(light);
  }
  const sweeps = [glow(magenta, 24, 104), glow(cyan, 24, 104)];
  for (const [i, x] of [arena.x - 3, arena.x + arena.width + 2].entries()) {
    for (let i = 1; i <= 4; i++) {
      const y = arena.y + arena.height * i / 5;
      drawLight(housing, sideCores, x, y, 1.45, 27, i === 0 ? 0xf285ae : 0x8fcbe6);
      for (let dot = 0; dot < 3; dot++) {
        housing.rect(x - 0.5, y + 32 + dot * 3.7, 2.6, 1.8).fill(0x381c21);
        industrial.rect(x - 0.5, y + 32 + dot * 3.7, 2.6, 1.8).fill(dot === 0 ? 0xffcb86 : 0xfb3865);
      }
    }
    sweeps[i].x = x + 0.7;
  }
  perimeter.addChild(housing, reflections, ...sweeps, endCores, sideCores, industrial);

  const flash = glow(0xdaf4ff, 41, 39);
  const cameraCore = new Graphics().poly([0, -5, 1.6, -1.6, 5.8, 0, 1.6, 1.6, 0, 5, -1.6, 1.6, -5.8, 0, -1.6, -1.6])
    .fill(0xe8f7ff).circle(0, 0, 1.7).fill(0xffffff);
  const camera = new Container({ visible: false });
  camera.addChild(flash, cameraCore);
  layer.addChild(camera);

  const monitors = hasSurroundings ? [0.076, 0.924].map((x, i) => {
    const node = new Container();
    const screen = new Graphics().poly([-7, -3, 6, -5, 6, 4, -7, 6])
      .fill(0x1d4160).stroke({ color: 0x98acbe, width: 0.8 });
    const scan = new Graphics().poly([-5, -0.2, 4, -1.5, 4, 0.2, -5, 1.5]).fill(0xb9f5ff);
    const lamp = new Graphics().circle(i === 0 ? 8 : -9, 3, 1.35).fill(i === 0 ? cyan : magenta);
    const spill = glow(i === 0 ? 0x7ad7ff : 0xaeafff, 30, 23);
    node.skew.x = i === 0 ? -0.15 : 0.15;
    node.addChild(spill, screen, scan, lamp);
    layer.addChild(node);
    return { x, node, scan, spill, lamp };
  }) : [];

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

  function resize(height: number, fit: ReturnType<typeof fitScene>) {
    const split = dockRail.y + dockRail.height;
    const top = -fit.y / fit.scale;
    const bottom = (height - fit.y) / fit.scale;
    const overhang = Math.min(fit.x / fit.scale, 26);
    for (const { x, node } of monitors) {
      node.position.set(x * sceneWidth + overhang * (x * 2 - 1), split + (bottom - split) * 0.246);
    }
    placeCamera = () => {
      if (cameraIndex < 0) return;
      const [x, y] = cameraPositions[cameraIndex];
      const logicalX = x * sceneWidth;
      const side = x < 0.5 ? logicalX / Math.max(16, arena.x) - 1 : 1 - (sceneWidth - logicalX) / Math.max(16, arena.x);
      camera.position.set(logicalX + overhang * side, top + (split - top) * y + visitorOffset(arena));
    };
    placeCamera();
  }

  function startFlash() {
    if (!hasSurroundings || cameraCooldown > 0) return false;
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
      if (!hasSurroundings) return false;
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
    sideCores.alpha = Math.min(1, 0.48 + railWave * 0.28 + combat * 0.13 + fixture * 0.25);
    reflections.alpha = 0.23 + wave * 0.19 + combat * 0.16 + response * 0.12 + neon * 0.23;
    industrial.alpha = Math.min(1, 0.36 + railWave * 0.35 + fixture * 0.42 + combat * 0.18);
    for (let i = 0; i < sweeps.length; i++) {
      const sweep = sweeps[i];
      sweep.y = arena.y + 74 + (0.5 + 0.5 * Math.sin(time / (1380 + i * 410) + i * 2.1)) * (arena.height - 145);
      sweep.alpha = active ? Math.min(1, 0.22 + railWave * 0.29 + combat * 0.17 + response * 0.19 + fixture * 0.23) : 0;
    }
    for (let i = 0; i < monitors.length; i++) {
      const { scan, spill, lamp } = monitors[i];
      const phase = active ? Math.sin(time / (410 + i * 146) + i * 2.8) : 0;
      scan.y = phase * 2;
      scan.alpha = 0.33 + phase * 0.19 + crt * 0.40 + combat * 0.13;
      spill.alpha = Math.min(1, 0.32 + wave * 0.21 + crt * 0.39 + combat * 0.12);
      lamp.alpha = 0.68 + phase * 0.19 + crt * 0.1;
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
