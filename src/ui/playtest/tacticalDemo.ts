import { resolveAction } from "../../engine/resolve";
import { runtimeCardDefinition } from "../../engine/cardDefinitions";
import { advanceActivation, type EditableDraft } from "../../engine/activationPlan";
import { assertValidBattle, createBattle } from "../../engine/battle";
import { coreCardDefinition } from "../../engine/coreSet";
import type { Player, Unit } from "../../engine/types";

export const demos = {
  turns:"Turn handoff · mixed readiness",
  ranks:"Turn handoff · dense",
  kickoff:"Opening activation",
  restored:"Restored opponent turn",
  conditions:"Individual conditions",
  stacked:"Three conditions · rear ranks",
  influence:"Rook Raye · Inspire",
  absorption:"Shield · Counter",
  chain:"Aftershock · elimination",
  heal:"Medkit · Enrage",
  boost:"Firepower",
  apply:"Cryo Blast",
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
  if(id==="kickoff"){
    const deploy=(state:typeof b,y:number)=>resolveAction(state,{
      type:"play-card",cardId:state.resources[state.activeTeam].hand[0].id,target:{x:3,y},
    }).state;
    const red=resolveAction(deploy(b,6),{type:"commit-setup"}).state;
    return {battle:deploy(red,0),draft:null,card:undefined};
  }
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
  if(id==="dense" || id==="stacked" || id==="ranks"){
    b.units.push(player("blue","press","004",0,1),player("blue","lead","003",1,0),
      player("blue","cover","004",1,1),player("blue","forward","003",2,1),
      player("red","line","003",2,0),player("red","post","004",3,0),
      player("red","right","004",4,0),player("red","end","003",6,0));
    b.resources.blue.hand=b.resources.blue.hand.slice(0,1);
  }
  b.resources.red.hand=b.resources.red.hand.slice(0,10-b.units.filter(u=>u.player==="red").length);
  const [scout,gun,,wing,,far,flank,rear]=b.units;
  const conditions:NonNullable<Unit["statuses"]>=[
    {kind:"ensnared",expiresAfter:{team:"red",teamTurn:2}},
    {kind:"freeze",expiresAfter:{team:"red",teamTurn:2}},
    {kind:"shield"},
  ];
  if(["turns","ranks","restored"].includes(id)){
    far.statuses=[conditions[1],conditions[2]];
    flank.statuses=[conditions[0]];
    scout.statuses=[{kind:"ensnared",expiresAfter:{team:"blue",teamTurn:2}}];
    gun.statuses=[conditions[2]];
    b.resources.red.actions=4;
    if(id==="restored") b.activeTeam="red";
  }
  if(id==="conditions") {
    far.statuses=[conditions[0]];
    flank.statuses=[conditions[1]];
    rear.statuses=[conditions[2]];
  }
  if(id==="stacked"){
    for(const unit of b.units.filter(u=>u.y<2)){
      unit.statuses=conditions.map(status=>status.kind==="shield"?status:{...status,expiresAfter:{team:unit.player,teamTurn:2}});
    }
    b.units.find(u=>u.id==="lead")!.statuses=[conditions[2],{kind:"ensnared",expiresAfter:{team:"blue",teamTurn:2}}];
  }
  if(id==="influence") b.units[1]=player("blue",gun.id,"008",3,4);
  if(id==="absorption" || id==="chain"){
    const def=runtimeCardDefinition(id==="chain"?"gunner":"enforcer","mechanics");
    if(def?.effect.type!=="deploy") throw Error("Missing mechanics fixture");
    const ability=def.effect.abilities?.[0];
    if(!ability) throw Error("Missing reactive ability");
    far.abilities=[{definition:ability,origin:"granted",sourceId:far.id}];
    if(id==="absorption") far.statuses=[conditions[2]];
    else {
      far.defence=3;
      scout.y=1;
      wing.x=4;
      wing.y=1;
    }
  }
  if(id==="heal"){
    b.units[0]={...player("blue",scout.id,"009",2,4),defence:12};
  }
  const special=id==="heal"?"024":id==="boost"?"022":id==="apply"?"025":undefined;
  if(special) b.resources.blue.hand[2]={id:"special",definitionId:("core-"+special) as "core-024"|"core-022"|"core-025"};
  assertValidBattle(b);
  let draft:EditableDraft|null=null;
  if(id==="move" || id==="route"){
    draft=advanceActivation(b,null,{type:"select",unitId:"scout"});
    if(id==="route") draft=advanceActivation(b,draft,{type:"move",target:{x:4,y:1}});
  } else if(id==="influence") draft=advanceActivation(b,null,{type:"select",unitId:"gun"});
  else if(["attack","lock","dense","stacked","absorption","chain"].includes(id)){
    draft=advanceActivation(b,null,{type:"select",unitId:id==="dense"||id==="stacked"?"lead":"gun"});
    draft=advanceActivation(b,draft,["lock","absorption","chain"].includes(id)?{type:"attack",unitId:"far"}:{type:"hold"});
  }
  const card=special?{cardId:"special",target:id==="apply"?{x:3,y:1}:{x:2,y:4}}:id==="deploy"?{cardId:"runner"}:id==="player"?{cardId:"runner",target:{x:3,y:6}}
    :id==="footprint"?{cardId:"grid",target:{x:4,y:0}}:undefined;
  return {battle:b,draft,card};
}
