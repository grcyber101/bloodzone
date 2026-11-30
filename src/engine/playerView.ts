import type { Battle, Player, PlayerView } from "./types";

// Give the AI a full arena snapshot before any orders are committed.
export function playerView(b: Battle, player: Player): PlayerView {
  return {
    width: b.width,
    height: b.height,
    turn: b.turn,
    winner: b.winner,
    player,
    obstacles: b.obstacles.map((p) => ({ ...p })),
    units: b.units.map((u) => ({ ...u })),
  };
}
