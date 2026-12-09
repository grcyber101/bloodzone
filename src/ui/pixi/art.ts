import { Container, FillGradient, Graphics, Sprite, Text, type Texture } from "pixi.js";
import type { Player } from "../../engine/types";
import { arena, arenaFrame, dockRail, type Bounds } from "./layout";

export const color = { black: 0x100e13, red: 0xed263d, steel: 0x36343b, white: 0xe4dfd9, muted: 0xaaa3a6, ready: 0xffdf79 };
export const teamColor: Record<Player, number> = { blue: 0x37e4ed, red: 0xff42b5 };
export const displayFont = "Impact, Arial Narrow, sans-serif";

export function label(text: string, size: number, fill = color.white, weight: "600" | "800" | "900" = "800") {
  return new Text({
    text, resolution: 2,
    style: { fontFamily: "system-ui, sans-serif", fontSize: size, fontWeight: weight, fill },
  });
}

export function plate(g: Graphics, x: number, y: number, w: number, h: number, cut: number) {
  return g.poly([x + cut, y, x + w, y, x + w, y + h - cut, x + w - cut, y + h, x, y + h, x, y + cut]);
}

function hazard(g: Graphics, x: number, y: number, width: number, height: number, tint: number, alpha: number) {
  const lean = height * 0.67;
  const bar = height * 0.74;
  for (let left = x; left + bar + lean <= x + width; left += height * 1.14) {
    g.poly([left + lean, y, left + lean + bar, y, left + bar, y + height, left, y + height])
      .fill({ color: tint, alpha });
  }
}

export function broadcastPlate(g: Graphics, { x, y, width, height }: Bounds, face: number, tint: number, strength = 1) {
  const cut = Math.min(12, height * 0.31);
  plate(g, x, y + 1, width, height, cut).fill({ color: 0, alpha: 0.66 });
  plate(g, x, y, width, height, cut).fill(0x2b2633)
    .stroke({ color: 0x857b89, width: 1, alpha: 0.42 + strength * 0.41 });
  plate(g, x + 2, y + 2, width - 4, height - 4, Math.max(2, cut - 1))
    .fill(face).stroke({ color: tint, width: 0.85, alpha: strength * 0.8 });
  g.moveTo(x + cut, y + 1).lineTo(x + width - 2, y + 1)
    .moveTo(x + width - 1, y + height - cut).lineTo(x + width - cut, y + height - 1)
    .stroke({ color: 0xe2d2de, width: 0.9, alpha: 0.45 * strength });
  g.moveTo(x + 2, y + height - 1).lineTo(x + width - cut - 1, y + height - 1)
    .stroke({ color: tint, width: 1, alpha: 0.61 * strength });
  for (let line = y + 5; line < y + height - 3; line += 4)
    g.moveTo(x + cut + 1, line).lineTo(x + width - cut - 1, line)
      .stroke({ color: 0xb4a5b6, alpha: 0.064, width: 0.65 });
}

export function teamStrip(g: Graphics, { x, y, width, height }: Bounds, tint: number, active: boolean) {
  broadcastPlate(g, { x, y, width, height }, 0x190f34, tint, active ? 1 : 0.62);
  plate(g, x + 3, y + 3, 104, height - 6, 5).fill({ color: tint, alpha: active ? 0.14 : 0.07 });
  g.moveTo(x + 7, y + 10).lineTo(x + 7, y + height - 6)
    .stroke({ color: tint, alpha: active ? 1 : 0.50, width: 2 });
  hazard(g, x + width - 97, y + height - 9, 28, 3, tint, active ? 0.63 : 0.32);
  broadcastPlate(g, { x: x + width - 63, y: y + 3, width: 57, height: height - 6 }, 0x0b0c15, tint, active ? 0.97 : 0.68);
}

export function turnSwitch(g: Graphics, { x, y, width, height }: Bounds, disabled: boolean, emphasized: boolean) {
  const accent = disabled ? 0x726276 : emphasized ? 0xfff2ad : 0xffda63;
  broadcastPlate(g, { x, y, width, height }, disabled ? 0x1d1923 : emphasized ? 0xffe43c : 0xf5bf38, accent, disabled ? 0.58 : 1);
  g.poly([x + width - 19, y + 3, x + width - 3, y + 3, x + width - 3, y + height - 7,
    x + width - 7, y + height - 3, x + width - 23, y + height - 3]).fill({ color: accent, alpha: disabled ? 0.07 : 0.20 });
  g.moveTo(x + width - 14, y + height / 2 - 3.4).lineTo(x + width - 10, y + height / 2)
    .lineTo(x + width - 14, y + height / 2 + 3.4).stroke({ color: disabled ? accent : 0x281427, width: 1.7 });
}

export function resultPlate(g: Graphics) {
  broadcastPlate(g, { x: -179, y: -43, width: 358, height: 86 }, 0x150e1b, 0xff325d);
  hazard(g, -158, -37, 53, 5, color.red, 0.85);
  hazard(g, 105, -37, 53, 5, color.red, 0.85);
  g.moveTo(-156, -3).lineTo(-93, -3).moveTo(93, -3).lineTo(156, -3)
    .stroke({ color: 0xe2859c, width: 0.8, alpha: 0.54 });
  return g;
}

export function insignia(g: Graphics, kind: string, tint: number) {
  switch (kind) {
    case "runner":
      g.poly([4, -14, -11, 2, -2, 2, -6, 15, 12, -4, 3, -4]).fill(tint);
      break;
    case "gunner":
      g.poly([-13, -6, -3, -6, 0, -10, 10, -10, 14, -5, 14, 2, 5, 2, 0, 10, -5, 10, -2, 2, -13, 2]).fill(tint);
      break;
    case "enforcer":
    case "armour":
    case "core-021":
    case "core-023":
      g.poly([0, -14, 13, -9, 11, 6, 0, 14, -11, 6, -13, -9]).fill(tint);
      g.moveTo(-8, -4).lineTo(0, 0).lineTo(8, -4).stroke({ color: color.black, width: 3 });
      break;
    case "barricade":
      g.rect(-13, -8, 26, 16).stroke({ color: tint, width: 2 });
      for (const x of [-10, -3, 4]) g.moveTo(x, 7).lineTo(x + 6, -7).stroke({ color: tint, width: 3 });
      break;
    case "firepower":
    case "core-022":
      g.circle(0, 0, 9).stroke({ color: tint, width: 2 });
      g.moveTo(0, -14).lineTo(0, 14).moveTo(-14, 0).lineTo(14, 0).stroke({ color: tint, width: 2 });
      break;
    case "cryo-blast":
    case "core-025":
      iceMark(g, 0, 0, 13, tint, 2);
      break;
    case "core-024":
      g.moveTo(-14, 1).lineTo(-6, 1).lineTo(-2, -8).lineTo(3, 9).lineTo(7, 1).lineTo(14, 1)
        .stroke({ color: tint, width: 3 });
      break;
    default:
      g.poly([-9, -11, 9, -11, 13, -2, 8, 11, -8, 11, -13, -2]).fill(tint);
      g.moveTo(-8, -2).lineTo(8, -2).moveTo(-5, 5).lineTo(5, 5).stroke({ color: color.black, width: 3 });
  }
  return g;
}

export function iceMark(g: Graphics, x: number, y: number, r: number, tint: number, width: number) {
  return g.moveTo(x, y - r).lineTo(x, y + r)
    .moveTo(x - r * 0.86, y - r / 2).lineTo(x + r * 0.86, y + r / 2)
    .moveTo(x - r * 0.86, y + r / 2).lineTo(x + r * 0.86, y - r / 2)
    .stroke({ color: tint, width });
}

export function arenaArt(width: number, height: number, floor?: Texture, floorMark?: Texture) {
  const layer = new Container({ eventMode: "none" });
  const g = new Graphics();
  layer.addChild(g);
  const w = width * arena.tile;
  const h = height * arena.tile;
  const bottom = dockRail.y + dockRail.height;
  const { x: left, y: top } = arenaFrame;
  const frameWidth = arenaFrame.width + (width - 8) * arena.tile;
  const right = left + frameWidth;
  const steel = new FillGradient({
    type: "linear", textureSpace: "local", start: { x: 0, y: 0 }, end: { x: 1, y: 0.72 },
    colorStops: [{ offset: 0, color: 0x99909e }, { offset: 0.18, color: 0x3a3342 },
      { offset: 0.41, color: 0x655767 }, { offset: 0.58, color: 0x292331 },
      { offset: 0.81, color: 0x352b3b }, { offset: 1, color: 0x786374 }],
  });
  const frameHeight = bottom - top;
  plate(g, left - 1, top + 3, frameWidth + 3, frameHeight + 2, 9).fill({ color: 0, alpha: 0.72 });
  plate(g, left, top, frameWidth, frameHeight, 9).fill(steel).stroke({ color: 0xb96fea, width: 1.3 });
  g.moveTo(left + 1.5, bottom - 5).lineTo(left + 1.5, top + 10).lineTo(left + 9, top + 1.5).lineTo(right - 2, top + 1.5)
    .stroke({ color: 0xf5dce5, alpha: 0.54, width: 1 });
  g.moveTo(right - 1.5, top + 4).lineTo(right - 1.5, bottom - 9).lineTo(right - 9, bottom - 2)
    .stroke({ color: 0xf43363, alpha: 0.64, width: 1 });
  for (const x of [left + 4, right - 8]) {
    plate(g, x, arena.y + 12, 4, h - 24, 2).fill(0x170e1a).stroke({ color: 0xcf98ac, width: 0.55, alpha: 0.52 });
    const y = arena.y + h - 37;
    for (let p = arena.y + 37; p < y; p += 72) {
      g.rect(x + 1, p, 2, 26).fill(0x9e2750);
      g.rect(x + 1.5, p + 1, 0.9, 24).fill({ color: 0xff91ad, alpha: 0.76 });
      g.circle(x + 2, p + 33, 1.35).fill(0xc2a4b1).stroke({ color: 0x241c25, width: 0.7 });
    }
  }
  hazard(g, left + 11, arena.y - 5, frameWidth - 22, 4, 0xffd852, .68);
  hazard(g, left + 11, arena.y + h + 1, frameWidth - 22, 4, 0xffd852, .68);
  broadcastPlate(g, dockRail, 0x160c2a, 0xf634a5, 0.94);
  hazard(g, dockRail.x + 229, bottom - 4.3, 105, 2.7, color.red, 0.85);
  hazard(g, dockRail.x + 13, bottom - 4.3, 86, 2.7, color.red, 0.70);
  g.rect(arena.x - 3, arena.y - 2, w + 6, h + 4).fill(0x120d18).stroke({ color: 0x82717f, width: 0.85 });
  g.rect(arena.x, arena.y, w, h).fill(0x2e2950);
  if (floor) {
    const surface = new Sprite({ texture: floor, tint: 0xded4ff, alpha: 0.59 });
    surface.position.set(arena.x, arena.y);
    surface.setSize(w, h);
    layer.addChild(surface);
  }

  if (floorMark) {
    const mark = new Sprite({ texture: floorMark, tint: 0xbac9ff, alpha: .16 });
    mark.anchor.set(.5);
    mark.position.set(arena.x + w / 2, arena.y + h / 2);
    mark.setSize(w * .7, w * .7 * floorMark.height / floorMark.width);
    layer.addChild(mark);
  }

  // The team colours are pinned to the physical deployment ends.
  const endLight = new FillGradient({
    type: "linear", textureSpace: "local", start: { x: 0, y: 0 }, end: { x: 0, y: 1 },
    colorStops: [{ offset: 0, color: "#ff42b56d" }, { offset: 0.075, color: "#ff42b52e" },
      { offset: 0.21, color: "#ff42b500" }, { offset: 0.79, color: "#37e4ed00" },
      { offset: 0.925, color: "#37e4ed2e" }, { offset: 1, color: "#37c9ff75" }],
  });
  const railLight = new FillGradient({
    type: "linear", textureSpace: "local", start: { x: 0, y: 0 }, end: { x: 1, y: 0 },
    colorStops: [{ offset: 0, color: "#f18cb71a" }, { offset: 0.11, color: "#f18cb700" },
      { offset: 0.89, color: "#9c9fff00" }, { offset: 1, color: "#9c9fff1a" }],
  });
  const reflections = new Graphics().rect(arena.x, arena.y, w, h).fill(endLight);
  reflections.once("destroyed", () => endLight.destroy());
  const seams = new Graphics().rect(arena.x, arena.y, w, h).fill(railLight);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const x = arena.x + col * arena.tile;
      const y = arena.y + row * arena.tile;
      seams.moveTo(x, y + arena.tile).lineTo(x, y).lineTo(x + arena.tile, y)
        .stroke({ color: 0x110e16, width: 1.25, alpha: 0.86 });
      seams.moveTo(x + 0.9, y + arena.tile - 1).lineTo(x + 0.9, y + 0.9).lineTo(x + arena.tile - 1, y + 0.9)
        .stroke({ color: 0xa1a5d5, alpha: 0.62, width: 0.75 });
    }
  }
  seams.rect(arena.x, arena.y, w, h).stroke({ color: 0x716372, width: 0.75 });
  seams.once("destroyed", () => railLight.destroy());
  g.once("destroyed", () => steel.destroy());
  layer.addChild(reflections, seams);
  return { layer, reflections };
}

export function obstacleArt(g: Graphics, x: number, y: number) {
  broadcastPlate(g, { x: x - 14, y: y - 14, width: 28, height: 28 }, 0x454050, 0xa78c97, 0.77);
  plate(g, x - 10, y - 10, 20, 20, 4).fill(0x302734).stroke({ color: 0x685766, width: 0.7 });
  hazard(g, x - 9, y - 3.5, 19, 7, 0xffad79, 0.68);
  g.moveTo(x - 10, y - 8).lineTo(x + 8, y - 8).moveTo(x - 8, y + 8).lineTo(x + 8, y + 8)
    .stroke({ color: 0xb7a0a8, width: 0.7, alpha: 0.62 });
}
