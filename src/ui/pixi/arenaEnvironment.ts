import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from "pixi.js";
import { arenaAtmosphere } from "./arenaAtmosphere";
import { label, plate } from "./art";
import { arena, arenaFrame, dockRail, sceneWidth, type fitScene } from "./layout";

const splitY = dockRail.y + dockRail.height;
const sideWidth = arenaFrame.x;

export function loadArenaEnvironment() {
  return Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/arena-surround.webp`).catch(() => undefined);
}

export function loadLiveStands() {
  return Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/branding/live-stands.webp`).catch(() => undefined);
}

export function loadArenaFloor() {
  return Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/arena-floor.webp`).catch(() => undefined);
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
  profile(0).fill({ color: 0x211925, alpha: 0.82 }).stroke({ color: 0x9b7c88, alpha: 0.85, width: 1.1 });
  profile(4).fill({ color: 0x0a0710, alpha: 0.79 }).stroke({ color: trim, alpha: 0.54, width: 0.9 });
  g.moveTo(12, bevel * 1.65).lineTo(bevel + 7, bevel * 0.75)
    .quadraticCurveTo(width / 2, -bevel * 0.26, width - bevel - 7, bevel * 0.75)
    .lineTo(width - 12, bevel * 1.65).stroke({ color: 0xe3bec8, alpha: 0.48, width: 0.9 });
  for (const x of [8, width - 8]) {
    for (const y of [bevel * 2.2, depth - bevel * 0.72]) {
      g.circle(x, y, 1.65).fill(0x997b87).stroke({ color: 0x160d19, width: 0.85 });
    }
  }
  return g;
}

export function arenaEnvironment(texture?: Texture, crowd?: Texture) {
  const layer = new Container({ eventMode: "none" });
  const sprites: Sprite[] = [];
  if (texture) {
    // Stretch the exposed wings and service deck independently. Keep the arena cutout pinned.
    const left = Math.round(texture.width * 0.088);
    const right = texture.width - left;
    const end = Math.round(texture.height * 0.765);
    const regions = [
      new Rectangle(0, 0, left, end),
      new Rectangle(left, 0, right - left, end),
      new Rectangle(right, 0, left, end),
      new Rectangle(0, end, texture.width, texture.height - end),
    ];
    for (const frame of regions) {
      const section = new Texture({ source: texture.source, frame });
      const art = new Sprite({ texture: section });
      art.once("destroyed", () => section.destroy());
      layer.addChild(art);
      sprites.push(art);
    }
  }

  // Both stands and the commercial boards stay outside the tactical footprint.
  if (crowd) {
    for (const side of [0, 1]) {
      const stand = new Sprite({ texture: crowd, x: side ? sceneWidth : 1, y: arena.y + 6 });
      stand.setSize(sideWidth - 1, arena.tile * 12 - 9);
      if (side) stand.scale.x *= -1;
      layer.addChild(stand);
    }
  }
  for (const [side, brands] of [["OVERVOLT", "CHROME COLA"], ["K.O. CABLE", "NEON MOTOR"]].entries()) {
    const tint = side === 0 ? 0xff64ce : 0x64efff;
    for (const [index, name] of brands.entries()) {
      const sign = new Container({ x: side ? sceneWidth - 16 : 16, y: arena.y + (index === 0 ? 90 : 367) });
      sign.rotation = (side ? 1 : -1) * Math.PI / 2;
      const letters = label(name, 11, 0xfff4fb, "900");
      letters.style.fontFamily = "BloodzoneDisplay, Impact, sans-serif";
      letters.style.fontStyle = "italic";
      letters.anchor.set(.5);
      const screen = plate(new Graphics(), -46, -9, 92, 18, 5)
        .fill(0x210c43).stroke({ color: tint, width: 1.5 })
        .moveTo(-39, 6).lineTo(39, 6).stroke({ color: tint, width: 1, alpha: .6 });
      sign.addChild(screen, letters);
      layer.addChild(sign);
    }
  }

  const visitor = drawCardBay(new Graphics(), 218, 72, 0xff3ca6);
  visitor.position.set((sceneWidth - 218) / 2, 5);
  const home = drawCardBay(new Graphics(), 398, 148, 0x876cf0);
  const atmosphere = arenaAtmosphere(!!texture);
  layer.addChild(visitor, home, atmosphere.layer);

  function resize(height: number, fit: ReturnType<typeof fitScene>) {
    // A wide viewport gets dark outer margins instead of pulling spectators out of proportion.
    const overhang = Math.min(fit.x / fit.scale, 26);
    const top = -fit.y / fit.scale;
    const bottom = (height - fit.y) / fit.scale;
    if (sprites.length) {
      const [west, centre, east, deck] = sprites;
      west.position.set(-overhang, top);
      west.setSize(sideWidth + overhang, splitY - top);
      centre.position.set(sideWidth, top);
      centre.setSize(sceneWidth - 2 * sideWidth, splitY - top);
      east.position.set(sceneWidth - sideWidth, top);
      east.setSize(sideWidth + overhang, splitY - top);
      deck.position.set(-overhang, splitY);
      deck.setSize(sceneWidth + 2 * overhang, bottom - splitY);
    }
    home.position.set((sceneWidth - 398) / 2, splitY + fit.handGap + 4);
    atmosphere.resize(height, fit);
  }

  return { layer, resize, atmosphere };
}
