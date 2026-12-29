import { expect,it } from "vitest";
import { createBattle } from "../../engine/battle";
import { contestLine } from "./contestLine";

it("only describes closed outcomes and distinguishes returns from net earnings",()=>{
  const battle=createBattle();
  for(const stake of [0,1,2,3] as const){
    expect(contestLine({settlement:"committed",stake,battle})).toBeUndefined();
    for(const winner of ["blue","red","draw"] as const){
      const line=contestLine({settlement:"settled",stake,battle:{...battle,winner}});
      if(!stake) expect(line).toContain("No record or pack changes");
      else {
        expect(line).toContain("Paid "+(winner==="blue"?2*stake:winner==="draw"?stake:0));
        expect(line).toContain("Net "+(winner==="blue"?"+"+stake:winner==="red"?-stake:0));
      }
    }
  }
});
