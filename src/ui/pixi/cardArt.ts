import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from "pixi.js";
import type { CardDefinitionId, CardInstance, Player, PrototypeUnitKind, Unit } from "../../engine/types";
import { color, insignia, label, plate, teamColor } from "./art";
import { cardSize, handPresentation, portraitBounds, statOrder, type CardPresentation, type Crest } from "./cardPresentation";
import type { FighterReadout } from "./fighterReadout";
import { cardFace, cardHandScale } from "./layout";
import { mechanicIcons } from "./mechanicIcons";

const panels = ["fighter-frame", "nameplate", "ability-panel", "compact-frame", "card-back",
  "crest-cost", "crest-attack", "crest-movement", "crest-range", "crest-defence"] as const;
type Panel = typeof panels[number];
const assetUrl = (name: string) => `${import.meta.env.BASE_URL}assets/cards/${name}`;
let assetCache: Promise<CardTextures> | undefined;

interface CardTextures {
  panels: Record<Panel, Texture>;
  portraits: Partial<Record<CardDefinitionId, { full: Texture; compact: Texture }>>;
}

const broadcastPlayers = ["core-011", "core-012", "core-013", "core-014", "core-015"] as const;

async function loadPortrait(kind: PrototypeUnitKind | typeof broadcastPlayers[number]) {
  if (kind.startsWith("core-")) {
    const full = await Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/branding/core-011.webp`);
    // The approved 13:10 painting already fits the full window. Keep her grin,
    // streaks and the arc of Shield together above the two battlefield crests.
    const side = Math.min(full.width, full.height) * (kind === "core-011" ? .72 : 1);
    const x = kind === "core-011" ? 0 : (full.width - side) / 2;
    const y = kind === "core-011" ? 0 : (full.height - side) * .35;
    const compact = new Texture({ source: full.source, frame: new Rectangle(x, y, side, side) });
    return [kind, { full, compact }] as const;
  }
  const compact = await Assets.load<Texture>(assetUrl(kind + ".webp"));
  const height = compact.width * portraitBounds.height / portraitBounds.width;
  const frame = new Rectangle(0, (compact.height - height) * 0.28, compact.width, height);
  return [kind, { compact, full: new Texture({ source: compact.source, frame }) }] as const;
}

export function loadCardTextures() {
  return assetCache ??= (async () => {
    const kinds = ["runner", "brawler", "gunner", "enforcer", ...broadcastPlayers] as const;
    const [chrome, portraits] = await Promise.all([
      Promise.all(panels.map(async (name) => [name, await Assets.load<Texture>(assetUrl(name + ".svg"))] as const)),
      Promise.all(kinds.map(loadPortrait)),
    ]);
    return { panels: Object.fromEntries(chrome) as CardTextures["panels"],
      portraits: Object.fromEntries(portraits) };
  })().catch((error: unknown) => {
    assetCache = undefined;
    throw error;
  });
}

function sprite(texture: Texture, x: number, y: number, width: number, height: number) {
  const node = new Sprite({ texture, x, y });
  node.setSize(width, height);
  return node;
}

const fighterRulesTop = 195;
const fighterCrestTop = 266;
const fighterCrestHeight = 68;

function crest(textures: CardTextures, kind: Crest, value: number, x: number, y: number, width: number, height: number) {
  const node = new Container({ x, y });
  const backing = sprite(textures.panels[`crest-${kind}`], 0, 0, width, height);
  const cost = kind === "cost";
  const numeralColor = cost ? 0xb7faff : 0xfff5e9;
  const number = label(String(value), 33, numeralColor, "900");
  number.style.fontFamily = !cost ? "Arial Black, Impact, system-ui, sans-serif" : "Impact, Arial Narrow, system-ui, sans-serif";
  if (!cost) number.style.fontStyle = "italic";
  number.style.stroke = { color: 0x0a0710, width: 1.5 };
  number.anchor.set(0.5);
  number.position.set(width * 0.5, height * (cost ? 0.44 : 0.58));
  if (!cost) number.scale.x = Math.min(1, width * 0.69 / number.width);
  node.addChild(backing, number);
  if (cost) {
    const tag = label("ACT", 8.6, numeralColor, "900");
    tag.anchor.set(0.5);
    tag.position.set(width / 2, height * 0.76);
    node.addChild(tag);
  }
  return { node, number };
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

function fighterArtwork(textures: CardTextures, id: CardDefinitionId) {
  const artwork = corePortraits[id] ?? id;
  return textures.portraits[artwork];
}

const escapeTags = (text: string) => text.replaceAll("<", "‹").replaceAll(">", "›");

function abilityArtwork(card: CardPresentation) {
  const { abilities } = card;
  const top = card.attributes ? fighterRulesTop : 203;
  const body = new Container();
  if (!abilities.length) {
    const rules = label(card.description, card.attributes ? 14 : 17, 0xece0e9, "600");
    rules.style.wordWrap = true;
    rules.style.wordWrapWidth = 194;
    rules.style.lineHeight = card.attributes ? 17 : 21;
    rules.position.set(23, top + 9);
    body.addChild(rules);
    return body;
  }
  const roomy = abilities.length <= 2;
  const iconSize = roomy ? 25 : 12;
  const x = roomy ? 59 : 40;
  const graphics = new Graphics();
  body.addChild(graphics);
  const rows = abilities.map(({ kind, name, detail, suppressed }) => {
    const tint = suppressed ? 0xa992ae : kind === "inspire" ? 0x9cff95 : kind === "aftershock" ? 0xffab68 : 0xff8eb4;
    const text = roomy
      ? `<ability>${escapeTags(name.toUpperCase())}</ability>${detail ? "\n" + escapeTags(detail) : ""}`
      : `<ability>${escapeTags(name)}</ability>${detail ? "  " + escapeTags(detail) : ""}`;
    const row = label(text, roomy ? 12.5 : 11.8, 0xeee1eb, "600");
    row.style.tagStyles = { ability: { fontWeight: "900", fontStyle: roomy ? "italic" : "normal", fill: tint,
      ...(roomy && { fontSize: 16 }) } };
    row.style.wordWrap = true;
    row.style.wordWrapWidth = 215 - x;
    row.style.lineHeight = roomy ? 13 : 12;
    return { kind, tint, row, height: roomy ? 34 : Math.max(14, row.height + 2) };
  });
  const scale = Math.min(1, (fighterCrestTop - top - 7) / rows.reduce((sum, entry) => sum + entry.height, 0));
  let y = top + 5;
  rows.forEach(({ kind, tint, row, height }, i) => {
    traceMechanic(graphics, kind, 23, y + (roomy ? 3 : 1), iconSize * scale, tint, roomy ? 2.5 : 1.45);
    row.position.set(x, y);
    row.scale.set(Math.min(scale, (height * scale - 1) / row.height));
    body.addChild(row);
    y += height * scale;
    if (i < rows.length - 1) graphics.moveTo(22, y - 1).lineTo(218, y - 1)
      .stroke({ color: roomy ? 0x6f9ea7 : 0x6c4b60, width: 0.8, alpha: 0.55 });
  });
  return body;
}

export function fullCard(textures: CardTextures, card: CardPresentation, hint?: string, channel = false) {
  const { width, height } = cardSize;
  const node = new Container();
  const rulesTop = card.attributes ? fighterRulesTop : 203;
  const categoryTint = card.playerClass === "Elite" ? 0xffd78b
    : card.category === "Arena" ? 0xffcb87 : card.category === "Special" ? 0xe3a8fc : teamColor[card.team];
  const shadow = plate(new Graphics(), 3, 5, width - 2, height - 1, 17).fill({ color: 0, alpha: 0.8 });
  node.addChild(shadow);
  const art = fighterArtwork(textures, card.id);
  const { x, y, width: artWidth, height: artHeight } = portraitBounds;
  if (art) {
    node.addChild(sprite(art.full, x, y, artWidth, artHeight));
  } else {
    const metal = new Graphics().rect(x, y, artWidth, artHeight).fill(0x211b27);
    for (let i = -120; i < artWidth; i += 12) metal.moveTo(x + i, y + artHeight).lineTo(x + i + 120, y)
      .stroke({ color: categoryTint, width: 2, alpha: 0.12 });
    metal.circle(120, 98, 49).fill(0x130d19).stroke({ color: categoryTint, width: 3 });
    metal.circle(120, 98, 56).stroke({ color: categoryTint, width: 1, alpha: 0.52 });
    const mark = insignia(new Graphics(), (card.playerClass && draftInsignia[card.id]) || card.id, categoryTint);
    mark.position.set(120, 98);
    mark.scale.set(2.6);
    const picture = new Container();
    picture.addChild(metal, mark);
    const mask = new Graphics().rect(x, y, artWidth, artHeight).fill(0xffffff);
    node.addChild(picture, mask);
    picture.mask = mask;
  }
  node.addChild(sprite(textures.panels["fighter-frame"], 0, 0, width, height),
    sprite(textures.panels.nameplate, 8, rulesTop - 34, 224, 34),
    sprite(textures.panels["ability-panel"], 15, rulesTop, 210, card.attributes ? fighterCrestTop - rulesTop + 3 : 111));
  const rails = new Graphics().moveTo(18, 5).lineTo(222, 5).lineTo(233, 16)
    .moveTo(7, 74).lineTo(7, 159).moveTo(233, 156).lineTo(233, 106)
    .moveTo(22, 337).lineTo(218, 337).stroke({ color: categoryTint, width: 1.8, alpha: 0.86 });
  node.addChild(rails);
  if (channel) {
    node.addChild(plate(new Graphics(), 4, 4, 232, 334, 16).stroke({ color: 0xff0baf, width: 5 })
      .stroke({ color: 0xffd9fb, width: 1.5 }));
    const ribbon = new Graphics().poly([9,192,26,161,231,159,215,190]).fill(0xff1298)
      .stroke({ color: 0xffc9fc, width: 2 });
    ribbon.y = rulesTop - fighterRulesTop;
    ribbon.moveTo(21,187).lineTo(215,185).stroke({ color: 0xb4006c, width: 3 });
    node.addChild(ribbon);
  }
  const title = label(card.name.toUpperCase(), 26, channel ? 0x110522 : 0xf0e7ee, "900");
  title.style.fontFamily = "Impact, Arial Narrow, system-ui, sans-serif";
  title.style.fontStyle = "italic";
  title.style.letterSpacing = 1.4;
  if (channel) {
    title.style.fontFamily = "BloodzoneDisplay, Impact, sans-serif";
    title.style.stroke = { color: 0xffa1e9, width: 1.2 };
    title.scale.x = Math.min(1, 178 / title.width);
  }
  title.anchor.set(0.5);
  title.position.set(width / 2, rulesTop - 18);
  const code = label(shortNames[card.id] ?? card.name.slice(0, 4).toUpperCase(), 22, channel ? 0x110522 : 0xf0e7ee, "900");
  code.anchor.set(0, 0.5);
  code.position.set(17, rulesTop - 18);
  code.visible = false;
  node.addChild(title, code, crest(textures, "cost", card.cost, 1, 1, 62, 62).node);
  if (channel && card.playerClass === "Elite") {
    const star = new Graphics().star(210, 28, 5, 19, 9).fill(0xffe600).stroke({ color: 0x240025, width: 2 });
    node.addChild(star);
  } else {
    const type = label((card.playerClass ? `${card.playerClass} Player` : card.category).toUpperCase(), 10, categoryTint, "900");
    type.style.letterSpacing = 1.9;
    type.anchor.set(1, 0);
    type.position.set(216, 24);
    const typeBacking = plate(new Graphics(), 216 - type.width - 7, 21, type.width + 13, 17, 4)
      .fill({ color: 0x100b16, alpha: 0.9 }).stroke({ color: categoryTint, width: 0.9, alpha: 0.72 });
    node.addChild(typeBacking, type);
  }
  node.addChild(abilityArtwork(card));
  if (card.attributes) statOrder.forEach((stat, i) => {
    const badge = crest(textures, stat, card.attributes![stat], 7 + i * 57, fighterCrestTop, 55, fighterCrestHeight);
    const change = card.adjustments?.[stat];
    if (change) {
      badge.number.style.fill = change > 0 ? 0xc7ff95 : 0xecb5ff;
      const marker = label(change > 0 ? "▲" : "▼", 9, badge.number.style.fill as number, "900");
      marker.position.set(38, 26);
      badge.node.addChild(marker);
    }
    node.addChild(badge.node);
  });
  if (hint) {
    const note = label(hint, 11, color.ready, "900");
    note.anchor.set(0.5);
    note.position.set(width / 2, 154);
    node.addChild(plate(new Graphics(), width / 2 - note.width / 2 - 7, 145, note.width + 14, 18, 4)
      .fill(0x21131b).stroke({ color: 0xa86a53, width: 1 }), note);
  }
  return { node, name: title, code };
}

export function handCard(textures: CardTextures, instance: CardInstance, team: Player) {
  const art = fullCard(textures, handPresentation(instance, team), undefined, true);
  const node = new Container();
  art.node.position.set(cardFace.x, cardFace.y);
  art.node.scale.set(cardHandScale);
  node.addChild(art.node);
  return { ...art, node };
}

export function opponentBack(textures: CardTextures, tint: number) {
  const node = new Container();
  const back = sprite(textures.panels["card-back"], -25, -34, 50, 69);
  const trim = plate(new Graphics(), -24, -33, 48, 67, 7).stroke({ color: tint, alpha: 0.7, width: 1.2 });
  node.addChild(back, trim);
  return node;
}

export function compactCard(textures: CardTextures, unit: Unit, readout?: FighterReadout) {
  const node = new Container();
  const ring = new Graphics();
  const trim = new Graphics();
  const status = new Graphics();
  const art = fighterArtwork(textures, unit.kind);
  const portrait = art ? sprite(art.compact, -19, -19, 38, 38) : insignia(new Graphics(), unit.kind, teamColor[unit.player]);
  const frame = sprite(textures.panels["compact-frame"], -22, -22, 44, 44);
  const outline = plate(new Graphics(), -20.5, -21, 41, 42, 5)
    .stroke({ color: teamColor[unit.player], width: 1.7 });
  const defence = compactCrest(12, unit.defence, 0x9ccdfa, 0x385f8a, 0x101d30);
  const attack = compactCrest(-12, readout?.attack ?? unit.attack, 0xff9398, 0x9a3947, 0x2a101b);
  node.addChild(ring, portrait, frame, outline, status, attack.node, defence.node, trim);
  return { node, ring, status, trim, attack: attack.number, defence: defence.number };
}

function compactCrest(x: number, value: number, edge: number, rim: number, well: number) {
  const node = new Container({ x, y: 12 });
  const chrome = new Graphics().poly([0, -10.5, 10, -6.6, 8.2, 5, 0, 11, -8.2, 5, -10, -6.6])
    .fill(rim).stroke({ color: 0x0a0810, width: 1.3 });
  chrome.poly([0, -9.3, 8.7, -5.9, 7, 4.6, 0, 9.7, -7, 4.6, -8.7, -5.9])
    .fill(well).stroke({ color: edge, width: 1.1 });
  const number = label("", 18, 0xfff6e9, "900");
  number.anchor.set(0.5);
  number.y = -0.8;
  number.style.fontFamily = "Impact, Arial Narrow, sans-serif";
  updateCompactNumber(number, value);
  node.addChild(chrome, number);
  return { node, number };
}

export function updateCompactNumber(text: ReturnType<typeof label>, value: number) {
  const digits = String(value);
  if (text.text === digits) return;
  text.text = digits;
  text.scale.x = 1;
  text.scale.x = Math.min(1, 15.5 / text.width);
}

export function drawStatusSymbol(g: Graphics, mechanic: keyof typeof mechanicIcons, x: number, y: number, tint: number) {
  g.circle(x, y, 4.8).fill(0x18141e).stroke({ color: tint, width: 0.85 });
  traceMechanic(g, mechanic, x - 3.5, y - 3.5, 7, tint, 1);
}

function traceMechanic(g: Graphics, mechanic: keyof typeof mechanicIcons, x: number, y: number, size: number, tint: number, width: number) {
  const scale = size / 16;
  for (const path of mechanicIcons[mechanic].strokes) {
    g.moveTo(x + path[0] * scale, y + path[1] * scale);
    for (let i = 2; i < path.length; i += 2) g.lineTo(x + path[i] * scale, y + path[i + 1] * scale);
    g.stroke({ color: tint, width, cap: "round", join: "round" });
  }
}
