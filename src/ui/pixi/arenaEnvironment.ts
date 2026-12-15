import { Assets, Container, Graphics, Sprite, Texture } from "pixi.js";
import { arenaAtmosphere } from "./arenaAtmosphere";
import { sceneWidth, type MatchLayout } from "./layout";

export async function loadVenue() {
  const [floor, terraces, frontRow, barrier] = await Promise.all(
    ["steel", "terraces", "front-row", "barrier"].map(name =>
      Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/ca7/arena/${name}.webp`)),
  );
  return { floor, terraces, frontRow, barrier };
}

function barricade(texture: Texture, length: number, depth: number) {
  const wall = new Container();
  const count = Math.max(1, Math.round(length / 70));
  const span = length / count;
  for (let i = 0; i < count; i++) {
    const section = new Sprite(texture);
    section.setSize(span, depth);
    section.x = i * span;
    wall.addChild(section);
  }
  return wall;
}

function drawCardBay(g: Graphics, width: number, depth: number, trim: number) {
  const bevel = Math.min(19, depth * 0.24);
  const profile = (inset: number, drop = 0) => {
    const end = width - inset;
    const bottom = depth - inset + drop;
    const top = inset + drop;
    return g.moveTo(inset, top + bevel * 1.7)
      .lineTo(inset + bevel, top + bevel * 0.7)
      .quadraticCurveTo(width / 2, top - bevel * 0.55, end - bevel, top + bevel * 0.7)
      .lineTo(end, top + bevel * 1.7).lineTo(end, bottom - bevel)
      .lineTo(end - bevel, bottom).lineTo(inset + bevel, bottom).lineTo(inset, bottom - bevel).closePath();
  };
  profile(1, 4).fill({ color: 0x08040b, alpha: 0.7 });
  profile(0).fill({ color: 0x110d32, alpha: 0.82 }).stroke({ color: 0x9c84d6, alpha: 0.85, width: 1.1 });
  profile(4).fill({ color: 0x0c0928, alpha: 0.79 }).stroke({ color: trim, alpha: 0.54, width: 0.9 });
  g.moveTo(12, bevel * 1.65).lineTo(bevel + 7, bevel * 0.75)
    .quadraticCurveTo(width / 2, -bevel * 0.26, width - bevel - 7, bevel * 0.75)
    .lineTo(width - 12, bevel * 1.65).stroke({ color: 0xdcbfff, alpha: 0.48, width: 0.9 });
  for (const x of [8, width - 8]) {
    for (const y of [bevel * 2.2, depth - bevel * 0.72]) {
      g.circle(x, y, 1.65).fill(0xb6adc9).stroke({ color: 0x17112e, width: 0.85 });
    }
  }
  return g;
}

export function arenaEnvironment(layout: MatchLayout, venue: Awaited<ReturnType<typeof loadVenue>>, height: number) {
  const { arena, dockRail } = layout;
  const splitY = dockRail.y + dockRail.height;
  const layer = new Container({ eventMode: "none" });
  const bay = new Graphics();
  const stands = new Sprite(venue.terraces);
  const spectators = new Sprite(venue.frontRow);
  const lowerStands = new Sprite({ texture: venue.terraces, tint: 0x9899b6 });
  const visitor = drawCardBay(new Graphics(), 226, 72, 0xa33de2);
  visitor.position.set((sceneWidth - 226) / 2, layout.opponentPlate.y - 47 * layout.opponentScale);
  visitor.scale.set(layout.opponentScale);
  visitor.alpha = .8;
  const home = drawCardBay(new Graphics(), 404, 148, 0x876cf0);
  const bottom = (height - layout.y) / layout.scale;
  const top = -layout.y / layout.scale;
  const gallery = layout.opponentPlate.y - top;
  const wallHeight = Math.min(21, gallery * .4);
  const wall = barricade(venue.barrier, sceneWidth, wallHeight);
  const lowerWall = barricade(venue.barrier, sceneWidth, 22);
  const backing = new Graphics().rect(0, layout.opponentPlate.y, sceneWidth, splitY - layout.opponentPlate.y).fill(0x100e17);
  const atmosphere = arenaAtmosphere(layout, layout.opponentPlate.y - wallHeight / 2, bottom - 11);
  layer.addChild(bay, stands, lowerStands, spectators, backing, wall, lowerWall);
  // Only height-constrained boards have space for side armour.
  if (arena.x >= 5) {
    const depth = Math.min(24, arena.x);
    for (const edge of [arena.x, sceneWidth - arena.x + depth]) {
      const side = barricade(venue.barrier, arena.height, depth);
      side.rotation = Math.PI / 2;
      side.position.set(edge, arena.y);
      layer.addChild(side);
    }
  }
  layer.addChild(visitor, home, atmosphere.layer);

  const overhang = Math.min(layout.x / layout.scale, 26);
  const width = sceneWidth + overhang * 2;
  bay.rect(-overhang, top, width, bottom - top).fill(0x0e0c18);
  stands.position.set(-overhang, top);
  stands.setSize(width, Math.max(width / 3, gallery));
  // Crop the front row at the shoulders rather than squashing faces on short screens.
  const frontHeight = Math.min(width / 3, Math.max(76, gallery * 1.05));
  spectators.setSize(width, frontHeight);
  spectators.position.set(-overhang, top + gallery * .13 - frontHeight * .12);
  wall.position.set(0, layout.opponentPlate.y - wallHeight);
  lowerStands.setSize(width * 1.45, width * 1.45 / 3);
  lowerStands.position.set(-overhang, Math.max(splitY, bottom - lowerStands.height + 10));
  lowerWall.position.set(0, bottom - 22);
  home.position.set((sceneWidth - 404) / 2, splitY + 4);
  home.scale.y = layout.handScale;
  atmosphere.resize(height, layout);

  return { layer, atmosphere };
}
