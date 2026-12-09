import { Assets, Container, FillGradient, Graphics, Sprite, Texture } from "pixi.js";
import { arenaAtmosphere } from "./arenaAtmosphere";
import { label, plate } from "./art";
import { arena, dockRail, sceneWidth, type fitScene } from "./layout";

const splitY = dockRail.y + dockRail.height;


export function loadLiveStands() {
  return Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/branding/live-grandstand.webp`).catch(() => undefined);
}

export function loadFloorMark() {
  return Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/branding/bloodzone-logo.png`).catch(() => undefined);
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

function sponsorBoard(name: string, x: number, tint: number) {
  const sign = new Container({ x });
  const letters = label(name, 12, 0xfff4fb, "900");
  letters.style.fontFamily = "BloodzoneDisplay, Impact, sans-serif";
  letters.style.fontStyle = "italic";
  letters.anchor.set(.5);
  const screen = plate(new Graphics(), -55, -9, 110, 18, 4)
    .fill(0x1b123a).stroke({ color: tint, width: 1.3 })
    .moveTo(-47, 5.5).lineTo(47, 5.5).stroke({ color: tint, width: 1, alpha: .55 });
  sign.addChild(screen, letters);
  return sign;
}

export function arenaEnvironment(crowd?: Texture) {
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
  const railMetal = new FillGradient({
    type: "linear", textureSpace: "local", start: { x: 0, y: 0 }, end: { x: 1, y: 0 },
    colorStops: [{ offset: 0, color: 0x625b84 }, { offset: .1, color: 0x211831 },
      { offset: .38, color: 0x30254b }, { offset: .7, color: 0x160f31 },
      { offset: .85, color: 0x47446a }, { offset: 1, color: 0x211233 }],
  });
  const structure = new Graphics();
  structure.once("destroyed", () => railMetal.destroy());
  for (const [x, tint] of [[4, 0xfa5cca], [sceneWidth - 30, 0x6fd7ff]]) {
    const depth = splitY - arena.y;
    plate(structure, x + 2, arena.y - 11, 24, depth + 14, 5)
      .fill(railMetal).stroke({ color: 0xa593cf, width: .8 });
    structure.rect(x + 3, arena.y - 3, 6, depth - 3).fill(0x261d3b);
    structure.rect(x + 19, arena.y - 3, 3, depth - 3).fill(0x4f4069);
    for (let y = arena.y + 14; y < splitY - 28; y += 63) {
      plate(structure, x + 4, y, 19, 9, 2).fill(0x302e4b).stroke({ color: 0x9b8ccd, width: .7 });
      structure.rect(x + 7, y + 2, 13, 2).fill({ color: tint, alpha: .84 });
      structure.circle(x + 13.5, y + 18, 2).fill(0x756d96);
      structure.moveTo(x + 6, y + 31).lineTo(x + 19, y + 44)
        .stroke({ color: 0x57476f, width: 1.5 });
    }
  }
  const sponsor = new Container();
  sponsor.addChild(sponsorBoard("OVERVOLT", sceneWidth * .23, 0xfa5cca),
    sponsorBoard("CHROME COLA", sceneWidth * .77, 0x6fd7ff));
  const visitor = drawCardBay(new Graphics(), 226, 72, 0xa33de2);
  visitor.position.set((sceneWidth - 226) / 2, 5);
  visitor.alpha = .8;
  const home = drawCardBay(new Graphics(), 404, 148, 0x876cf0);
  const atmosphere = arenaAtmosphere(!!crowd);
  layer.addChild(bay);
  if (stands && lowerStands) layer.addChild(stands, lowerStands);
  layer.addChild(structure, sponsor, visitor, home, atmosphere.layer);

  function resize(height: number, fit: ReturnType<typeof fitScene>) {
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
    home.position.set((sceneWidth - 404) / 2, splitY + fit.handGap + 4);
    sponsor.visible = fit.handGap >= 22;
    sponsor.y = splitY + Math.min(19, fit.handGap / 2);
    atmosphere.resize(height, fit);
  }

  return { layer, resize, atmosphere };
}
