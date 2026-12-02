import type { CardInstance, Player, Position, ResolutionEvent, Unit } from "../../engine/types";

export type MatchTile = {
  p: Position;
  unit?: Unit;
  obstacle: boolean;
  deployment: boolean;
  move: boolean;
  attack: boolean;
  targetNow: boolean;
  targetLater: boolean;
  previewHit: boolean;
  cardTile: boolean;
  cardPreviewTile: boolean;
  waiting: boolean;
  available: boolean;
  active: boolean;
  completed: boolean;
  disabled: boolean;
  label: string;
};

export type SceneControl = { label: string; run: () => void; disabled?: boolean };

export type SceneMatch = {
  tiles: MatchTile[];
  width: number;
  height: number;
  viewer: Player;
  activeTeam: Player;
  ownActions: number;
  opposingActions: number;
  opposingCount: number;
  hand: readonly CardInstance[];
  cardsLocked: boolean;
  selectedCardId?: string;
  drag?: { cardId: string; x: number; y: number } | null;
  cardInfo?: string;
  selectedUnit?: Unit;
  ghost?: Unit;
  cardGhost?: Unit;
  cardObstacle?: Position;
  route?: Position[];
  aim?: { from: Position; to: Position; amount?: number };
  event?: ResolutionEvent;
  eventMs: number;
  banner: string;
  status: string;
  turnLabel: string;
  turn: number;
  winner: Player | null;
  controls: SceneControl[];
  unitControls: SceneControl[];
  onTile: (tile: MatchTile) => void;
  onCard: (cardId: string) => void;
  onDrag: (cardId: string, point: Position, target?: Position) => void;
  onDrop: (cardId: string, target?: Position) => void;
  onFallback: () => void;
};
