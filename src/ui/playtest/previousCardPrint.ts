import { Assets, Container, Graphics, Sprite, Texture } from "pixi.js";
import { label } from "../pixi/art";
import { cardSize, cardTreatment, statOrder, type CardPresentation, type Crest } from "../pixi/cardPresentation";
import { traceMechanic } from "../pixi/mechanicIcons";

// Historical face and assets for the Card Lab comparison only.
const panels = ["frame-standard", "frame-elite", "frame-arena", "frame-special",
  "crest-cost", "crest-attack", "crest-movement", "crest-range", "crest-defence"] as const;
type Panel = typeof panels[number];
type Panels = Record<Panel, Texture>;

export async function preparePreviousPrint() {
  const entries = await Promise.all(panels.map(async key =>
    [key, await Assets.load<Texture>(import.meta.env.BASE_URL + "assets/ca7/" + key + ".svg")] as const));
  const frames = Object.fromEntries(entries) as Panels;
  return (node: Container, card: CardPresentation, shorthand: string) => originalPrint(node, frames, card, shorthand);
}

function sprite(texture: Texture, x: number, y: number, width: number, height: number) {
  const node = new Sprite({ texture, x, y });
  node.setSize(width, height);
  return node;
}

const rulesTop = 220;
const fighterCrestTop = 266;
const fighterCrestHeight = 68;

function crest(frames: Panels, kind: Crest, value: number, x: number, y: number, width: number, height: number) {
  const node = new Container({ x, y });
  const backing = sprite(frames[`crest-${kind}`], 0, 0, width, height);
  const cost = kind === "cost";
  const numeralColor = 0xf2e7ce;
  const number = label(String(value), 33, numeralColor, "900");
  number.style.fontFamily = "BloodzoneDisplay, Impact, Arial Narrow, sans-serif";
  if (!cost) number.style.fontStyle = "italic";
  number.style.stroke = { color: 0x0a0710, width: 1.5 };
  number.anchor.set(0.5);
  number.position.set(width * 0.5, height * (cost ? 0.43 : 0.62));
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

const escapeTags = (text: string) => text.replaceAll("<", "‹").replaceAll(">", "›");

function abilityArtwork(card: CardPresentation) {
  const { abilities } = card;
  const top = rulesTop;
  const body = new Container();
  if (!abilities.length) {
    const rules = label(card.description, card.attributes ? 13 : 16, 0xf2e7ce, "600");
    rules.style.wordWrap = true;
    rules.style.wordWrapWidth = 194;
    rules.style.lineHeight = card.attributes ? 17 : 21;
    rules.position.set(22, top + 5);
    if (card.attributes) rules.scale.set(Math.min(1, (fighterCrestTop - top - 7) / rules.height));
    body.addChild(rules);
    return body;
  }
  const roomy = abilities.length === 1;
  const iconSize = roomy ? 24 : 13;
  const x = roomy ? 59 : 40;
  const graphics = new Graphics();
  body.addChild(graphics);
  const rows = abilities.map(({ kind, name, detail, suppressed }) => {
    const tint = suppressed ? 0xa992ae : kind === "inspire" ? 0x9cff95 : kind === "aftershock" ? 0xffab68 : 0xffd766;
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

function originalPrint(node: Container, frames: Panels, card: CardPresentation, shorthand: string) {
  const treatment = cardTreatment(card);
  const categoryTint = { standard: 0xff6157, elite: 0xffd459, arena: 0x42e5e8, special: 0xff79c4 }[treatment];
  const { width, height } = cardSize;
  node.addChild(sprite(frames[`frame-${treatment}`], 0, 0, width, height));
  const title = label(card.name.toUpperCase(), 25, 0x141210, "900");
  title.style.fontFamily = "BloodzoneDisplay, Impact, sans-serif";
  title.style.fontStyle = "italic";
  title.style.letterSpacing = .65;
  title.scale.x = Math.min(1, 177 / title.width);
  title.anchor.set(.5);
  title.position.set(width / 2, 205);
  const code = label(shorthand, 21, 0x141210, "900");
  code.anchor.set(0, .5);
  code.position.set(25, 205);
  code.visible = false;
  node.addChild(title, code, crest(frames, "cost", card.cost, 4, 4, 48, 59).node);

  const type = label((card.playerClass ? `${card.playerClass} Player` : card.category).toUpperCase(), 12, 0xf2e7ce, "900");
  type.style.fontFamily = "BloodzoneDisplay, Impact, sans-serif";
  type.style.fontStyle = "italic";
  type.style.letterSpacing = 1.1;
  type.anchor.set(1, .5);
  type.position.set(215, 21);
  const typeBacking = new Graphics();
  const edge = 215 - type.width - (treatment === "elite" ? 25 : 11);
  typeBacking.poly([edge + 7, 11, 225, 11, 219, 30, edge, 30]).fill(0x141210)
    .stroke({ color: categoryTint, width: 1.5 });
  if (treatment === "elite") typeBacking.star(edge + 13, 21, 5, 6, 2.8).fill(categoryTint);
  node.addChild(typeBacking, type, abilityArtwork(card));
  if (card.attributes) statOrder.forEach((stat, i) => {
    const badge = crest(frames, stat, card.attributes![stat], 7 + i * 57, fighterCrestTop, 55, fighterCrestHeight);
    const change = card.adjustments?.[stat];
    if (change) {
      badge.number.style.fill = change > 0 ? 0xc7ff95 : 0xecb5ff;
      const marker = label(change > 0 ? "▲" : "▼", 9, badge.number.style.fill as number, "900");
      marker.position.set(38, 26);
      badge.node.addChild(marker);
    }
    node.addChild(badge.node);
  });
  return { name: title, code };
}
