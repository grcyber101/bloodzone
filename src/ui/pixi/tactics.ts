import { key } from "../../engine/config";
import type { Position } from "../../engine/types";
import { boardQuad, type ArenaGeometry } from "./layout";
import type { MatchTile } from "./model";

export type Territory = "deploy" | "move" | "threat";
export type CommandMark = "advance" | "attack" | "retreat";
export type Tactics = {
  territory?: Territory;
  command?: CommandMark;
  hostile?: boolean;
};

// Keep exposed edges, including inner contours and diagonally disconnected cells.
// Use exact projected corners so consecutive segments share their endpoints.
export function boundary(cells: readonly Position[], grid: ArenaGeometry) {
  const unique = new Map(cells.map(p => [key(p),p]));
  const edges: [Position,Position][] = [];
  for (const {x,y} of unique.values()) {
    const corners = boardQuad(grid,{x,y});
    [[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dy],i) => {
      if (!unique.has(key({x:x+dx,y:y+dy}))) edges.push([corners[i],corners[(i+1)%4]]);
    });
  }
  return edges;
}

export function activationMarks(stage:string | undefined, moves:boolean, targets:boolean, retreats:boolean):Tactics {
  if (retreats) return { territory:"move", command:"retreat" };
  if (stage==="retreat") return {};
  if (stage==="move" && moves) return { territory:"move",command:"advance" };
  if (stage==="review") return { territory:targets ? "threat" : undefined };
  return { territory:"threat",command:targets ? "attack" : undefined };
}

export function includesTile(t:MatchTile,mode:Territory,command?:CommandMark) {
  if (mode==="threat") return t.firingTile && !t.obstacle;
  if (t.obstacle || t.unit) return false;
  return mode==="deploy" ? t.deployment : command==="retreat" ? t.retreat : t.move;
}

export function tracking(t:MatchTile, state?:Tactics) {
  if (!state || !t.unit) return;
  if (t.active) return "selected";
  if (t.previewHit || (t.cardPreviewTile && state.hostile)) return "lock";
  if (t.attack || (t.cardTile && state.hostile)) return "enemy";
  if (t.cardPreviewTile) return "selected";
  if (t.cardTile) return "assist";
  if (t.available && !t.disabled && !t.completed && !t.waiting) return "ready";
}

export function travelPoint(path:Position[], phase:number) {
  const cursor=phase*(path.length-1);
  const i=Math.min(Math.floor(cursor),path.length-2);
  const a=path[i], b=path[i+1];
  return {x:a.x+(b.x-a.x)*(cursor-i),y:a.y+(b.y-a.y)*(cursor-i),angle:Math.atan2(b.y-a.y,b.x-a.x)};
}
