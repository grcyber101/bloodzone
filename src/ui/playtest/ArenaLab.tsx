import App from "../App";
import { demos,tacticalDemo,type Demo } from "./tacticalDemo";
import { coreRehearsal, coreRehearsals, type CoreRehearsal } from "./coreRehearsal";
import { useCallback, useEffect, useRef, useState } from "react";
import { coreCardDefinition } from "../../engine/coreSet";
import { ArenaFrame } from "../pixi/ArenaFrame";
import { deadline } from "../assetPool";
import { Standby, useScene } from "../SceneReady";
import { useRosterHand } from "../draft/useRosterHand";
import { fixtures, handFor, score, sides, type Frame } from "./arenaModel";
import { mountPit } from "./arenaPit";
import "./arenaLab.css";

type Team = typeof sides[number];

function Venue({frame,home,away,retry,menu}:{frame:Frame;home:Team;away:Team;retry:()=>void;menu:()=>void}){
  const hand=handFor(frame);
  const {standby,art:faces}=useScene("arenaLab",hand);
  const {handZone,setInspected}=useRosterHand(hand.map((id,i)=>({card:coreCardDefinition(id)!,position:i+1})),faces);
  const [top,setTop]=useState(false), [bottom,setBottom]=useState(false), [painted,setPainted]=useState(false);
  const [failed,setFailed]=useState(false);
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    void deadline(mountPit(host.current!,frame,signal)).then(()=>{
      if(!signal.aborted) setPainted(true);
    }).catch(()=>{if(!signal.aborted) setFailed(true);});
    return ()=>controller.abort();
  },[frame]);
  const ready=!standby && top && bottom && painted && !failed;
  const fail=useCallback(()=>setFailed(true),[]);
  return <>
    {!ready && (failed ? <Standby retry={retry}/> : standby || <Standby/>)}
    <main className="channel arena-proof" aria-label="Live Arena preview" data-ready={ready}
      onKeyDown={e=>{if(e.key==="Escape") setInspected(null);}}>
      <ArenaFrame home={{...home.logo,emblemId:"custom",name:home.name,coach:home.coach}}
        away={{...away.logo,emblemId:"custom",name:away.name,coach:away.coach}}
        frame={frame} scoreline={score(frame,"home")+" – "+score(frame,"away")}
        setTop={setTop} setBottom={setBottom} fail={fail} menu={menu} hand={handZone}
        pit={<div className="lab-pit" ref={host} role="img" aria-label={"7 × 7. B3 barricade, F5 block. "+frame.units.map(u=>[u.cell,u.side,u.name,u.attack+" Attack",u.defence+" Defence"].join(" ")).join(". ")}/>}/>
    </main>
  </>;
}

const presets = [
  ["Rivalry","neon-saints","bad-company"],["Similar colours","bad-company","public-enemy"],
  ["Long names",sides.at(-2)!.name,sides.at(-1)!.name],["Complex logos","heavy-industry","iron-borough"]
];
const index=(id:string)=>sides.findIndex(s=>("id" in s ? s.id : s.name)===id);
const isCoreTrial = (id:string): id is CoreRehearsal => Object.hasOwn(coreRehearsals,id);
export default function ArenaLab(){
  const requested=new URLSearchParams(location.search).get("tactic");
  const [scene,choose]=useState(requested && (Object.hasOwn(demos,requested) || isCoreTrial(requested))?requested:"0");
  const [current, setCurrent]=useState(true);
  const tactic=Object.hasOwn(demos,scene)?scene as Demo:undefined;
  const trial=isCoreTrial(scene)?scene:undefined;
  const position=trial?coreRehearsal(trial,current):tactic?tacticalDemo(tactic):undefined;
  const [home,left]=useState(index("neon-saints")), [away,right]=useState(index("bad-company"));
  const [attempt,reset]=useState(0);
  const [step,advance]=useState(0);
  const [reduced,reduce]=useState(false);
  const [muted,mute]=useState(false);
  const rehearsal=tactic && ["turns","ranks","kickoff","restored"].includes(tactic)
    ? {step,reduced,muted} : undefined;
  const lab=useRef<HTMLDivElement>(null);
  const controls=useRef<HTMLElement>(null);
  const show=()=>{lab.current!.scrollTop=0;};
  const replay=()=>{reset(a=>a+1);show();};
  const menu=()=>{controls.current!.scrollIntoView();controls.current!.querySelector("select")?.focus();};
  const identity=(index:number)=>({...sides[index].logo,emblemId:"custom" as const,name:sides[index].name,coach:sides[index].coach});
  return <div className="arena-review" ref={lab}>
    <div className="arena-monitor">
      {position ? <App key={[scene,home,away,attempt].join("-")} demo={{...position,rehearsal,home:identity(home),away:identity(away),menu,replay}}/>
        : <Venue key={[scene,home,away,attempt].join("-")} frame={fixtures[+scene]} home={sides[home]} away={sides[away]}
        retry={()=>reset(a=>a+1)} menu={menu}/>}
    </div>
    <aside ref={controls}>
      <h1>Live Arena Lab</h1>
      <p>{position?"Interactive rehearsal. No saves or rewards.":"Visual preview only. Hold a card and slide across the hand to inspect it."}</p>
      <label>Scene<select value={scene} onChange={e=>choose(e.target.value)}>
        {fixtures.map((f,i)=><option key={i} value={i}>{f.name}</option>)}
        <optgroup label="Core Set trials">{Object.entries(coreRehearsals).map(([id,{title}])=><option key={id} value={id}>{title}</option>)}</optgroup>
        <optgroup label="Tactical foundations">{Object.entries(demos).map(([id,title])=><option key={id} value={id}>{title}</option>)}</optgroup>
      </select></label>
      {trial && <>
        <div className="lab-row core-comparison" role="group" aria-label="Compare card rules">
          {[true,false].map(value=><button key={String(value)} aria-pressed={current===value}
            onClick={()=>{setCurrent(value);replay();}}>{value?"Live cards":"Previous cards"}</button>)}
        </div>
        <p aria-live="polite">{current ? coreRehearsals[trial].hint :
          "Same starting positions and conditions. Gill Brass, Bront and Luma Lag have their previous stats and no innate abilities."}</p>
      </>}
      {[home,away].map((value,i)=><label key={i}>{i?"Away":"Home"}<select value={value} onChange={e=>(i?right:left)(+e.target.value)}>
        {sides.map((s,j)=><option key={j} value={j}>{s.name}</option>)}</select></label>)}
      <div className="lab-row">{presets.map(([name,a,b])=><button key={name} onClick={()=>{left(index(a));right(index(b));}}>{name}</button>)}</div>
      {rehearsal && <div className="lab-row">
        <button onClick={()=>{show();advance(v=>v+1);}}>Advance turn</button>
        <button aria-pressed={muted} onClick={()=>mute(!muted)}>{muted?"Unmute":"Mute"}</button>
        <button aria-pressed={reduced} onClick={()=>reduce(!reduced)}>{reduced?"Use device motion":"Reduce motion"}</button>
      </div>}
      {position && <div className="lab-row"><button onClick={replay}>Reset rehearsal</button><button onClick={()=>right(home)}>Identical colours</button></div>}
      <button onClick={show}>View arena</button>
      <a href={import.meta.env.BASE_URL}>Main Menu</a>
    </aside>
  </div>;
}
