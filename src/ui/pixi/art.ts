import { Container, Graphics, Text } from "pixi.js";
import { CARDS } from "../../engine/cardDefinitions";
import type { CardInstance, Player } from "../../engine/types";
import { arena, sceneHeight, sceneWidth } from "./layout";

export const color = { black: 0x100e13, red: 0xed263d, steel: 0x36343b, white: 0xe4dfd9, muted: 0xaaa3a6, ready: 0xffdf79 };
export const teamColor: Record<Player, number> = { blue: 0x37e4ed, red: 0xff42b5 };

export function label(text: string, size: number, fill = color.white, weight: "600" | "800" | "900" = "800") {
  return new Text({
    text, resolution: 2,
    style: { fontFamily: "system-ui, sans-serif", fontSize: size, fontWeight: weight, fill },
  });
}

export function plate(g: Graphics, x: number, y: number, w: number, h: number, cut: number) {
  return g.poly([x + cut, y, x + w, y, x + w, y + h - cut, x + w - cut, y + h, x, y + h, x, y + cut]);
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
      g.poly([0, -14, 13, -9, 11, 6, 0, 14, -11, 6, -13, -9]).fill(tint);
      g.moveTo(-8, -4).lineTo(0, 0).lineTo(8, -4).stroke({ color: color.black, width: 3 });
      break;
    case "barricade":
      g.rect(-13, -8, 26, 16).stroke({ color: tint, width: 2 });
      for (const x of [-10, -3, 4]) g.moveTo(x, 7).lineTo(x + 6, -7).stroke({ color: tint, width: 3 });
      break;
    case "firepower":
      g.circle(0, 0, 9).stroke({ color: tint, width: 2 });
      g.moveTo(0, -14).lineTo(0, 14).moveTo(-14, 0).lineTo(14, 0).stroke({ color: tint, width: 2 });
      break;
    default:
      g.poly([-9, -11, 9, -11, 13, -2, 8, 11, -8, 11, -13, -2]).fill(tint);
      g.moveTo(-8, -2).lineTo(8, -2).moveTo(-5, 5).lineTo(5, 5).stroke({ color: color.black, width: 3 });
  }
  return g;
}

export function arenaArt(width: number, height: number) {
  const g = new Graphics().rect(0, 0, sceneWidth, sceneHeight).fill(color.black);
  const w = width * arena.tile;
  const h = height * arena.tile;
  plate(g, 3, 49, 414, 642, 22).fill(0x18161b).stroke({ color: 0x433a40, width: 2 });
  plate(g, 12, 73, 396, 594, 18).fill(0x211f25).stroke({ color: 0x060609, width: 4 });
  g.rect(23, 94, 374, h + 16).fill(0x0a090d);
  g.rect(26, 95, 368, h + 14).stroke({ color: 0x766b6e, width: 2 });
  for (const x of [20, 400]) {
    g.rect(x - 3, 109, 6, h - 12).fill(color.steel);
    for (let y = 126; y < h + 94; y += 43) {
      g.rect(x - 3, y, 6, 10).fill(0x100e13);
      g.circle(x, y - 6, 1.4).fill(0x9e8c8a);
    }
  }
  for (const x of [31, 385]) {
    g.rect(x - 1, 94, 2, 27).fill(color.red);
    g.rect(x - 1, h + 83, 2, 27).fill(color.red);
  }
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const x = arena.x + col * arena.tile;
      const y = arena.y + row * arena.tile;
      g.rect(x, y, arena.tile, arena.tile).fill((row + col) % 2 ? 0x25232a : 0x201e25);
      g.moveTo(x, y + arena.tile).lineTo(x, y).lineTo(x + arena.tile, y).stroke({ color: 0x58515a, width: 0.8 });
      g.circle(x + 3.5, y + 3.5, 0.8).fill(0x6b6267);
    }
  }
  g.rect(arena.x, arena.y, w, h).stroke({ color: 0x817779, width: 1.6 });
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * 30;
    g.poly([x, 644, x + 9, 644, x + 4, 652, x - 5, 652]).fill({ color: 0xc7a372, alpha: 0.35 });
  }
  for (let y = 4; y < 90; y += 4) g.rect(5, y, 410, 1).fill({ color: color.white, alpha: 0.04 });
  plate(g, 6, 682, 408, 132, 18).fill(0x232128).stroke({ color: 0x51474e, width: 1.5 });
  plate(g, 10, 771, 400, 67, 11).fill(0x16141a).stroke({ color: 0x6e6268, width: 1.5 });
  g.rect(18, 776, 93, 2).fill(color.red);
  return g;
}

export function obstacleArt(g: Graphics, x: number, y: number) {
  g.ellipse(x + 2, y + 12, 18, 10).fill({ color: 0, alpha: 0.55 });
  plate(g, x - 16, y - 10, 33, 27, 4).fill(0x18171b).stroke({ color: 0x777176, width: 1 });
  plate(g, x - 17, y - 15, 33, 24, 4).fill(0x545057).stroke({ color: 0xaea5a6, width: 1.2 });
  for (const dx of [-10, -2, 6]) {
    g.poly([x + dx, y + 6, x + dx + 5, y + 6, x + dx + 11, y - 11, x + dx + 6, y - 11]).fill(0x26232b);
  }
  g.rect(x - 11, y + 12, 22, 2).fill(0x866c4c);
}

export function cardArt(instance: CardInstance, tint: number) {
  const card = CARDS[instance.definitionId];
  const node = new Container();
  const accent = card.category === "Character" ? tint : card.category === "Arena" ? 0xf2c181 : 0xc997ec;
  const g = new Graphics();
  plate(g, -36, -55, 78, 111, 9).fill({ color: 0, alpha: 0.68 });
  plate(g, -39, -59, 78, 111, 9).fill(0x26232c).stroke({ color: 0x91828a, width: 2 });
  plate(g, -34, -53, 68, 95, 6).fill(0x131218).stroke({ color: accent, width: 1, alpha: 0.9 });
  g.rect(-30, -31, 60, 47).fill(0x332c37);
  for (let y = -29; y < 16; y += 4) g.rect(-29, y, 58, 1).fill({ color: accent, alpha: 0.1 });
  g.circle(0, -7, 18).stroke({ color: accent, width: 1.25, alpha: 0.6 });
  g.moveTo(-29, -30).lineTo(-29, 17).lineTo(29, 17).stroke({ color: accent, width: 1.5 });
  g.circle(-23, -45, 10).fill(accent);
  const cost = label(String(card.cost), 15, color.black, "900");
  cost.anchor.set(0.5);
  cost.position.set(-23, -45);
  const art = insignia(new Graphics(), card.id, accent);
  art.position.set(0, -7);
  const type = label(card.category.toUpperCase(), 8, accent);
  type.position.set(-10, -49);
  const name = label(card.name.toUpperCase(), card.name.length > 8 ? 10 : 12);
  name.position.set(-29, 23);
  node.addChild(g, art, type, name, cost);
  return node;
}
