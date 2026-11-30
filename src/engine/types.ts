export type Player = "blue" | "red";
export type UnitKind = "brawler" | "runner" | "gunner";
export type Position = { x: number; y: number };
export type Unit = Position & {
  id: string;
  player: Player;
  kind: UnitKind;
  defence: number;
};
export type Battle = {
  width: number;
  height: number;
  units: Unit[];
  obstacles: Position[];
  turn: number;
  contacts: [string, string][];
  winner: Player | "draw" | null;
};
export type Order = { type: "move" | "attack"; target: Position };
export type Orders = Record<string, Order>;
export type EventKind =
  "move" | "engage" | "shot" | "damage" | "knockout" | "blocked" | "turn-end";
export type Action = {
  unitId: string;
  from: Position;
  to: Position;
  targetId?: string;
  amount?: number;
};
export type ResolutionEvent = {
  kind: EventKind;
  message: string;
  actions: Action[];
  state: Battle;
};
export type Resolution = { state: Battle; events: ResolutionEvent[] };
export type PlayerView = Omit<Battle, "contacts"> & {
  player: Player;
};
