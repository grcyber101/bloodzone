import { Graphics, GraphicsPath } from "pixi.js";
import type { Position } from "../../engine/types";
import { boardQuad, boardTileCentre, type ArenaGeometry } from "./layout";
import { boundary, includesTile, tracking, type CommandMark, type Tactics } from "./tactics";
import type { MatchTile } from "./model";

export const cyan=0x46f4ff, yellow=0xffda23, red=0xff3949;
const ink=0x0a0714;

// A black keyline keeps each signal readable over steel, team trim and printed artwork.
function line(g:Graphics,path:GraphicsPath,tint:number,width:number) {
  // Pixi consumes a path on stroke. Replay it for the signal over the keyline.
  g.path(path).stroke({color:ink,width:width+2.7,alpha:.94,join:"bevel"});
  g.path(path).stroke({color:tint,width,join:"bevel"});
}

export function drawTerritory(g:Graphics,tiles:MatchTile[],grid:ArenaGeometry,state:Tactics,up:boolean,placement?:readonly Position[]) {
  const mode=state.territory;
  if (!mode) return;
  const threat=mode==="threat";
  const tint=threat?red:cyan;
  const region=tiles.filter(t=>includesTile(t,mode,state.command));
  for(const {p:position,moveHazard} of region){
    g.poly(boardQuad(grid,position)).fill({color:tint,alpha:threat?.115:.14});
    const {x,y}=boardTileCentre(position,grid);
    if(mode==="deploy"){
      if (placement?.some(p=>p.x===position.x && p.y===position.y)) continue;
      const dir=up?-1:1;
      const arrows=new GraphicsPath();
      for(const offset of [-3,3]) {
        const h=y+offset;
        arrows.moveTo(x-7,h-dir*2).lineTo(x,h+dir*2).lineTo(x+7,h-dir*2);
      }
      line(g,arrows,cyan,2.3);
    } else if(mode==="move" && moveHazard) {
      g.poly([x,y-5,x+5,y,x,y+5,x-5,y]).fill(0xffad62).stroke({color:ink,width:1});
    }
  }
  const edges=boundary(region.map(t=>t.p),grid);
  if (!edges.length) return;
  const perimeter=new GraphicsPath();
  for(const [a,b] of edges){
    if(!threat) perimeter.moveTo(a.x,a.y).lineTo(b.x,b.y);
    else for(let i=0;i<4;i++){
      const dx=(b.x-a.x)/4,dy=(b.y-a.y)/4;
      perimeter.moveTo(a.x+dx*(i+.1),a.y+dy*(i+.1)).lineTo(a.x+dx*(i+.82),a.y+dy*(i+.82));
    }
  }
  line(g,perimeter,tint,threat?2.65:2.55);
}

// Local coordinates inherit the actual card's motion, scale and shallow rotation.
export function brackets(g:Graphics,mark:ReturnType<typeof tracking>,standard:boolean,command?:CommandMark, railOccupied=false) {
  g.clear();
  if(!mark) return;
  const ready=mark==="ready", hostile=mark==="enemy"||mark==="lock";
  const tint=hostile?red:mark==="selected"?yellow:cyan;
  const w=standard?23:21, h=standard?25:21;
  const arm=ready?10:hostile?11:13;
  const corners=new GraphicsPath();
  for(const x of [-1,1])for(const y of [-1,1]){
    if(ready && y>0) continue;
    const bevel=hostile?6:1;
    corners.moveTo(x*(w-arm),y*h).lineTo(x*(w-bevel),y*h)
      .lineTo(x*w,y*(h-bevel)).lineTo(x*w,y*(h-arm));
  }
  line(g,corners,tint,ready?2.8:mark==="selected"?3.6:3.25);
  if(hostile){
    for(const x of [-1,1]) g.poly([x*w,-6,x*(w-8),-1,x*w,5]).fill(red).stroke({color:ink,width:1.6});
    if(mark==="lock"){
      // Keep the crosshair below active or proposed conditions.
      const y=railOccupied?-1:-5, radius=railOccupied?5:10;
      const sight=new GraphicsPath().circle(0,y,radius);
      for(const d of [-1,1]){
        if(!railOccupied) sight.moveTo(0,y+d*7).lineTo(0,y+d*14);
        sight.moveTo(d*(radius-3),y).lineTo(d*(radius+4),y);
      }
      line(g,sight,red,2);
    }
  }
  if(!command) return;
  const y=-h+2;
  g.roundRect(-8,y-4,16,11,3).fill(ink);
  if(command==="attack"){
    g.circle(0,y+1,3.5).moveTo(-6,y+1).lineTo(-2,y+1).moveTo(2,y+1).lineTo(6,y+1);
  } else {
    const d=command==="advance"?1:-1;
    g.moveTo(-5,y+1+2*d).lineTo(0,y+1-2*d).lineTo(5,y+1+2*d);
  }
  g.stroke({color:command==="attack"?red:cyan,width:2});
}

export function chevron(g:Graphics,x:number,y:number,angle:number,tint:number) {
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const arrow=new GraphicsPath().moveTo(x-3*dx+5*dy,y-3*dy-5*dx).lineTo(x+3*dx,y+3*dy)
    .lineTo(x-3*dx-5*dy,y-3*dy+5*dx);
  line(g,arrow,tint,2.6);
}

export function vectorPath(g:Graphics,path:Position[],attack=false) {
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    const angle=Math.atan2(b.y-a.y,b.x-a.x);
    const tint=attack?red:yellow;
    const pathLine=new GraphicsPath().moveTo(a.x,a.y).lineTo(b.x,b.y);
    line(g,pathLine,tint,attack?1.7:2.4);
    chevron(g,(a.x+b.x)/2,(a.y+b.y)/2,angle,tint);
  }
}
