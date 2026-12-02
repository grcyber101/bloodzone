import { Container, Graphics, Text } from "pixi.js";
import { CARDS } from "../../engine/cardDefinitions";
import type { CardInstance, Player } from "../../engine/types";
import { arena, inspectionArea, sceneHeight, sceneWidth, turnArea } from "./layout";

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
  const bottom = arena.y + h;
  plate(g, 2, 30, 416, bottom + 14, 20).fill(0x18161b).stroke({ color: 0x433a40, width: 2 });
  plate(g, 9, 47, 402, bottom - 18, 15).fill(0x211f25).stroke({ color: 0x060609, width: 4 });
  g.rect(arena.x - 7, arena.y - 7, w + 14, h + 14).fill(0x0a090d);
  g.rect(arena.x - 4, arena.y - 4, w + 8, h + 8).stroke({ color: 0x766b6e, width: 1.6 });
  for (const x of [13, 407]) {
    g.rect(x - 3, arena.y + 12, 6, h - 24).fill(color.steel);
    for (let y = arena.y + 26; y < bottom - 12; y += 43) {
      g.rect(x - 3, y, 6, 10).fill(0x100e13);
      g.circle(x, y - 6, 1.4).fill(0x9e8c8a);
    }
  }
  for (const x of [arena.x - 3, arena.x + w + 3]) {
    g.rect(x - 1, arena.y - 5, 2, 26).fill(color.red);
    g.rect(x - 1, bottom - 20, 2, 26).fill(color.red);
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
  for (let y = 4; y < arena.y; y += 4) g.rect(5, y, 410, 1).fill({ color: color.white, alpha: 0.04 });
  plate(g, 5, 652, 410, 144, 21).fill(0x1c1920).stroke({ color: 0x51474e, width: 1.3 });
  g.moveTo(15, turnArea.y).lineTo(259, turnArea.y).stroke({ color: 0x67545c, width: 1.3 });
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
  const abbreviations = { runner: "RUN", brawler: "BRW", gunner: "GUN", enforcer: "ENF", barricade: "WALL", armour: "ARM", firepower: "FIRE" };
  const code = label(abbreviations[card.id], 10, accent, "900");
  code.position.set(-29, -24);
  const name = label(card.name.toUpperCase(), card.name.length > 8 ? 10 : 12);
  name.position.set(-29, 31);
  node.addChild(g, art, code, name, cost);
  return node;
}

export function inspectionArt(instance: CardInstance, tint: number, affordable: boolean) {
  const card = CARDS[instance.definitionId];
  const accent = card.category === "Character" ? tint : card.category === "Arena" ? 0xf2c181 : 0xc997ec;
  const { width, height } = inspectionArea;
  const node = new Container();
  const g = new Graphics();
  plate(g, 5, 9, width, height, 15).fill({ color: 0, alpha: 0.7 });
  plate(g, 0, 0, width, height, 15).fill(0x232028).stroke({ color: accent, width: 2.5 });
  plate(g, 9, 9, width - 18, height - 18, 11).fill(0x15141a).stroke({ color: 0x80737b, width: 1.2 });
  plate(g, 18, 76, width - 36, 87, 7).fill(0x342c38).stroke({ color: accent, width: 1 });
  for (let y = 80; y < 162; y += 5) g.rect(20, y, width - 40, 1).fill({ color: accent, alpha: 0.11 });
  g.circle(128, 119, 31).stroke({ color: accent, width: 1.3 });
  g.circle(213, 39, 21).fill(accent);
  const graphic = insignia(new Graphics(), card.id, accent);
  graphic.position.set(128, 119);
  graphic.scale.set(1.8);
  const cost = label(String(card.cost), 25, color.black, "900");
  cost.anchor.set(0.5);
  cost.position.set(213, 39);
  const name = label(card.name, 26, color.white, "900");
  name.position.set(19, 22);
  const type = label(`${card.category.toUpperCase()}  /  ACTIONS`, 12, accent);
  type.position.set(20, 54);
  const description = label(card.description, 20, color.white, "600");
  description.style.wordWrap = true;
  description.style.wordWrapWidth = width - 38;
  description.style.lineHeight = 24;
  const attributes = card.effect.type === "deploy" ? card.effect.attributes : undefined;
  description.position.set(19, attributes ? 211 : 179);
  if (attributes) {
    const statLine = label(`MOV ${attributes.movement}   RNG ${attributes.range}   ATK ${attributes.attack}   DEF ${attributes.defence}`, 15, accent, "900");
    statLine.position.set(19, 184);
    node.addChild(g, graphic, name, type, cost, statLine, description);
  } else node.addChild(g, graphic, name, type, cost, description);
  const hint = label(affordable ? "DRAG TO PLAY  /  AIM TO TARGET" : "NOT ENOUGH ACTIONS", 11, affordable ? accent : color.ready);
  hint.position.set(19, 315);
  node.addChild(hint);
  return node;
}
