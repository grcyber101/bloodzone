import { Assets, Container, Graphics, Sprite, Texture } from "pixi.js";
import { arenaAtmosphere } from "./arenaAtmosphere";
import { boardPoint, sceneWidth, type MatchLayout } from "./layout";

export async function loadVenue() {
  const [floor, gallery, screen, block, barrier] = await Promise.all(
    ["iron", "newstands", "cast", "block", "bumper"].map(name =>
      Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/ca7/arena/${name}.webp`)),
  );
  return { floor, gallery, screen, block, barrier };
}

type Venue = Awaited<ReturnType<typeof loadVenue>>;

function grandstand(venue: Venue, height: number) {
  const tier = new Container();
  const crowd = new Sprite(venue.gallery);
  const span = Math.max(104, height);
  crowd.setSize(sceneWidth, span);
  crowd.y = (height - span) * .5;
  const crop = new Graphics().rect(0, 0, sceneWidth, height).fill(0xffffff);
  crowd.mask = crop;
  tier.addChild(crop);
  const screen = new Sprite(venue.screen);
  const w = Math.min(130, height * 1.4);
  screen.setSize(w, w * .4);
  screen.position.set((sceneWidth - w) / 2, height * .06);
  const frame = new Graphics();
  const { x, y } = screen;
  frame.rect(x - 6, y - 6, w + 12, screen.height + 15).fill(0x080711)
    .rect(x - 4, y - 4, w + 8, screen.height + 8).stroke({ color: 0xb1a49f, width: 2 })
    .rect(x - 3, y + screen.height + 5, w + 6, 1.2).fill(0xff3981);
  const glass = new Graphics();
  for (let line = 0; line < screen.height; line += 3)
    glass.rect(x, y + line, w, .8).fill({ color: 0x0c061b, alpha: .36 });
  tier.addChild(crowd, frame, screen, glass);
  return tier;
}

function sideWalls(layout: MatchLayout, texture: Texture) {
  const walls = new Container();
  const { arena } = layout;
  const top = boardPoint(arena, 0, 0).x;
  const bottom = boardPoint(arena, 0, arena.height / arena.tile).x;
  const lean = Math.atan((top - bottom) / arena.height);
  const sections = 5;
  const length = arena.height / sections;
  for (const sign of [1, -1]) {
    const edge = new Container();
    edge.position.set(sign === 1 ? 0 : sceneWidth, arena.y);
    edge.scale.x = sign;
    const casing = new Graphics();
    casing.poly([0, 0, top, 0, bottom, arena.height, 0, arena.height]).fill({ color: 0x120e18, alpha: .55 });
    edge.addChild(casing);
    for (let i = 0; i < sections; i++) {
      const start = top + (bottom - top) * i / sections;
      const panel = new Sprite(texture);
      panel.position.set(start + 1, length * i);
      panel.rotation = Math.PI / 2 + lean;
      panel.skew.x = lean;
      panel.setSize(length / Math.cos(lean), 28);
      edge.addChild(panel);
    }
    const trim = new Graphics();
    trim.moveTo(top, 0).lineTo(bottom, arena.height).stroke({ color: 0x08070c, width: 6 })
      .moveTo(top - 2, 0).lineTo(bottom - 2, arena.height).stroke({ color: 0xecba83, width: 1.2 });
    edge.addChild(trim);
    walls.addChild(edge);
  }
  return walls;
}

export function arenaEnvironment(layout: MatchLayout, venue: Venue, height: number) {
  const { dockRail, opponentPlate } = layout;
  const splitY = dockRail.y + dockRail.height;
  const bottom = (height - layout.y) / layout.scale;
  const layer = new Container({ eventMode: "none" });
  const deck = new Sprite({ texture: venue.floor, tint: 0x827797 });
  deck.setSize(sceneWidth, bottom);
  layer.addChild(deck, grandstand(venue, opponentPlate.y + 4), sideWalls(layout, venue.barrier));
  const recess = new Graphics();
  for (const side of [0, 1]) {
    const panel = new Sprite(venue.barrier);
    panel.setSize(bottom - splitY, 30);
    panel.rotation = Math.PI / 2;
    panel.position.set(side ? sceneWidth + 10 : 20, splitY);
    layer.addChild(panel);
  }
  recess.poly([15, splitY, sceneWidth - 15, splitY, sceneWidth, bottom, 0, bottom])
    .fill({ color: 0x090710, alpha: .48 }).stroke({ color: 0x877c8b, width: 1.5 });
  const atmosphere = arenaAtmosphere(layout);
  layer.addChild(recess, atmosphere.layer);
  atmosphere.resize(height, layout);
  return { layer, atmosphere };
}
