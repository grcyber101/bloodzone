import { describe, expect, it } from "vitest";
import { advanceActivation } from "../../engine/activationPlan";
import { fighterTraits } from "../../engine/auras";
import { planCard, playCard } from "../../engine/cards";
import { resolveAction } from "../../engine/resolve";
import { applyTemporaryStatus, expireTemporaryStatuses } from "../../engine/statuses";
import { tacticalDemo } from "../playtest/tacticalDemo";
import { predictions, rail } from "./intelligence";

describe("battlefield intelligence",()=>{
  it("orders all coexisting conditions after a save round trip and handles refresh and expiry",()=>{
    const {battle}=tacticalDemo("stacked");
    const unit=battle.units.find(u=>u.id==="far")!;
    const restored=JSON.parse(JSON.stringify(unit));
    expect(rail(restored).map(s=>s.kind)).toEqual(["shield","freeze","ensnared"]);
    const refreshed=applyTemporaryStatus(battle,unit,"freeze");
    expect(refreshed.status.change).toBe("refreshed");
    expect(rail(unit,refreshed.unit).map(s=>s.change)).toEqual(["keep","keep","keep"]);
    const expired=expireTemporaryStatuses({...battle,activeTeam:"red",teamTurns:{blue:1,red:2}});
    expect(rail(expired.state.units.find(u=>u.id==="far"))).toEqual([{kind:"shield",change:"keep"}]);
  });

  for(const id of ["lock","absorption","chain"] as const) it("matches resolved combat for "+id,()=>{
    const {battle,draft}=tacticalDemo(id);
    const original=structuredClone(battle);
    const preview=predictions(battle,draft!.confirmation!.state);
    const selected=resolveAction(battle,{type:"select",unitId:"gun"}).state;
    const held=resolveAction(selected,{type:"hold"}).state;
    const committed=resolveAction(held,{type:"attack",unitId:"far"}).state;
    for(const unit of committed.units){
      expect(preview.get(unit.id)).toMatchObject({attack:fighterTraits(committed,unit).attributes.attack,defence:unit.defence});
    }
    if(id==="chain"){
      expect(preview.get("far")?.eliminated).toBe(true);
      expect(preview.get("scout")?.defence).toBe(3);
      expect(preview.get("wing")?.defence).toBe(3);
    } else if(id==="absorption"){
      expect(preview.get("far")).toMatchObject({defenceChanged:false,conditions:[{kind:"shield",change:"remove"},{kind:"ensnared",change:"add"}]});
      expect(preview.get("gun")?.defence).toBe(6);
    } else expect(preview.get("far")?.defence).toBe(8);
    expect(battle).toEqual(original);
    expect(predictions(battle).size).toBe(0);
  });

  for(const id of ["heal","boost","apply","player","footprint"] as const) it("compares a card plan to playCard without spending inventory for "+id,()=>{
    const {battle,card}=tacticalDemo(id);
    const original=structuredClone(battle);
    const play={cardId:card!.cardId,target:card!.target!};
    const plan=planCard(battle,play)!;
    expect(plan.ready).toBe(true);
    const preview=predictions(battle,plan.state);
    expect(battle).toEqual(original);
    expect(preview).toEqual(predictions(battle,playCard(battle,play).state));
    if(id==="heal") expect(preview.get("scout")).toMatchObject({attack:5,defence:16,attackChanged:true,defenceChanged:true});
    if(id==="apply") expect(preview.get("far")?.conditions).toEqual([{kind:"freeze",change:"add"}]);
    if(id==="boost") expect(preview.get("scout")?.attack).toBe(3);
  });

  it("recomputes effective Attack when leaving an adjacent Captain",()=>{
    const {battle}=tacticalDemo("influence");
    const draft=advanceActivation(battle,null,{type:"select",unitId:"scout"});
    const move=advanceActivation(battle,draft,{type:"move",target:{x:1,y:4}});
    expect(predictions(battle,move?.confirmation?.state).get("scout")).toMatchObject({attackChanged:true,attack:2});
  });

  it("projects entry damage without consuming the real Shield",()=>{
    const {battle,draft}=tacticalDemo("move");
    const anchor={x:2,y:2};
    battle.terrain=[{id:"hazard",definitionId:"core-018",anchor,tiles:[anchor,{x:3,y:2},{x:2,y:3},{x:3,y:3}]}];
    battle.units[0].statuses=[{kind:"shield"}];
    const move=advanceActivation(battle,draft,{type:"move",target:{x:2,y:3}});
    expect(predictions(battle,move?.confirmation?.state).get("scout")?.conditions).toEqual([{kind:"shield",change:"remove"}]);
    expect(rail(battle.units[0])[0].change).toBe("keep");
  });
});
