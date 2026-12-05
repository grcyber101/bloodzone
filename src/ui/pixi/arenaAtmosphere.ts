import { Container, Sprite, Texture } from "pixi.js";
import { arenaFrame, dockRail, sceneWidth, type fitScene } from "./layout";

type Fixture = {
  section: "stands" | "deck";
  x: number;
  y: number;
  width: number;
  height: number;
  tint: number;
  intensity: number;
  duration: number;
  interval: number;
  variation: number;
  camera?: boolean;
};

// Positions are relative to the illustrated stands or service deck.
const fixtures: Fixture[] = [
  { section: "stands", x: 0.039, y: 0.25, width: 13, height: 13, tint: 0xc7f6ff, intensity: 0.62, duration: 250, interval: 9600, variation: 3300, camera: true },
  { section: "stands", x: 0.022, y: 0.58, width: 12, height: 12, tint: 0xffdfed, intensity: 0.53, duration: 260, interval: 12300, variation: 4500, camera: true },
  { section: "stands", x: 0.955, y: 0.41, width: 13, height: 13, tint: 0xffe1d3, intensity: 0.61, duration: 270, interval: 10600, variation: 3800, camera: true },
  { section: "stands", x: 0.967, y: 0.68, width: 12, height: 12, tint: 0xd5f5ff, intensity: 0.57, duration: 255, interval: 14400, variation: 4600, camera: true },
  { section: "stands", x: 0.03, y: 0.37, width: 26, height: 63, tint: 0xff9959, intensity: 0.21, duration: 1800, interval: 19200, variation: 6400 },
  { section: "stands", x: 0.956, y: 0.82, width: 24, height: 68, tint: 0xa075ff, intensity: 0.23, duration: 2100, interval: 16300, variation: 5200 },
  { section: "stands", x: 0.274, y: 0.081, width: 23, height: 14, tint: 0xff7474, intensity: 0.28, duration: 960, interval: 14800, variation: 4100 },
  { section: "deck", x: 0.078, y: 0.25, width: 21, height: 27, tint: 0x75d7ff, intensity: 0.33, duration: 1400, interval: 19600, variation: 9000 },
  { section: "deck", x: 0.922, y: 0.25, width: 21, height: 27, tint: 0x99bbff, intensity: 0.29, duration: 1250, interval: 15900, variation: 7000 },
];

function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) return;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#fff");
  gradient.addColorStop(0.28, "#ffffffa0");
  gradient.addColorStop(0.65, "#ffffff32");
  gradient.addColorStop(1, "#ffffff00");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return Texture.from(canvas, true);
}

export function arenaAtmosphere(hasSurroundings: boolean) {
  const layer = new Container({ eventMode: "none" });
  const texture = hasSurroundings ? glowTexture() : undefined;
  // A scene-local stream keeps decorative timing independent of gameplay and AI.
  let seed = crypto.getRandomValues(new Uint32Array(1))[0];
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const lights = texture ? fixtures.map((fixture) => {
    const sprite = new Sprite({ texture, tint: fixture.tint, visible: false, blendMode: "add" });
    sprite.anchor.set(0.5);
    sprite.setSize(fixture.width, fixture.height);
    layer.addChild(sprite);
    return { fixture, sprite, wait: fixture.interval * (0.2 + random() * 0.8), age: 0 };
  }) : [];
  if (texture) layer.once("destroyed", () => texture.destroy(true));
  let cameraCooldown = 0;
  let wasActive = false;

  function resize(height: number, fit: ReturnType<typeof fitScene>) {
    const split = dockRail.y + dockRail.height;
    const top = -fit.y / fit.scale;
    const bottom = (height - fit.y) / fit.scale;
    const overhang = Math.min(fit.x / fit.scale, 26);
    for (const { fixture, sprite } of lights) {
      const deck = fixture.section === "deck";
      const x = fixture.x * sceneWidth;
      const side = x < arenaFrame.x ? x / arenaFrame.x - 1
        : x > sceneWidth - arenaFrame.x ? 1 - (sceneWidth - x) / arenaFrame.x : 0;
      sprite.position.set(x + overhang * (deck ? fixture.x * 2 - 1 : side),
        deck ? split + (bottom - split) * fixture.y : top + (split - top) * fixture.y);
    }
  }

  function update(delta: number, active: boolean, resolving: boolean) {
    if (!active) {
      if (wasActive) {
        for (const light of lights) light.sprite.visible = false;
      }
      wasActive = false;
      return;
    }
    wasActive = true;
    cameraCooldown = Math.max(0, cameraCooldown - delta);
    for (const light of lights) {
      const { fixture, sprite } = light;
      if (!sprite.visible) {
        light.wait -= delta * (resolving ? 1.26 : 1);
        if (light.wait > 0 || (fixture.camera && cameraCooldown > 0)) continue;
        sprite.visible = true;
        light.age = 0;
        light.wait = fixture.interval + (random() * 2 - 1) * fixture.variation;
        if (fixture.camera) cameraCooldown = 1900;
      }
      light.age += delta;
      if (light.age >= fixture.duration) {
        sprite.visible = false;
        continue;
      }
      const phase = light.age / fixture.duration;
      const envelope = fixture.camera ? Math.min(phase / 0.19, (1 - phase) / 0.81) ** 2 : Math.sin(Math.PI * phase);
      sprite.alpha = envelope * fixture.intensity * (resolving ? 1.22 : 1);
    }
  }

  return { layer, resize, update };
}
