import { Container, FillGradient, Graphics, Sprite, Text, type Texture } from "pixi.js";
import type { Player } from "../../engine/types";
import { boardQuad, type ArenaGeometry, type Bounds } from "./layout";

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

export function teamStrip(g: Graphics, bounds: Bounds, tint: number, active: boolean, upper: boolean, extras: number) {
  const { x, y, width, height } = bounds;
  const top = y + (upper ? 2 : 6);
  const h = height - 8;
  broadcastPlate(g, { x, y: top, width, height: h }, 0x0d0d14, tint, active ? 1 : .68);
  g.moveTo(x + 12, top + h - 3).lineTo(x + width - 20, top + h - 3)
    .stroke({color: tint, width: 1.5, alpha: active ? .95 : .5});
  if (extras < 2) {
    plate(g, x + 4, top + 3, 84, h - 6, 8).fill({ color: tint, alpha: active ? .28 : .15 });
    g.moveTo(x + 12, top + 3).lineTo(x + 82, top + 3).stroke({ color: tint, width: 1 });
  }
  if (!extras) {
    plate(g, x + 79, top + 3, 86, h - 6, 9)
      .fill(0x09090f).stroke({color: 0xccc2b5, width: 1.2});
  }
  if (upper) hazard(g, x + width - 57, top + h / 2 - 4, 46, 8, tint, active ? 1 : .50);
  else if (active && !extras) hazard(g, x + 178, top + h - 6, 105, 4, tint, .8);
}

export function turnSwitch(g: Graphics, { x, y, width, height }: Bounds, disabled: boolean, emphasized: boolean) {
  const accent = disabled ? 0x967f67 : emphasized ? 0xf2e7ce : 0xffdc6e;
  broadcastPlate(g, { x, y, width, height }, disabled ? 0x211a19 : emphasized ? 0xffdd2c : 0xffb908, accent, disabled ? 0.58 : 1);
  g.poly([x + width - 19, y + 3, x + width - 3, y + 3, x + width - 3, y + height - 7,
    x + width - 7, y + height - 3, x + width - 23, y + height - 3]).fill({ color: accent, alpha: disabled ? 0.07 : 0.20 });
  if (!disabled) {
    g.moveTo(x + 12, y + 3).lineTo(x + width - 3, y + 3).stroke({color: 0xfff4a8, width: 1.7})
      .moveTo(x + 4, y + height - 4).lineTo(x + width - 12, y + height - 4).stroke({color: 0xca5400, width: 2});
  }
  g.moveTo(x + width - 14, y + height / 2 - 3.4).lineTo(x + width - 10, y + height / 2)
    .lineTo(x + width - 14, y + height / 2 + 3.4).stroke({ color: disabled ? accent : 0x141210, width: 1.7 });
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

export function arenaArt(width: number, height: number, arena: ArenaGeometry, floor: Texture) {
  const layer = new Container({ eventMode: "none" });
  const g = new Graphics();
  layer.addChild(g);
  const w = width * arena.tile;
  const h = height * arena.tile;
  const outline = boardQuad(arena, {x: 0, y: 0}, 0, width, height);
  g.poly(outline).fill(0x565866);
  const surface = new Sprite({ texture: floor, alpha: .72 });
  surface.position.set(arena.x, arena.y);
  surface.setSize(w, h);
  const mask = new Graphics().poly(outline).fill(0xffffff);
  surface.mask = mask;
  layer.addChild(surface, mask);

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
  const reflections = new Graphics().poly(outline).fill(endLight);
  reflections.once("destroyed", () => endLight.destroy());
  const seams = new Graphics().poly(outline).fill(railLight);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const tile = { x: col, y: row };
      const [a,b,,d] = boardQuad(arena, tile, 1.2);
      seams.poly(boardQuad(arena, tile)).stroke({color: 0x090811, width: 1.45})
        .moveTo(d.x, d.y).lineTo(a.x, a.y).lineTo(b.x, b.y)
        .stroke({ color: 0xe8d6c5, alpha: .55, width: .8 });
      if (arena.tile > 36) for (const p of boardQuad(arena, tile, 3.5)) {
        seams.circle(p.x, p.y, 1.35).fill(0x100e12).circle(p.x, p.y - .45, .72).fill(0xb7a99a);
      }
    }
  }
  seams.poly(outline).stroke({ color: 0x06050b, width: 1.4 });
  seams.once("destroyed", () => railLight.destroy());
  layer.addChild(reflections, seams);
  return { layer, reflections };
}
