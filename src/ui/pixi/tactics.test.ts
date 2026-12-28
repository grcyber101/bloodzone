import { describe, expect, it } from "vitest";
import { advanceActivation } from "../../engine/activationPlan";
import { cardTargets } from "../../engine/cards";
import { attackTargets, attackVision } from "../../engine/combat";
import { movementPaths } from "../../engine/movement";
import { isAvailable } from "../../engine/resolve";
import { tacticalDemo } from "../playtest/tacticalDemo";
import { arenaTile, boardQuad, boardTileCentre, fitScene, pitGrid } from "./layout";
import type { MatchTile } from "./model";
import { activationMarks, boundary, includesTile, tracking, travelPoint } from "./tactics";

describe("Combat Pit tactical projection",()=>{
  it("omits internal seams but keeps holes, concavities and disconnected islands",()=>{
    const grid=pitGrid(351);
    const cells=Array.from({length:9},(_,i)=>({x:i%3,y:Math.floor(i/3)}));
    expect(boundary(cells,grid)).toHaveLength(12);
    const ring=cells.filter((_,i)=>i!==4);
    expect(boundary([...ring,ring[0]],grid)).toHaveLength(16);
    expect(boundary([...ring,{x:3,y:3}],grid)).toHaveLength(20);
    expect(boundary([cells[0],cells[1],cells[3]],grid)).toHaveLength(8);
    expect(boundary([],grid)).toEqual([]);
  });
  it("reprojects the complete footprint and picks the same tiles on resize and legacy boards",()=>{
    for(const grid of [pitGrid(319),pitGrid(420,37),fitScene(320,568,8,12).arena]){
      const cols=Math.round(grid.width/grid.tile),rows=Math.round(grid.height/(grid.rowHeight??grid.tile));
      for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){
        const p={x,y};
        expect(boundary([p],grid).map(([a])=>a)).toEqual(boardQuad(grid,p));
        expect(arenaTile(boardTileCentre(p,grid),grid,cols,rows)).toEqual(p);
      }
    }
  });
  it("uses the engine availability gate and clears tracking when blocked",()=>{
    const {battle}=tacticalDemo("readiness");
    const unit=battle.units[0];
    const tile=()=>({unit,available:isAvailable(battle,unit.id)} as MatchTile);
    expect(tracking(tile(),{})).toBe("ready");
    expect(tracking(tile())).toBeUndefined();
    expect(tracking({...tile(),disabled:true},{})).toBeUndefined();
    expect(isAvailable(battle,"waiting")).toBe(false);
    expect(isAvailable(battle,"spent")).toBe(false);
    unit.statuses=[{kind:"freeze",expiresAfter:{team:"blue",teamTurn:2}}];
    expect(tracking(tile(),{})).toBeUndefined();
  });
  it("does not advertise a second move during attack or a new shot during review",()=>{
    expect(activationMarks("move",true,true,false).command).toBe("advance");
    for(const stage of ["attack","momentum"]) {
      expect(activationMarks(stage,true,true,false).command).toBe("attack");
      expect(activationMarks(stage,true,false,false).command).toBeUndefined();
    }
    expect(activationMarks("review",true,true,false).command).toBeUndefined();
    expect(activationMarks("review",true,true,true).command).toBe("retreat");
  });
  it("keeps full footprint eligibility, occupancy and target locks distinct",()=>{
    const {battle}=tacticalDemo("footprint");
    expect(cardTargets(battle,"grid")).toContainEqual({x:4,y:0});
    expect(cardTargets(battle,"grid")).not.toContainEqual({x:2,y:0});
    const gun=battle.units[1],unit=battle.units.find(u=>u.id==="far")!;
    expect(attackTargets(battle,gun)).toContainEqual(unit);
    expect(attackVision(battle,gun).some(p=>p.x===unit.x&&p.y===unit.y)).toBe(true);
    const t={unit,attack:true,firingTile:true,move:true,deployment:true} as MatchTile;
    expect(includesTile(t,"move")).toBe(false);
    expect(includesTile(t,"deploy")).toBe(false);
    expect(includesTile(t,"threat")).toBe(true);
    expect(tracking(t,{})).toBe("enemy");
    expect(tracking({...t,previewHit:true},{})).toBe("lock");
  });
  it("follows the actual turning route without committing the preview",()=>{
    const {battle,draft}=tacticalDemo("move");
    const original=structuredClone(battle);
    const target={x:4,y:1};
    const pending=advanceActivation(battle,draft,{type:"move",target});
    expect(pending?.state.units[0]).toMatchObject(target);
    const path=[battle.units[0],...Array.from(movementPaths(battle,battle.units[0]).values())
      .find(route=>route.at(-1)?.x===4&&route.at(-1)?.y===1)!];
    expect(travelPoint(path,1)).toMatchObject(target);
    expect(new Set(path.slice(1).map((_,i)=>travelPoint(path,i/(path.length-1)).angle)).size).toBeGreaterThan(1);
    expect(battle).toEqual(original);
  });
});
