import { Assets, Container, Graphics, Sprite, Texture } from "pixi.js";
import { loadImage } from "../assetPool";
import { arenaAtmosphere } from "./arenaAtmosphere";
import { boardPoint, sceneWidth, type MatchLayout } from "./layout";

export async function loadVenue() {
  const url = (name: string) => `${import.meta.env.BASE_URL}assets/ca7/arena/${name}.webp`;
  const paint = (name: string) => Assets.load<Texture>(url(name));
  // These two paintings also frame the live DOM scoreboard. Reuse its decoded images.
  const shared = async (name: string) => Texture.from(await loadImage(url(name)));
  const [floor, gallery, block, strut, exhaust, pit, bezel, lever, meter] = await Promise.all([
    paint("scar"), paint("rings"), paint("block"), shared("strut"), paint("exhaust"),
    paint("pit"), paint("bezel"), paint("lever"), shared("meter"),
  ]);
  return { floor, gallery, block, strut, exhaust, pit, bezel, lever, meter };
}

type Venue = Awaited<ReturnType<typeof loadVenue>>;

function grandstand(venue: Venue, height: number) {
  const tier = new Container();
  const crowd = new Sprite(venue.gallery);
  // Short phones crop sky and parapet first, keeping the mid-tier crowd in view.
  const span = Math.max(147, height);
  crowd.setSize(sceneWidth, span);
  crowd.y = (height - span) * .46;
  const crop = new Graphics().rect(0, 0, sceneWidth, height).fill(0xffffff);
  crowd.mask = crop;
  tier.addChild(crowd, crop);
  return tier;
}

function sideWalls(layout: MatchLayout, venue: Venue) {
  const walls = new Container();
  const { arena } = layout;
  const top = boardPoint(arena, 0, 0).x;
  const bottom = boardPoint(arena, 0, arena.height / arena.tile).x;
  const lean = Math.atan((top - bottom) / arena.height);
  const length = arena.height / (2 * Math.cos(lean));
  for (const sign of [1, -1]) {
    const edge = new Container();
    edge.position.set(sign === 1 ? 0 : sceneWidth, arena.y);
    edge.scale.x = sign;

    // Pivot both lengths from the board edge. The lower wing meets the hand bay.
    const girder = new Sprite(venue.strut);
    girder.position.set(top, 0);
    girder.rotation = Math.PI / 2 + lean;
    girder.skew.x = lean;
    girder.setSize(length + 2, 32);
    const piston = new Sprite(venue.exhaust);
    piston.position.set(bottom, arena.height);
    piston.rotation = -Math.PI / 2 + lean;
    piston.skew.x = lean;
    piston.anchor.y = 1;
    piston.setSize(length + 1, 20);

    const trim = new Graphics();
    trim.moveTo(top, 0).lineTo(bottom, arena.height).stroke({ color: 0x07070a, width: 3 })
      .moveTo(top - 1.5, 0).lineTo(bottom - 1.5, arena.height).stroke({ color: 0xf3c18a, width: 1 });
    edge.addChild(girder, piston, trim);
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
  const pit = new Sprite(venue.pit);
  // Tuck the far lip behind the dock, leaving the wings and pipework exposed.
  pit.setSize(sceneWidth, (bottom - splitY) / .84);
  pit.y = bottom - pit.height;
  const atmosphere = arenaAtmosphere(layout, glow);
  layer.addChild(foundation, grandstand(venue, opponentPlate.y + 10), sideWalls(layout, venue), pit, atmosphere.layer);
  atmosphere.resize(layout);

  return { layer, atmosphere };
}
