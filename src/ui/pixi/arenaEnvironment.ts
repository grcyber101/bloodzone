import { Assets, Container, Graphics, Sprite, Texture } from "pixi.js";
import { arenaAtmosphere } from "./arenaAtmosphere";
import { boardPoint, sceneWidth, type MatchLayout } from "./layout";

export async function loadVenue() {
  const url = (name: string) => `${import.meta.env.BASE_URL}assets/ca7/arena/${name}.webp`;
  const paint = (name: string) => Assets.load<Texture>(url(name));
  const [floor, gallery, block, wall] = await Promise.all([paint("court"), paint("eclipse"), paint("block"), paint("parapet")]);
  return { floor, gallery, block, wall };
}

type Venue = Awaited<ReturnType<typeof loadVenue>>;

function grandstand(venue: Venue, height: number) {
  const tier = new Container();
  const crowd = new Sprite(venue.gallery);
  // Protect the shape of the eclipse. Crop excess sky and the tunnel bases first.
  const span = Math.max(124, height);
  const width = Math.max(sceneWidth, span * 2.32);
  crowd.setSize(width, span);
  crowd.position.set((sceneWidth - width) / 2, (height - span) * .42);
  const crop = new Graphics().rect(0, 0, sceneWidth, height).fill(0xffffff);
  crowd.mask = crop;
  tier.addChild(crowd, crop);
  return { tier, crowd };
}

function sideWalls(layout: MatchLayout, venue: Venue) {
  const walls = new Container();
  const { arena } = layout;
  const top = boardPoint(arena, 0, 0).x;
  const bottom = boardPoint(arena, 0, arena.height / arena.tile).x;
  // Anchor the sunlit edge to the same vanishing lines as the court.
  const lean = Math.atan((top - bottom) / arena.height);
  for (const sign of [1, -1]) {
    const edge = new Container();
    edge.position.set(sign === 1 ? 0 : sceneWidth, arena.y);
    edge.scale.x = sign;
    const wall = new Sprite({ texture: venue.wall, tint: 0x937f97 });
    wall.position.set(top - 2, 0);
    wall.rotation = Math.PI / 2 + lean;
    wall.skew.x = lean;
    wall.setSize(arena.height / Math.cos(lean), Math.max(38, top));
    edge.addChild(wall);
    walls.addChild(edge);
  }
  return walls;
}

export function arenaEnvironment(layout: MatchLayout, venue: Venue, height: number, glow: Texture | undefined) {
  const { dockRail, opponentPlate } = layout;
  const splitY = dockRail.y + dockRail.height;
  const bottom = (height - layout.y) / layout.scale;
  const layer = new Container({ eventMode: "none" });
  const foundation = new Sprite({ texture: venue.floor, tint: 0x84615a });
  foundation.setSize(sceneWidth, bottom);
  const pit = new Sprite({ texture: venue.floor, tint: 0x61546a });
  pit.setSize(sceneWidth, Math.max(sceneWidth, bottom - splitY));
  pit.y = splitY;
  const atmosphere = arenaAtmosphere(layout, glow);
  const { tier, crowd } = grandstand(venue, opponentPlate.y + 10);
  layer.addChild(foundation, tier, sideWalls(layout, venue), pit, atmosphere.layer);
  atmosphere.resize(layout, crowd);

  return { layer, atmosphere };
}
