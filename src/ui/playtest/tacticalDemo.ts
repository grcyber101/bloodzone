import { advanceActivation, type EditableDraft } from "../../engine/activationPlan";
import { assertValidBattle, createBattle } from "../../engine/battle";
import { coreCardDefinition } from "../../engine/coreSet";
import type { Player, Unit } from "../../engine/types";

export const demos = {
  readiness:"Readiness · exhausted and waiting",
  deploy:"Deployment corridor",
  player:"Player placement",
  footprint:"Arena footprint",
  move:"Movement around cover",
  route:"Proposed route",
  attack:"Attack after Hold",
  lock:"Ranged lock",
  dense:"Dense · rear ranks",
};
export type Demo = keyof typeof demos;

function player(player:Player,id:string,number:string,x:number,y:number):Unit {
  const card=coreCardDefinition("core-"+number);
  if (card?.category!=="Player") throw Error("Invalid diagnostic Player");
  const {kind,attributes,abilities}=card.effect;
  return {player,id,x,y,kind,...attributes,maxDefence:attributes.defence,
    abilities:abilities.map(definition=>({definition,origin:"innate"}))};
}

// Recreate each opening from scratch. The App can edit and resolve an isolated
// demonstration using its ordinary Pixi input and confirmation paths.
export function tacticalDemo(id:Demo) {
  const b=createBattle();
  b.phase="combat";
  b.teamTurns={blue:1,red:1};
  b.setup.blue.committed=b.setup.red.committed=true;
  b.resources.blue.hand=[
    {id:"runner",definitionId:"core-001"},
    {id:"grid",definitionId:"core-018"},
    {id:"armour",definitionId:"core-021"},
    {id:"wall",definitionId:"core-016"},
    {id:"striker",definitionId:"core-003"},
  ];
  b.units=[
    player("blue","scout","001",2,4),player("blue","gun","003",3,4),
    player("blue","spent","004",1,6),player("blue","wing","001",5,6),
    {...player("blue","waiting","003",4,6),readyRound:2},
    player("red","far","004",3,1), player("red","flank","001",5,2),
    player("red","rear","003",0,0), player("red","guard","004",6,5),
  ];
  b.completed=["spent"];
  if(id==="dense"){
    b.units.push(player("blue","press","004",0,1),player("blue","lead","003",1,0),
      player("blue","cover","004",1,1),player("blue","forward","003",2,1),
      player("red","line","003",2,0),player("red","post","004",3,0),
      player("red","right","004",4,0),player("red","end","003",6,0));
    b.resources.blue.hand=b.resources.blue.hand.slice(0,1);
  }
  b.resources.red.hand=b.resources.red.hand.slice(0,10-b.units.filter(u=>u.player==="red").length);
  assertValidBattle(b);
  let draft:EditableDraft|null=null;
  if(id==="move" || id==="route"){
    draft=advanceActivation(b,null,{type:"select",unitId:"scout"});
    if(id==="route") draft=advanceActivation(b,draft,{type:"move",target:{x:4,y:1}});
  } else if(id==="attack" || id==="lock" || id==="dense"){
    draft=advanceActivation(b,null,{type:"select",unitId:id==="dense"?"lead":"gun"});
    draft=advanceActivation(b,draft,id==="lock"?{type:"attack",unitId:"far"}:{type:"hold"});
  }
  const card=id==="deploy"?{cardId:"runner"}:id==="player"?{cardId:"runner",target:{x:3,y:6}}
    :id==="footprint"?{cardId:"grid",target:{x:4,y:0}}:undefined;
  return {battle:b,draft,card};
}
