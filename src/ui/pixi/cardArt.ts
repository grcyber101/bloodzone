import { preparePrint } from "./cardPrint";
import { printedPlayer } from "./pitArt";
import { AssetPool, prepareFonts } from "../assetPool";
import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from "pixi.js";
import type { CardDefinitionId, CardInstance, Player, PrototypeUnitKind, Unit } from "../../engine/types";
import { color, insignia, label, plate, teamColor } from "./art";
import { cardSize, cardTreatment, handPresentation, portraitBounds, type CardPresentation } from "./cardPresentation";
import type { FighterReadout } from "./fighterReadout";
import { cardFace, cardHandScale } from "./layout";
import { mechanicIcons, traceMechanic } from "./mechanicIcons";
import { playerStudyEnabled, playerStudyFor, playerStudyUrl, type PlayerStudy } from "./playerStudies";

const assetUrl = (name: string) => `${import.meta.env.BASE_URL}assets/cards/${name}`;

interface CardTextures {
  back: Texture;
  portraits: Partial<Record<CardDefinitionId, { full: Texture; compact: Texture }>>;
  print: Awaited<ReturnType<typeof preparePrint>>;
}

const corePaintings = ["core-002", "core-005", "core-006", "core-007", "core-008", "core-009", "core-026", "core-027", "core-016", "core-017", "core-028", "core-021", "core-022", "core-023", "core-024", "core-025"] as const;
const broadcastPlayers = ["core-011", "core-012", "core-013", "core-014", "core-015"] as const;

// Approved 13:10 paintings. Reuse the full texture for each top-aligned pit crop.
const leagueCrops = {
  runner: { centre: .55, size: .79 },
  brawler: { centre: .65, size: .82 },
  enforcer: { centre: .39, size: .81 },
} as const;

async function loadPortrait(kind: PrototypeUnitKind | typeof broadcastPlayers[number] | typeof corePaintings[number], study?: PlayerStudy) {
  if (study) {
    const full = await Assets.load<Texture>(playerStudyUrl(study.id));
    const frame = new Rectangle(study.x, study.y, study.size, study.size);
    return [kind, { full, compact: new Texture({ source: full.source, frame }) }] as const;
  }
  if (corePaintings.some(id=>id===kind)) {
    const full=await Assets.load<Texture>(assetUrl(kind+".webp"));
    const side=full.height;
    const compact=new Texture({source:full.source,frame:new Rectangle((full.width-side)/2,0,side,side)});
    return [kind,{full,compact}] as const;
  }
  if (kind.startsWith("core-")) {
    const full = await Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/branding/${kind}.webp`);
    // The approved 13:10 painting already fits the full window. Keep her grin,
    // streaks and the arc of Shield together above the two battlefield crests.
    const side = Math.min(full.width, full.height) * (kind === "core-011" ? .72 : 1);
    const x = kind === "core-011" ? 0 : (full.width - side) / 2;
    const y = kind === "core-011" ? 0 : (full.height - side) * .35;
    const compact = new Texture({ source: full.source, frame: new Rectangle(x, y, side, side) });
    return [kind, { full, compact }] as const;
  }
  if (kind === "runner" || kind === "brawler" || kind === "enforcer") {
    const full = await Assets.load<Texture>(assetUrl(kind + "-league.webp"));
    const crop = leagueCrops[kind];
    const side = Math.round(full.height * crop.size);
    const frame = new Rectangle(Math.round(full.width * crop.centre - side / 2), 0, side, side);
    return [kind, { full, compact: new Texture({ source: full.source, frame }) }] as const;
  }
  const compact = await Assets.load<Texture>(assetUrl(kind + ".webp"));
  const height = compact.width * portraitBounds.height / portraitBounds.width;
  const frame = new Rectangle(0, (compact.height - height) * 0.28, compact.width, height);
  return [kind, { compact, full: new Texture({ source: compact.source, frame }) }] as const;
}

// Pixi owns the source textures. Share the cropped views too, across every renderer.
const kinds = ["runner", "brawler", "gunner", "enforcer", ...broadcastPlayers,...corePaintings] as const;
const crops = new AssetPool<Awaited<ReturnType<typeof loadPortrait>>>(kinds.length);

export async function loadCardTextures(ids?: readonly CardDefinitionId[], prepare = preparePrint): Promise<CardTextures> {
  const required = ids && new Set(ids.map(id => corePortraits[id] ?? id));
  const preview = typeof location !== "undefined" && playerStudyEnabled(location.search);
  const [back, portraits, print] = await Promise.all([
    ids ? Texture.EMPTY : Assets.load<Texture>(import.meta.env.BASE_URL + "assets/ca7/card-back.webp"),
    Promise.all(kinds.filter(id => !required || required.has(id)).map(id => {
      const study = preview ? playerStudyFor(id) : undefined;
      return crops.load(study ? playerStudyUrl(study.id) : id, () => loadPortrait(id, study));
    })),
    prepare(),
    prepareFonts(),
  ]);
  return { back, portraits: Object.fromEntries(portraits), print };
}

function sprite(texture: Texture, x: number, y: number, width: number, height: number) {
  const node = new Sprite({ texture, x, y });
  node.setSize(width, height);
  return node;
}

const shortNames: Partial<Record<CardDefinitionId, string>> = {
  runner: "RUN", brawler: "BRW", gunner: "GUN", enforcer: "ENF",
  barricade: "WALL", armour: "ARM", firepower: "FIRE", "cryo-blast": "CRYO",
};

const corePortraits: Partial<Record<CardDefinitionId, PrototypeUnitKind>> = {
  "core-001": "runner", "core-003": "gunner", "core-004": "brawler", "core-010": "enforcer",
};

const draftInsignia: Partial<Record<CardDefinitionId, CardDefinitionId>> = {
  "core-005": "firepower", "core-006": "enforcer", "core-007": "enforcer",
  "core-013": "firepower", "core-014": "enforcer", "core-015": "gunner",
  "core-026": "runner", "core-027": "core-024",
};

export function fighterArtwork(textures: CardTextures, id: CardDefinitionId) {
  const artwork = corePortraits[id] ?? id;
  return textures.portraits[artwork];
}

export function fullCard(textures: CardTextures, card: CardPresentation, hint?: string) {
  const { width, height } = cardSize;
  const node = new Container();
  const treatment = cardTreatment(card);
  const categoryTint = { standard: 0xff6157, elite: 0xffd459, arena: 0x42e5e8, special: 0xff79c4 }[treatment];
  const shadow = plate(new Graphics(), 3, 5, width - 2, height - 1, 17).fill({ color: 0, alpha: 0.8 });
  node.addChild(shadow);
  const art = fighterArtwork(textures, card.id);
  const { x, y, width: artWidth, height: artHeight } = portraitBounds;
  if (art) {
    node.addChild(sprite(art.full, x, y, artWidth, artHeight));
  } else {
    const metal = new Graphics().rect(x, y, artWidth, artHeight).fill(0x232022);
    for (let i = -120; i < artWidth; i += 12) metal.moveTo(x + i, y + artHeight).lineTo(x + i + 120, y)
      .stroke({ color: categoryTint, width: 2, alpha: 0.22 });
    metal.star(120, 109, 13, 77, 47, .2).fill({ color: categoryTint, alpha: .2 }).stroke({ color: categoryTint, width: 1.4, alpha: .62 });
    metal.circle(120, 109, 45).fill(0x141210).stroke({ color: 0xf2e7ce, width: 2 });
    metal.circle(120, 109, 50).stroke({ color: categoryTint, width: 1.4, alpha: 0.75 });
    const mark = insignia(new Graphics(), (card.playerClass && draftInsignia[card.id]) || card.id, categoryTint);
    mark.position.set(120, 109);
    mark.scale.set(2.6);
    const picture = new Container();
    picture.addChild(metal, mark);
    const mask = new Graphics().rect(x, y, artWidth, artHeight).fill(0xffffff);
    node.addChild(picture, mask);
    picture.mask = mask;
  }
  const shorthand = shortNames[card.id] ?? card.name.slice(0, 4).toUpperCase();
  const { name, code } = textures.print(node, card, shorthand);
  if (hint) {
    const note = label(hint, 11, color.ready, "900");
    note.anchor.set(0.5);
    note.position.set(width / 2, 154);
    node.addChild(plate(new Graphics(), width / 2 - note.width / 2 - 7, 145, note.width + 14, 18, 4)
      .fill(0x21131b).stroke({ color: 0xa86a53, width: 1 }), note);
  }
  return { node, name, code };
}

export function handCard(textures: CardTextures, instance: CardInstance, team: Player) {
  const art = fullCard(textures, handPresentation(instance, team));
  const node = new Container();
  art.node.position.set(cardFace.x, cardFace.y);
  art.node.scale.set(cardHandScale);
  node.addChild(art.node);
  return { ...art, node };
}

export function opponentBack(textures: CardTextures, tint: number) {
  const node = new Container();
  const back = sprite(textures.back, -25, -35.625, 50, 71.25);
  const trim = plate(new Graphics(), -24, -33, 48, 67, 7).stroke({ color: tint, alpha: 0.7, width: 1.2 });
  node.addChild(back, trim);
  return node;
}

export function compactCard(textures: CardTextures, unit: Unit, readout?: FighterReadout, printed=false) {
  const node = new Container();
  const ring = new Graphics();
  const trim = new Graphics();
  const status = new Graphics();
  const art = fighterArtwork(textures, unit.kind);
  const portrait = art ? sprite(art.compact, -21, -21, 42, 42) : insignia(new Graphics(), unit.kind, teamColor[unit.player]);
  if (printed) return printedPlayer(portrait,unit.player==="blue",readout?.attack ?? unit.attack,unit.defence);
  const ink = new Graphics().rect(-22, -22, 44, 44).fill(0x141210);
  const team = teamColor[unit.player];
  const edge = new Graphics().rect(-21, -21, 42, 42).stroke({ color: team, width: 1.5 })
    .rect(-21, -21, 42, 3).fill(team);
  // Single cyan bar and split magenta bar retain a positional distinction at thumbnail scale.
  if (unit.player === "red") edge.rect(-2, -21, 4, 3).fill(0x141210);
  const defence = compactCrest(11, unit.defence, 0x93caff, 0x111a26);
  const attack = compactCrest(-11, readout?.attack ?? unit.attack, 0xff6559, 0x261413);
  const base = new Graphics()
    .poly([-22,15, 20,12, 26,26, 22,29, -17,29]).fill({color: 0x03030a, alpha: .54})
    .roundRect(-22, -14, 44, 40, 3).fill(0x07070a)
    .rect(-20, 21, 40, 3).fill({ color: team, alpha: .31 })
    .rect(-15, 22, 30, 1).fill(0x100d16);
  node.addChild(base, ring, ink, portrait, edge, status, attack.node, defence.node, trim, attack.number, defence.number);
  attack.number.position.set(-11,12);
  defence.number.position.set(11,12);
  return { node, contact:undefined, portrait, ring, status, trim, attack: attack.number, defence: defence.number };
}

function compactCrest(x: number, value: number, edge: number, well: number) {
  const node = new Container({ x, y: 13 });
  const ink = new Graphics().poly([-10, -9, 8, -9, 10, -6, 10, 6, 7, 9, -10, 9])
    .fill(well).stroke({ color: edge, width: 1.35 });
  const number = label("", 20, 0xfff6e9, "900");
  number.anchor.set(0.5);
  number.y = -0.8;
  number.style.fontFamily = "BloodzoneDisplay, Impact, Arial Narrow, sans-serif";
  updateCompactNumber(number, value);
  node.addChild(ink, number);
  return { node, number };
}

export function updateCompactNumber(text: ReturnType<typeof label>, value: number | string) {
  const digits = String(value);
  if (text.text === digits) return;
  text.text = digits;
  text.scale.x = 1;
  text.scale.x = Math.min(1, 18 / text.width);
}

export function drawStatusSymbol(g: Graphics, mechanic: keyof typeof mechanicIcons, x: number, y: number, tint: number) {
  g.circle(x, y, 4.8).fill(0x18141e).stroke({ color: tint, width: 0.85 });
  traceMechanic(g, mechanic, x - 3.5, y - 3.5, 7, tint, 1);
}
