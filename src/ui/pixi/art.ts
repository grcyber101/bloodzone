import { Container, FillGradient, Graphics, Text } from "pixi.js";
import { abilityDescription, hasShield } from "../../engine/abilities";
import type { FighterTraits } from "../../engine/auras";
import { auraNotes } from "./matchFeedback";
import { cardDefinition } from "../../engine/cardDefinitions";
import { teamName, UNIT_DEFINITIONS } from "../../engine/config";
import type { CardInstance, Player, Unit } from "../../engine/types";
import { arena, arenaFrame, cardPreviewSize, dockRail, fighterPreviewSize, sceneHeight, sceneWidth, type Bounds } from "./layout";

export const color = { black: 0x100e13, red: 0xed263d, steel: 0x36343b, white: 0xe4dfd9, muted: 0xaaa3a6, ready: 0xffdf79 };
export const teamColor: Record<Player, number> = { blue: 0x37e4ed, red: 0xff42b5 };

export function fighterInspection(unit: Unit, traits: FighterTraits, availability: string, temporaryStatuses: string[]) {
  const tint = teamColor[unit.player];
  const { width } = fighterPreviewSize;
  const descriptions = [...temporaryStatuses, ...auraNotes(traits), ...traits.abilities.map(({ definition }) => abilityDescription(definition))];
  const abilities = label(descriptions.join("\n"), 11, color.white, "600");
  abilities.position.set(11, 69);
  abilities.style.wordWrap = true;
  abilities.style.wordWrapWidth = width - 22;
  const height = descriptions.length ? 78 + abilities.height : fighterPreviewSize.height;
  const node = new Container();
  const background = plate(new Graphics(), 2, 3, width, height, 8).fill({ color: 0, alpha: 0.65 });
  plate(background, 0, 0, width, height, 8).fill(0x18161f).stroke({ color: tint, width: 1.2 });
  background.rect(11, 4, width - 17, 1).fill({ color: tint, alpha: 0.45 });
  const name = label(UNIT_DEFINITIONS[unit.kind].name.toUpperCase(), 16);
  name.position.set(11, 9);
  const status = label([teamName(unit.player), availability, hasShield(unit) && "Shield", traits.enraged && "Enraged"]
    .filter(Boolean).join(" · ").toUpperCase(), 10, tint);
  status.position.set(11, 30);
  const { movement, range, attack } = traits.attributes;
  const stats = label(`MOV ${movement}   RNG ${range}   ATK ${attack}   DEF ${unit.defence}/${unit.maxDefence}`, 12);
  stats.position.set(11, 49);
  node.addChild(background, name, status, stats);
  node.addChild(abilities);
  return { node, height };
}

export function label(text: string, size: number, fill = color.white, weight: "600" | "800" | "900" = "800") {
  return new Text({
    text, resolution: 2,
    style: { fontFamily: "system-ui, sans-serif", fontSize: size, fontWeight: weight, fill },
  });
}

export function plate(g: Graphics, x: number, y: number, w: number, h: number, cut: number) {
  return g.poly([x + cut, y, x + w, y, x + w, y + h - cut, x + w - cut, y + h, x, y + h, x, y + cut]);
}

export function teamStrip(g: Graphics, { x, y, width, height }: Bounds, tint: number, active: boolean) {
  plate(g, x, y + 2, width, height, 8).fill({ color: 0, alpha: 0.6 });
  plate(g, x, y, width, height, 8).fill(0x1a1a21).stroke({ color: 0x54505b, width: 1 });
  plate(g, x + 2, y + 2, width - 4, height - 4, 7).fill({ color: tint, alpha: active ? 0.10 : 0.045 });
  g.moveTo(x + 9, y + 1).lineTo(x + width - 1, y + 1)
    .stroke({ color: tint, alpha: active ? 0.64 : 0.32, width: 1 });
  g.moveTo(x + 5, y + 11).lineTo(x + 5, y + height - 4)
    .stroke({ color: tint, alpha: active ? 0.95 : 0.48, width: 2 });
  plate(g, x + width - 62, y + 3, 57, height - 6, 5).fill(0x101015)
    .stroke({ color: tint, alpha: active ? 0.53 : 0.30, width: 0.9 });
}

export function turnSwitch(g: Graphics, { x, y, width, height }: Bounds, disabled: boolean, emphasized: boolean) {
  const accent = disabled ? 0x66515a : emphasized ? 0xff6879 : 0xf15669;
  plate(g, x, y, width, height, 6)
    .fill(disabled ? 0x241e25 : emphasized ? 0x851d31 : 0x601a2a)
    .stroke({ color: accent, width: emphasized && !disabled ? 1.5 : 1 });
  g.moveTo(x + 9, y + 2).lineTo(x + width - 2, y + 2)
    .stroke({ color: accent, width: 0.8, alpha: 0.5 });
  g.moveTo(x + width - 21, y + 5).lineTo(x + width - 21, y + height - 5)
    .stroke({ color: accent, width: 0.8, alpha: 0.5 });
  g.moveTo(x + width - 14, y + height / 2 - 3).lineTo(x + width - 10, y + height / 2)
    .lineTo(x + width - 14, y + height / 2 + 3).stroke({ color: accent, width: 1.6 });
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
    case "cryo-blast":
      iceMark(g, 0, 0, 13, tint, 2);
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

export function arenaArt(width: number, height: number) {
  const g = new Graphics().rect(0, 0, sceneWidth, sceneHeight).fill(color.black);
  const w = width * arena.tile;
  const h = height * arena.tile;
  const bottom = dockRail.y + dockRail.height;
  const { x: left, y: top } = arenaFrame;
  const frameWidth = arenaFrame.width + (width - 8) * arena.tile;
  const right = left + frameWidth;
  const steel = new FillGradient({
    type: "linear", textureSpace: "local", start: { x: 0, y: 0 }, end: { x: 1, y: 0.72 },
    colorStops: [{ offset: 0, color: 0x605b64 }, { offset: 0.31, color: 0x333139 },
      { offset: 0.68, color: 0x26242b }, { offset: 1, color: 0x4d4852 }],
  });
  const frameHeight = bottom - top;
  g.roundRect(left + 2, top + 4, frameWidth, frameHeight - 1, 4).fill({ color: 0, alpha: 0.60 });
  g.roundRect(left, top, frameWidth, frameHeight, 4).fill(steel).stroke({ color: 0x77727d, width: 1.2 });
  g.moveTo(left + 2, bottom - 5).lineTo(left + 2, top + 5).lineTo(right - 5, top + 2)
    .stroke({ color: 0xc1b7c4, alpha: 0.22, width: 1 });
  plate(g, dockRail.x + 4, dockRail.y + 2, dockRail.width - 8, dockRail.height - 5, 5)
    .fill(0x141318).stroke({ color: 0x4d4852, width: 1 });
  g.moveTo(dockRail.x + 7, bottom - 1).lineTo(dockRail.x + dockRail.width - 7, bottom - 1)
    .stroke({ color: 0xa299a9, alpha: 0.32, width: 1 });
  g.rect(arena.x - 2, arena.y - 2, w + 4, h + 4).fill(0x141318).stroke({ color: 0x57535c, width: 0.8 });
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const x = arena.x + col * arena.tile;
      const y = arena.y + row * arena.tile;
      g.rect(x, y, arena.tile, arena.tile).fill((row + col) % 2 ? 0x222126 : 0x201f24);
      g.moveTo(x, y + arena.tile).lineTo(x, y).lineTo(x + arena.tile, y).stroke({ color: 0x56535b, width: 0.8 });
    }
  }
  g.rect(arena.x, arena.y, w, h).stroke({ color: 0x615b65, width: 0.7 });
  g.once("destroyed", () => steel.destroy());
  return g;
}

export function obstacleArt(g: Graphics, x: number, y: number) {
  g.rect(x - 12, y - 12, 28, 28).fill({ color: 0, alpha: 0.4 });
  g.rect(x - 14, y - 14, 28, 28).fill(0x57535d).stroke({ color: 0x938b99, width: 1.3 });
  g.moveTo(x - 10, y + 9).lineTo(x + 9, y - 10).stroke({ color: 0x242229, width: 4 });
}

export function cardArt(instance: CardInstance, tint: number) {
  const card = cardDefinition(instance);
  const node = new Container();
  const g = new Graphics();
  plate(g, -36, -55, 78, 111, 9).fill({ color: 0, alpha: 0.68 });
  g.roundRect(-39, -59, 78, 111, 5).fill(0x3a363d).stroke({ color: tint, width: 1.15, alpha: 0.92 });
  g.rect(-33, -53, 66, 98).stroke({ color: 0xae9cae, width: 0.8, alpha: 0.38 });
  g.rect(-32, -36, 64, 55).fill(0x19181f).stroke({ color: 0x797582, width: 0.8 });
  if (card.id === "cryo-blast") iceMark(g, 0, -9, 16, 0xbceaff, 2);
  else g.poly([-21, -24, 16, -25, 24, -5, 1, 12, -24, -6]).fill(0x596672);
  g.circle(-24, -43, 11).fill(0x18232b).stroke({ color: tint, width: 1.4 });
  const cost = label(String(card.cost), 14, color.white, "900");
  cost.anchor.set(0.5);
  cost.position.set(-24, -43);
  const abbreviations = { runner: "RUN", brawler: "BRW", gunner: "GUN", enforcer: "ENF", barricade: "WALL", armour: "ARM", firepower: "FIRE", "cryo-blast": "CRYO" };
  const code = label(abbreviations[card.id], 9, color.white, "900");
  code.position.set(-29, 24);
  const name = label(card.name.toUpperCase(), 9, color.white, "800");
  name.anchor.set(0.5, 0);
  name.position.set(0, 26);
  node.addChild(g, code, name, cost);
  return { node, code, name };
}

export function inspectionArt(instance: CardInstance, tint: number, affordable: boolean, allowed = true) {
  const card = cardDefinition(instance);
  const accent = card.category === "Character" ? tint : card.category === "Arena" ? 0xf2c181 : 0xc997ec;
  const { width, height } = cardPreviewSize;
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
  const abilities = card.effect.type === "deploy" ? card.effect.abilities?.map(abilityDescription) : undefined;
  const compact = (abilities?.length ?? 0) >= 3;
  const description = label(abilities ? `${abilities.join("\n")}\nHome row · ready next turn in combat` : card.description,
    compact ? 13 : abilities ? 15 : 20, color.white, "600");
  description.style.wordWrap = true;
  description.style.wordWrapWidth = width - 38;
  description.style.lineHeight = compact ? 16 : abilities ? 19 : 24;
  const attributes = card.effect.type === "deploy" ? card.effect.attributes : undefined;
  description.position.set(19, attributes ? 211 : 179);
  if (attributes) {
    const statLine = label(`MOV ${attributes.movement}   RNG ${attributes.range}   ATK ${attributes.attack}   DEF ${attributes.defence}`, 15, accent, "900");
    statLine.position.set(19, 184);
    node.addChild(g, graphic, name, type, cost, statLine, description);
  } else node.addChild(g, graphic, name, type, cost, description);
  const hint = label(!allowed ? "COMBAT ONLY" : affordable ? "DRAG TO PLAY" : "NOT ENOUGH ACTIONS", 11, affordable && allowed ? accent : color.ready);
  hint.position.set(19, 315);
  node.addChild(hint);
  return node;
}
