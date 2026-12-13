import { brandLogo } from "../brand";
import { Assets, Container, FillGradient, Graphics, Sprite, Texture } from "pixi.js";
import { arenaAtmosphere } from "./arenaAtmosphere";
import { sceneWidth, type MatchLayout } from "./layout";



export function loadLiveStands() {
  return Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/branding/live-grandstand.webp`).catch(() => undefined);
}

export function loadFloorMark() {
  return Assets.load<Texture>(brandLogo).catch(() => undefined);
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

export function arenaEnvironment(layout: MatchLayout, crowd?: Texture) {
  const { arena, dockRail } = layout;
  const splitY = dockRail.y + dockRail.height;
  const layer = new Container({ eventMode: "none" });
  const grade = new FillGradient({
    type: "linear", textureSpace: "local", start: { x: 0, y: 0 }, end: { x: 0, y: 1 },
    colorStops: [{ offset: 0, color: 0x342065 }, { offset: .19, color: 0x150d36 },
      { offset: .72, color: 0x100b2e }, { offset: 1, color: 0x211349 }],
  });
  const bay = new Graphics();
  bay.once("destroyed", () => grade.destroy());
  const stands = crowd ? new Sprite({ texture: crowd }) : undefined;
  const lowerStands = crowd ? new Sprite({ texture: crowd, alpha: .63, anchor: { x: 1, y: 0 } }) : undefined;
  const visitor = drawCardBay(new Graphics(), 226, 72, 0xa33de2);
  visitor.position.set((sceneWidth - 226) / 2, layout.opponentPlate.y - 47 * layout.opponentScale);
  visitor.scale.set(layout.opponentScale);
  visitor.alpha = .8;
  const home = drawCardBay(new Graphics(), 404, 148, 0x876cf0);
  const atmosphere = arenaAtmosphere(!!crowd, layout);
  layer.addChild(bay);
  if (stands && lowerStands) layer.addChild(stands, lowerStands);
  layer.addChild(visitor, home, atmosphere.layer);

  function resize(height: number, fit: MatchLayout) {
    const overhang = Math.min(fit.x / fit.scale, 26);
    const top = -fit.y / fit.scale;
    const bottom = (height - fit.y) / fit.scale;
    bay.clear().rect(-overhang, top, sceneWidth + overhang * 2, bottom - top).fill(grade);
    if (stands && lowerStands) {
      const width = sceneWidth + overhang * 2;
      const depth = width / stands.texture.width * stands.texture.height;
      stands.position.set(-overhang, arena.y - depth + 10);
      stands.setSize(width, depth);
      lowerStands.position.set(-overhang, bottom - depth + 4);
      lowerStands.setSize(width, depth);
      lowerStands.scale.x = -Math.abs(lowerStands.scale.x);
    }
    home.position.set((sceneWidth - 404) / 2, splitY + 4);
    home.scale.y = layout.handScale;
    atmosphere.resize(height, fit);
  }

  return { layer, resize, atmosphere };
}
