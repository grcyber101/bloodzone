import { Assets, Container, Graphics, Sprite, Texture } from "pixi.js";
import { runtimeCardDefinition } from "../../engine/cardDefinitions";
import { label } from "./art";
import { cardSize, cardTreatment, portraitBounds, statOrder, type CardPresentation } from "./cardPresentation";
import { traceMechanic } from "./mechanicIcons";
import { filterIllustration } from "./inkTexture";

type Treatment = ReturnType<typeof cardTreatment>;
const black = 0x100b14;
const ivory = 0xfff1d2;
const ink = { standard: 0xff462e, elite: 0xffd41b, arena: 0x00e4eb, special: 0xe865ff };

// The corner is still exposed when the next card hides the category header.
const corners: Record<Treatment, number[]> = {
  standard: [6,16, 16,6, 57,6, 51,51, 28,65, 6,52],
  elite: [6,16, 16,6, 57,6, 51,34, 62,31, 52,44, 61,47, 44,51, 47,62, 32,55, 20,67, 20,55, 6,58],
  arena: [6,16, 16,6, 53,6, 53,56, 6,56],
  special: [6,16, 16,6, 61,6, 44,36, 58,36, 17,69, 25,55, 6,55],
};

function display(text: string, x: number, y: number, size: number, width: number, fill: number, shout = false) {
  const t = label(text.toUpperCase(), size, fill, shout ? "400" : "900");
  t.style.fontFamily = shout ? "Shout" : "BloodzoneDisplay";
  if (!shout) t.style.fontStyle = "italic";
  t.anchor.set(.5);
  t.position.set(x, y);
  t.scale.x = Math.min(1, width / t.width);
  return t;
}

// Four small block prints. Use the same symbol and position in the fan and at inspection size.
function stamp(g: Graphics, type: Treatment, tint: number) {
  g.circle(0, 0, 15.6).fill(black);
  switch (type) {
    case "standard": // slit visor and cheek guards
      g.moveTo(-10,-1).bezierCurveTo(-11,-15, 11,-15, 10,-1)
        .lineTo(9,7).lineTo(4,11).lineTo(2,3).lineTo(-2,3)
        .lineTo(-4,11).lineTo(-9,7).closePath().fill(tint);
      g.poly([-9,-4, 0,-2, 9,-4, 7,0, 0,1, -7,0]).fill(black);
      break;
    case "elite":
      g.star(0, .7, 5, 13.5, 6).fill(tint);
      break;
    case "arena":
      g.rect(-10,-8,9,7).rect(1,-8,9,7).rect(-10,1,4,7).rect(-4,1,8,7).rect(6,1,4,7).fill(tint);
      break;
    case "special":
      g.poly([0,-11, 10,-11, 3,-2, 10,-2, -6,13, -2,3, -10,3]).fill(tint);
  }
}

function masthead(parent: Container, card: CardPresentation, type: Treatment, tint: number) {
  const cost = new Graphics().poly(corners[type]).fill(tint).stroke({ color: black, width: 4, join: "round" });
  const category = card.playerClass ? card.playerClass + " Player" : card.category;
  const marker = new Graphics();
  stamp(marker, type, tint);
  marker.position.set(28, 210.3);
  marker.rotation = -.1;
  // Speed strokes lead the eye into the type line without crossing it.
  const heading = display(category, 140, 15.7, 20, 126, black);
  const end = 140 + heading.width / 2 + 4;
  const stripes = new Graphics();
  for (const y of [11, 16, 21]) {
    stripes.poly([end, y, 225, y, end - 1, y + 3]).fill(black);
    stripes.poly([57, y + 3, 278 - end, y, 277 - end, y + 3]).fill(black);
  }
  parent.addChild(stripes, heading, cost, display(String(card.cost), 29, 23, 40, 30, black),
    display("ACT", 29, 44, 11, 30, black), marker);
}

function rules(text: string, x: number, y: number, w: number, h: number, size: number) {
  const body = label(text, size, ivory, "600");
  body.style.wordWrap = true;
  body.style.wordWrapWidth = w;
  body.style.lineHeight = size * 1.12;
  body.style.align = "center";
  // Let long effects use all available line width before reducing the type.
  if (body.height > h) body.style.wordWrapWidth = w * 1.13;
  body.scale.set(Math.min(1, h / body.height, w / body.width));
  body.anchor.set(.5);
  body.position.set(x, y);
  return body;
}

function playerText(parent: Container, card: CardPresentation, tint: number) {
  if (!card.abilities.length) {
    // A sentence break keeps the deployment reminder together on the basic Player print.
    parent.addChild(rules(card.description.replace(". ", ".\n"), 120, 252, 204, 38, 13));
    return;
  }
  const size = 40 / card.abilities.length;
  card.abilities.forEach(({ name, detail, kind, suppressed }, i) => {
    const color = suppressed ? 0xb7a6b3 : tint;
    const y = 252 + (i + .5) * size - 20;
    const icon = new Graphics();
    const side = Math.min(23, size * .8);
    traceMechanic(icon, kind, 31 - side / 2, y - side / 2, side, color, side * .11);
    const heading = display(name, 72, y - 1, Math.min(size, 19), 53, color, true);
    const copy = rules(detail ?? "", 162, y, 117, size - 1, 13.5);
    parent.addChild(icon, heading, copy);
  });
}

function statSymbols(g: Graphics) {
  g.star(43, 287, 9, 11, 6).fill(0xff4026);
  g.star(43, 287, 5, 5, 2.5).fill(0xffd322);
  for (const x of [85, 96]) g.poly([x,279,x+8,279,x+13,287,x+6,295,x-2,295,x+5,287]).fill(0xffda19);
  g.circle(147, 287, 7.6).stroke({ color: 0x30ecec, width: 2.2 });
  for (const d of [-1, 1]) g.moveTo(147+4*d,287).lineTo(147+11*d,287)
    .moveTo(147,287+4*d).lineTo(147,287+11*d).stroke({ width: 2.4, color: 0x30ecec });
  g.poly([190,281,199,278,208,281,207,290,199,297,191,290]).fill(0x60bfff);
  g.poly([199,280,206,282,205,289,199,295]).fill(0xb3eaff);
}

function statistics(parent: Container, card: CardPresentation, tint: number) {
  const bar = new Graphics().moveTo(17,274).lineTo(223,274).stroke({ color: tint, width: 2 });
  for (const x of [68, 120, 172]) bar.poly([x+4,276,x-3,328,x,318]).fill(ivory);
  statSymbols(bar);
  parent.addChild(bar);
  statOrder.forEach((stat, i) => {
    const x = 41 + i * 52;
    const delta = card.adjustments?.[stat] ?? 0;
    const color = !delta ? ivory : delta > 0 ? 0xb7ff8a : 0xf0a1ff;
    parent.addChild(display(String(card.attributes![stat]), x, 310, 35, delta ? 31 : 40, color));
    if (delta) {
      const arrow = new Graphics().poly([-4,3,0,-4,4,3]).fill(color);
      arrow.position.set(x + 18, 305);
      if (delta < 0) arrow.rotation = Math.PI;
      parent.addChild(arrow);
    }
  });
}

// Keep numeric callouts tied to the engine. Only the printed footprint moves out of the text.
export function effectCaption(card: CardPresentation) {
  const effect = runtimeCardDefinition(card.id)?.effect;
  if (effect?.type === "terrain") {
    const { footprint } = effect.definition;
    const title = footprint.width + "×" + footprint.height;
    return { title, footprint, text: card.description.replace(title + " · ", "") };
  }
  let title = "";
  switch (effect?.type) {
    case "boost": title = "+" + effect.amount + " " + effect.attribute; break;
    case "hostile-status": title = effect.status; break;
    case "friendly-effect":
      title = effect.payload.type === "heal" ? "Heal up to " + effect.payload.amount : effect.payload.status;
      break;
  }
  return { title, text: card.description };
}

function effectText(parent: Container, card: CardPresentation, tint: number) {
  const { title, footprint, text } = effectCaption(card);
  const line = new Graphics();
  if (footprint) {
    const { width, height } = footprint;
    const step = Math.min(17, 38 / height);
    for (let col = 0; col < width; col++) for (let row = 0; row < height; row++) {
      line.rect(86 + (col - width/2)*step, 254 + (row - height/2)*step, step-2, step-2).fill(tint);
    }
  }
  if (title) {
    line.poly([21,256,48,251,55,254]).poly([184,254,221,249,198,255]).fill(tint);
    parent.addChild(line, display(title, footprint ? 149 : 120, 252, 29, footprint ? 65 : 123, tint, true));
  }
  parent.addChild(rules(text, 120, title ? 299 : 281, 199, title ? 55 : 80, 15.7));
}

export async function preparePrint() {
  const screen = filterIllustration(await Assets.load<Texture>(import.meta.env.BASE_URL + "assets/ca7/card-ink.svg"));
  return (node: Container, card: CardPresentation, shorthand: string) => {
    const type = cardTreatment(card);
    const tint = ink[type];
    const { x, y, width, height } = portraitBounds;
    const stock = new Graphics().poly([14,3,226,3,237,14,237,328,226,339,14,339,3,328,3,14])
      .fill(tint).rect(x,y,width,height).cut();
    const inkLayer = new Sprite(screen);
    inkLayer.setSize(cardSize.width, cardSize.height);
    node.addChild(stock, inkLayer);
    masthead(node, card, type, tint);
    const name = display(card.name, 133, 202.7, 35, 163, black, true);
    const code = display(shorthand, 72, 205, 27, 49, black, true);
    name.rotation = code.rotation = -.04;
    name.style.dropShadow = { color: ivory, angle: .75, distance: 1.35, blur: 0, alpha: .88 };
    code.visible = false;
    node.addChild(name, code);
    if (card.attributes) {
      playerText(node, card, tint);
      statistics(node, card, tint);
    } else effectText(node, card, tint);
    return { name, code };
  };
}
