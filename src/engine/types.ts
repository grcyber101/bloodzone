import type { FighterAbility } from "./abilities";
import type { ArenaCardId, CorePlayerId, CoreSpecialCard } from "./coreSet";
import type { DamageResult } from "./effects";
import type { FighterStatus, StatusChange } from "./statuses";

export type Player = "blue" | "red";
export type MatchWinner = Player | "draw";
export type PrototypeUnitKind = "brawler" | "runner" | "gunner" | "enforcer";
export type UnitKind = PrototypeUnitKind | CorePlayerId;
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
  maxDefence: number;
  abilities?: readonly FighterAbility[];
  statuses?: readonly FighterStatus[];
  readyRound?: number;
};
export type PrototypeCardId = PrototypeUnitKind | "barricade" | "armour" | "firepower" | "cryo-blast";
export type CardDefinitionId = PrototypeCardId | CorePlayerId | ArenaCardId | CoreSpecialCard["id"];
export type Deck = "prototype" | "mechanics";
export type CardInstance = { id: string; definitionId: CardDefinitionId; deck?: Deck };
export type CardPlay = { cardId: string; target: Position; rallyTargetId?: string };
export type Resources = { actions: number; hand: CardInstance[] };
export type OpeningPlan = { plays: CardPlay[]; committed: boolean };
export type TerrainInstance = {
  id: string;
  definitionId: ArenaCardId;
  anchor: Position;
  tiles: readonly Position[];
};
export type Activation = {
  unitId: string;
  stage: "move" | "attack" | "momentum" | "retreat";
  retreatUnlocked?: true;
};

export type OpeningActionBonus = Readonly<{ first: number; second: number }>;

export type Battle = {
  phase: "setup" | "combat" | "complete";
  resources: Record<Player, Resources>;
  setup: Record<Player, OpeningPlan>;
  width: number;
  height: number;
  units: Unit[];
  obstacles: Position[];
  terrain?: readonly TerrainInstance[];
  turn: number;
  teamTurns: Record<Player, number>;
  firstTeam: Player;
  openingActionBonus?: OpeningActionBonus;
  activeTeam: Player;
  completed: string[];
  activation: Activation | null;
  winner: MatchWinner | null;
};
export type Command =
  | { type: "select"; unitId: string }
  | { type: "attack"; unitId: string }
  | { type: "move"; target: Position }
  | { type: "retreat"; target: Position }
  | { type: "cancel" }
  | { type: "hold" }
  | { type: "pass" }
  | { type: "end-turn" }
  | ({ type: "play-card" } & CardPlay)
  | { type: "undo-setup" }
  | { type: "commit-setup" };
export type EventKind = "move" | "shot" | "damage" | "knockout" | "card" | "setup" | "ability";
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
  damage?: DamageResult;
  trigger?: "rally" | "aftershock" | "counter" | "ensnare";
  status?: StatusChange;
  feedback?: string;
  movement?: "retreat";
  shot?: { style: "melee" | "ranged"; charge: boolean };
  momentum?: Position;
  openingRallies?: readonly Action[];
  openingTerrainReturns?: readonly string[];
  // These fighters remain visible until the wave's joint knockout frame.
  pendingKnockouts?: readonly Unit[];
  knockouts?: readonly Unit[];
};
export type Resolution = { state: Battle; events: ResolutionEvent[]; error?: string };
