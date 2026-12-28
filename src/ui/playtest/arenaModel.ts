import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { franchises } from "../../engine/franchises";
import { examples } from "../emblems/examples";
export { blockers, tiles, pitGeometry } from "../pixi/pitGeometry";

export const sides = [
  ...franchises,
  { name: "星雲 Midnight Raiders", coach: "Alexandria Nightshade", logo: examples[7] },
  { name: "Worldwide War Machines", coach: "Maximiliano Vázquez", logo: { ...examples[2], primary: "crimson", secondary: "glacier" } as const },
];

export const roster = ["core-004","core-010","core-003","core-001","core-025",
  "core-011","core-001","core-010","core-004","core-003"] as const;

type Side = "home" | "away";
function fighter(side: Side, cell: string, id: CoreCard["id"], damage = 0) {
  const card = coreCardDefinition(id)!;
  if (card.category !== "Player") throw Error("Expected a Player");
  const { attack, defence } = card.effect.attributes;
  return { side, cell, id, name: card.name, attack, defence: defence - damage };
}
const mid = [
  fighter("away","F1","core-013",2), fighter("away","D2","core-003",4), fighter("away","F3","core-010",3),
  fighter("home","C4","core-004",8), fighter("home","A6","core-001"), fighter("home","F6","core-010",8),
  fighter("home","D7","core-011",1),
];
export const fixtures = [
  { name:"Mid-match", units:mid, hand:5, backs:5, actions:4, opponent:4, turn:true },
  { name:"Empty · full hand", units:[], hand:10, backs:10, actions:5, opponent:5, turn:true },
  { name:"Opening deployment", units:[fighter("home","B7","core-001"),fighter("home","E7","core-003")],
    hand:8, backs:10, actions:2, opponent:5, turn:true },
  { name:"Dense · last card", units:[...mid,
    fighter("away","A1","core-012"), fighter("away","D1","core-001"), fighter("away","B2","core-004"),
    fighter("away","E3","core-003"), fighter("away","G3","core-010"), fighter("away","B4","core-001"),
    fighter("home","D4","core-003"), fighter("home","A5","core-001"), fighter("home","C5","core-004"),
    fighter("home","D5","core-010"), fighter("home","G6","core-003")],
    hand:1, backs:1, actions:0, opponent:2, turn:false },
  { name:"Pending action · Confirm", units:mid, hand:5, backs:5, actions:4, opponent:4, turn:true, pending:true },
];
export type Frame = typeof fixtures[number];
export function handFor(frame: Frame) {
  const remaining = [...roster];
  for (const unit of frame.units) {
    if (unit.side !== "home") continue;
    const index = remaining.findIndex(id=>id===unit.id);
    if (index<0) throw Error("Player missing from preview roster");
    remaining.splice(index,1);
  }
  return remaining.slice(0,frame.hand);
}
export const score = (frame: Frame, side: Side) => frame.units.filter(unit => unit.side === side).length;
