import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { color, displayFont, label } from "./art";
import type { CombatCue, CombatEffect } from "./combatCues";
import { boardQuad, boardTileCentre, rowScale, sceneWidth, type ArenaGeometry } from "./layout";

const looks: Record<CombatEffect, [number, string]> = {
  restore: [0x94ff9d,"DEF"], boost: [0xffdd63,"ATK"], terrain: [0xffb146,""],
  move: [0x8ad9ed, ""], retreat: [0x8cfadb, "RETREAT"], ranged: [0xffbe77, ""], melee: [0xffa49c, ""],
  damage: [0xff9b9f, ""], knockout: [0xffbc7a, ""], deploy: [0xb6e5ff, ""],
  rally: [0xffcf76, "RALLY"], charge: [0xffbc63, "CHARGE"], aftershock: [0xff9046, "AFTERSHOCK"],
  shield: [0x9eefff, "SHIELD"], "shield-break": [0xa6f4ff, "ABSORBED"], enrage: [0xff7845, "ENRAGE"],
  freeze: [0xb9edff, "FREEZE"], thaw: [0xafdbed, "THAW"], inspire: [0xb9f99b, "INSPIRE"],
  fear: [0xe4a4ff, "FEAR"], cover: [0xbdf5d1, "COVER"], momentum: [0xffd277, "MOMENTUM"],
  counter: [0xffd8a3, "COUNTER"], ensnare: [0xe6b3ff, "ENSNARED"], unbind: [0xdac3ea, "RELEASED"],
  victory: [0xffa65e, ""], draw: [0xd5c7ec, ""],
};

function sparks(g: Graphics, x: number, y: number, radius: number, tint: number, alpha: number, count = 7) {
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const distance = radius * (0.72 + i % 4 * 0.09);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    g.moveTo(x + dx * distance * 0.64, y + dy * distance * 0.64)
      .lineTo(x + dx * distance, y + dy * distance);
  }
  g.stroke({ color: tint, width: 1.35, alpha });
}

function drawCue(g: Graphics, cue: CombatCue, phase: number, reduced: boolean, arena: ArenaGeometry) {
  const [tint] = looks[cue.kind];
  const p = boardTileCentre(cue.at, arena);
  const a = cue.from ? boardTileCentre(cue.from, arena) : p;
  const { x, y } = p;
  const motion = reduced ? 0.32 : phase;
  const fade = 1 - phase * 0.85;
  const width = 1 + fade;
  const rx = x - a.x;
  const ry = y - a.y;
  const distance = Math.hypot(rx, ry) || 1;
  const dx = rx / distance;
  const dy = ry / distance;
  switch (cue.kind) {
    case "move":
    case "retreat": {
      if (reduced) break;
      const end = movementProgress(phase);
      const start = Math.max(0, end - 0.38);
      for (const offset of [-5, 0, 5]) g.moveTo(a.x + rx * start - dy * offset, a.y + ry * start + dx * offset)
        .lineTo(a.x + rx * end - dy * offset, a.y + ry * end + dx * offset);
      g.stroke({ color: tint, width: 1.4, alpha: fade * .45 });
      if (phase > .67) g.ellipse(x, y + 14, 10 + phase * 5, 3).stroke({ color: tint, width: 1.3, alpha: fade });
      break;
    }
    case "ranged": {
      const tip = reduced ? 1 : Math.min(1, phase * 3.3);
      const tail = Math.max(0, tip - .52 + phase * .5);
      g.moveTo(a.x + rx * tail, a.y + ry * tail).lineTo(a.x + rx * tip, a.y + ry * tip)
        .stroke({ color: tint, width: 4, alpha: fade * .69 });
      g.moveTo(a.x + rx * tail, a.y + ry * tail).lineTo(a.x + rx * tip, a.y + ry * tip)
        .stroke({ color: color.white, width: 1.45, alpha: fade });
      if (!reduced && phase < .42) {
        const flare = (1 - phase / .42) * 10;
        g.circle(a.x + dx * 13, a.y + dy * 13, 4 + flare).fill({ color: tint, alpha: fade * .26 });
        sparks(g, a.x + dx * 14, a.y + dy * 14, 7 + flare, 0xffe9c0, fade, 5);
      }
      break;
    }
    case "melee": {
      const px = a.x + rx * .74;
      const py = a.y + ry * .74;
      for (const offset of [-4, 3]) {
        g.moveTo(px - dy * 13 + dx * offset, py + dx * 13 + dy * offset)
          .quadraticCurveTo(px + dx * 11, py + dy * 11, px + dy * 13 + dx * offset, py - dx * 13 + dy * offset);
      }
      g.stroke({ color: tint, width: 2.5 + fade, alpha: fade });
      break;
    }
    case "terrain":
      for (const tile of cue.points ?? [cue.at]) {
        g.poly(boardQuad(arena,tile,2)).stroke({color:tint,width:2,alpha:fade});
        const c=boardTileCentre(tile,arena);
        if(!reduced) sparks(g,c.x,c.y+9,12+motion*16,tint,fade,6);
      }
      break;
    case "restore":
    case "boost": {
      const h=y-3-motion*9;
      if(cue.kind==="restore") g.rect(x-3,h-9,6,18).rect(x-9,h-3,18,6).fill({color:tint,alpha:fade});
      else for(const offset of [0,7]) g.moveTo(x-8,h+offset).lineTo(x,h+offset-6).lineTo(x+8,h+offset).stroke({color:tint,width:3,alpha:fade});
      break;
    }
    case "deploy":
      if(!reduced && phase<.44) break;
      g.ellipse(x, y + 12, 14 + motion * 7, 5 + motion * 3).stroke({ color: tint, width: 2, alpha: fade });
      if (!reduced) g.moveTo(x - 16, y - 17).lineTo(x - 16, y + 7).moveTo(x + 16, y - 17).lineTo(x + 16, y + 7)
        .stroke({ color: tint, width: 2, alpha: fade * .65 });
      break;
    case "knockout":
    case "damage": {
      const lethal = cue.kind === "knockout";
      // Ink travels with the blow. An ordinary hit leaves the stat wells exposed.
      if (!lethal) {
        g.moveTo(x - 15, y + 3).lineTo(x + 7, y - 16).lineTo(x + 2, y - 8)
          .lineTo(x + 17, y - 13).lineTo(x - 6, y + 3).lineTo(x - 1, y - 4)
          .closePath().fill({ color: 0xffe294, alpha: fade })
          .stroke({ color: 0x360819, width: 1.6, alpha: fade });
      }
      if (reduced) break;
      const bearing = Math.atan2(ry, rx);
      const sweep = 1 - (1 - phase) ** 3;
      for (let i = 0; i < (lethal ? 13 : 7); i++) {
        const theta = bearing + Math.sin(i * 8) * (lethal ? 1.64 : 1.04);
        const r = (lethal ? 25 : 12) + sweep * (9 + (i * 13 % 17));
        const u = Math.cos(theta), v = Math.sin(theta);
        const bx = x + r * u, by = y - 5 + r * v + (lethal ? 15 : 7) * phase ** 2;
        const size = 1.1 + (i % 3) * (lethal ? .85 : .55);
        const ink = i % 5 === 0 ? 0xffc54d : 0xf02035;
        g.moveTo(bx - u * size * 4, by - v * size * 4)
          .lineTo(bx + v * size, by - u * size).lineTo(bx + u * size, by + v * size)
          .lineTo(bx - v * size, by + u * size).closePath()
          .fill({color: ink, alpha: fade}).stroke({color: 0x190715, width: 1, alpha: fade});
      }
      break;
    }
    case "aftershock":
      g.circle(x, y, 8 + motion * 49).stroke({ color: tint, width: 3, alpha: fade });
      if (!reduced) sparks(g, x, y, 12 + motion * 34, tint, fade * .75);
      for (const tile of cue.points ?? []) {
        g.poly(boardQuad(arena, tile, 3)).stroke({ color: tint, width: 1, alpha: fade * .73 });
      }
      break;
    case "shield":
    case "shield-break": {
      const radius = 15 + motion * (cue.kind === "shield-break" ? 12 : 1);
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        g.arc(x, y, radius, angle + .08, angle + .91).stroke({ color: tint, width: 2.7, alpha: fade });
      }
      if (cue.kind === "shield-break") {
        // Two broken panes separate around a jagged fault, even without colour.
        const split = reduced ? 2 : 2 + 11 * motion;
        for (const side of [-1, 1]) {
          const edge = x + side * split;
          g.moveTo(edge + 3, y-16).lineTo(edge + side*14, y-10)
            .lineTo(edge + side*11, y+3).lineTo(edge+side*3, y+11)
            .lineTo(edge - 2, y+12).lineTo(edge+4, y)
            .lineTo(edge - 4, y-3).closePath()
            .fill({color: 0x158ee2, alpha: fade*.54})
            .stroke({color: 0xc1ffff, width: 2, alpha: fade});
        }
        if (!reduced) sparks(g, x, y, radius + 3, 0xe7fbff, fade);
      }
      break;
    }
    case "freeze":
    case "thaw":
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        const radius = 18 + (cue.kind === "thaw" ? motion * 8 : 0);
        const ox = Math.cos(angle) * radius;
        const oy = Math.sin(angle) * radius;
        g.moveTo(x + ox * .63, y + oy * .63).lineTo(x + ox, y + oy)
          .lineTo(x + ox * .78 - oy * .18, y + oy * .78 + ox * .18);
      }
      g.stroke({ color: tint, width, alpha: fade });
      break;
    case "ensnare":
    case "unbind":
      for (let i = -2; i <= 2; i++) {
        g.ellipse(x + i * 5.8, y + 11 + i * 1.5, 4, 2.6).stroke({ color: tint, width: 1.6, alpha: fade });
      }
      break;
    case "cover":
      g.moveTo(x - 15, y + 9).lineTo(x - 15, y + 1).lineTo(x - 9, y - 8)
        .moveTo(x + 9, y - 8).lineTo(x + 15, y + 1).lineTo(x + 15, y + 9)
        .stroke({ color: tint, width: 2, alpha: fade });
      break;
    case "rally":
    case "counter":
    case "inspire":
    case "fear":
      if (a !== p && distance > 1)
        g.moveTo(a.x + dx * 16, a.y + dy * 16).lineTo(x - dx * 14, y - dy * 14)
          .stroke({ color: tint, width: cue.kind === "counter" ? 3 : 1.5, alpha: fade * .8 });
      if (cue.kind === "fear")
        g.poly([x, y + 19, x - 18, y + 7, x, y - 15, x + 18, y + 7]).stroke({ color: tint, width, alpha: fade });
      else
        g.arc(x, y, 14 + motion * 7, Math.PI, 2 * Math.PI).stroke({ color: tint, width, alpha: fade });
      break;
    case "victory":
    case "draw":
      for (const side of [-1, 1]) {
        const xAt = (y: number) => sceneWidth / 2 + side * (arena.width * rowScale(arena, y) / 2 + 4);
        const top = arena.y + 18, bottom = arena.y + arena.height - 18;
        g.moveTo(xAt(top), top).lineTo(xAt(bottom), bottom)
          .stroke({ color: tint, width: reduced ? 1.5 : 3, alpha: fade * .8 });
        if (!reduced) sparks(g, xAt(y), y, 11 + motion * 10, tint, fade);
      }
      break;
    default:
      g.circle(x, y, 12 + motion * 10).stroke({ color: tint, width, alpha: fade });
      if (!reduced) sparks(g, x, y, 16 + motion * 8, tint, fade, 5);
  }
}

export const movementProgress = (p: number) => p * p * (3 - 2 * p);

// One stamp per simultaneous casualty. Only the transform changes during playback.
function knockoutStamp(texture: Texture) {
  const mark = new Container();
  const burst = new Sprite(texture);
  burst.anchor.set(.5);
  burst.setSize(80, 72);
  const ko = label("KO!", 25, 0x130911, "400");
  ko.style.fontFamily = "Shout, Impact, sans-serif";
  ko.style.stroke = {color: 0xfff1bb, width: 2};
  ko.anchor.set(.5);
  ko.rotation = -.16;
  ko.position.set(-1, 0);
  mark.addChild(burst, ko);
  return mark;
}

export function combatEffects(arena: ArenaGeometry, ink: Texture) {
  const stamps: Container[] = [];
  const layer = new Container({ eventMode: "none" });
  const graphics = new Graphics();
  const labels = Array.from({ length: 5 }, () => {
    const text = label("", 12, color.white, "900");
    text.style.fontFamily = displayFont;
    text.style.stroke = { color: 0x170d19, width: 3 };
    text.anchor.set(.5);
    text.visible = false;
    return text;
  });
  layer.addChild(graphics, ...labels);
  let visible = false;

  function draw(cues: readonly CombatCue[], phase: number, reduced: boolean) {
    if ((!cues.length || phase >= 1) && !visible) return;
    graphics.clear();
    for (const stamp of stamps) stamp.visible = false;
    let stamped = 0;
    for (const text of labels) text.visible = false;
    visible = cues.length > 0 && phase < 1;
    if (!visible) return;
    let used = 0;
    const hasFollowup = cues.some((entry) => entry.delayed);
    for (const cue of cues) {
      const p = cue.delayed ? (phase - .43) / .57 : phase;
      if (p < 0) continue;
      drawCue(graphics, cue, p, reduced, arena);
      if (cue.kind === "knockout") {
        const stamp = stamps[stamped] ??= layer.addChild(knockoutStamp(ink));
        stamped++;
        const { x, y } = boardTileCentre(cue.at, arena);
        const size = Math.min(1, arena.tile / 60, (arena.rowHeight ?? arena.tile) / 47);
        const kick = reduced ? 1 : 1 + .2 * Math.sin(Math.min(1, p * 3) * Math.PI);
        stamp.position.set(x, y);
        stamp.visible = true;
        stamp.scale.set(size * kick);
        stamp.alpha = reduced ? 1 : Math.min(1, (1-p)*5);
        continue;
      }
      const [tint, title] = looks[cue.kind];
      const damage = cue.kind === "damage" && cue.value;
      const text = labels[used];
      if ((!title && !damage) || !text || (cue.quiet && !damage)) continue;
      if (!cue.delayed && phase > .48 && hasFollowup) continue;
      const pos = boardTileCentre(cue.at, arena);
      // Secondary callouts sit below the tile when another cue owns its upper edge.
      const stacked = labels.some((other) => other.visible && Math.abs(other.x - pos.x) < 45 && Math.abs(other.y - pos.y) < 31);
      text.text = cue.kind==="restore" || cue.kind==="boost" ? "+"+cue.value+" "+title : damage ? `−${cue.value}` : title;
      text.style.fill = tint;
      text.style.fontSize = damage ? 23 : cue.kind === "momentum" ? 16 : 11;
      text.position.set(Math.max(36, Math.min(sceneWidth - 36, pos.x)),
        pos.y + (stacked ? 16 : -16) - (reduced ? 0 : p * 6));
      text.alpha = 1 - p * .34;
      text.visible = true;
      used++;
    }
  }

  return { layer, draw };
}
