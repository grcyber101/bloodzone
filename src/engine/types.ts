export type Player = "blue" | "red";
export type UnitKind = "brawler" | "runner" | "gunner";
export type Position = { x: number; y: number };
export type Attributes = {
  movement: number;
  range: number;
  attack: number;
  defence: number;
};
export type Unit = Position & Attributes & {
  id: string;
  player: Player;
  kind: UnitKind;
};
export type Battle = {
  width: number;
  height: number;
  units: Unit[];
  obstacles: Position[];
  turn: number;
  firstTeam: Player;
  activeTeam: Player;
  completed: string[];
  activation: { unitId: string; stage: "move" | "attack" } | null;
  winner: Player | null;
};
export type Command =
  | { type: "select"; unitId: string }
  | { type: "attack"; unitId: string }
  | { type: "move"; target: Position }
  | { type: "cancel" }
  | { type: "hold" }
  | { type: "pass" }
  | { type: "end-turn" };
export type EventKind = "move" | "shot" | "damage" | "knockout";
export type Action = {
  unitId: string;
  from: Position;
  to: Position;
  amount?: number;
};
export type ResolutionEvent = {
  kind: EventKind;
  message: string;
  actions: Action[];
  state: Battle;
};
export type Resolution = { state: Battle; events: ResolutionEvent[] };
