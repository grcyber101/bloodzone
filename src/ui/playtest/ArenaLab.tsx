import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { coreCardDefinition } from "../../engine/coreSet";
import { palette } from "../../engine/emblem";
import { brandLogo } from "../brand";
import { deadline } from "../assetPool";
import { Standby, useScene } from "../SceneReady";
import { useRosterHand } from "../draft/useRosterHand";
import { EmblemImage } from "../emblems/EmblemImage";
import { createEmblemRenderer } from "../emblems/renderEmblem";
import { fixtures, handFor, score, sides, type Frame } from "./arenaModel";
import { mountPit } from "./arenaPit";
import "./arenaLab.css";

const art = import.meta.env.BASE_URL+"assets/ca7/";
const renderer = createEmblemRenderer();
type Team = typeof sides[number];

function Lettering({text,coach=false}:{text:string;coach?:boolean}) {
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const node=ref.current!;
    const ink=node.firstElementChild as HTMLElement;
    function fit(){
      let low=6, high=Math.floor(node.clientHeight*(coach ? .9 : 1));
      while(low<high) {
        const size=Math.ceil((low+high)/2);
        ink.style.fontSize=size+"px";
        if(ink.scrollWidth>node.clientWidth || ink.offsetHeight>node.clientHeight) high=size-1;
        else low=size;
      }
      ink.style.fontSize=low+"px";
    }
    fit();
    const observer=new ResizeObserver(fit);
    observer.observe(node);
    return ()=>observer.disconnect();
  },[text,coach]);
  return <div className={coach?"lab-coach":"lab-club"} ref={ref}><span dir="auto">{text}</span></div>;
}

function Territory({team,side,ready,fail}:{team:Team;side:string;ready:(ok:boolean)=>void;fail:()=>void}){
  return <div className={"lab-side "+side} style={{"--team":palette[team.logo.primary],"--trim":palette[team.logo.secondary]} as CSSProperties}>
    <div className="lab-mark"><EmblemImage value={team.logo} renderer={renderer} fitInk size={320} onReady={ready} onError={fail}/></div>
    <div className="lab-identity"><Lettering text={team.name}/><Lettering text={"Coach: "+team.coach} coach/></div>
  </div>;
}

function Actions({count}:{count:number}){
  return <div className="lab-actions" aria-label={count+" Actions"}>Actions
    <span>{Array.from({length:5},(_,i)=><i data-lit={i<count} key={i}/>)}</span>
  </div>;
}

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
      <div className="lab-composition">
        <div className="lab-panorama"><div><img src={art+"arena-lab/stadium.webp"} alt=""/><img src={brandLogo} alt=""/></div></div>
        <header className="lab-score">
          <Territory side="home" team={home} ready={setTop} fail={fail}/>
          <Territory side="away" team={away} ready={setBottom} fail={fail}/>
          <img src={brandLogo} alt="Bloodzone"/>
          <div className="lab-count" aria-label="Active Players">{score(frame,"home")} – {score(frame,"away")}</div>
        </header>
        <div className="lab-rival">
          <span>Opponent</span>
          <div aria-label={frame.backs+" cards face down"}>{Array.from({length:frame.backs},(_,i)=>{
            const offset=i-(frame.backs-1)/2;
            const x=offset*Math.min(7,29/Math.max(1,frame.backs-1));
            return <img key={i} src={art+"card-back.webp"} alt="" style={{transform:"translate(-50%,-50%) translate("+x+"cqw,"+(x*x*.007)+"cqw) rotate("+x*.8+"deg)"}}/>;
          })}</div>
          <Actions count={frame.opponent}/>
        </div>
        <div className="lab-pit" ref={host} role="img" aria-label={"7 × 7. B3 barricade, F5 block. "+frame.units.map(u=>[u.cell,u.side,u.name,u.attack+" Attack",u.defence+" Defence"].join(" ")).join(". ")}/>
        <div className="lab-turn">
          <button type="button" aria-label="Menu" onClick={menu}><span>☰</span></button>
          <Actions count={frame.actions}/>
          <strong>{frame.turn?"Your turn":"Opponent’s turn"}</strong>
          <button className="bz-control arcade primary" type="button" disabled={!frame.turn} aria-disabled="true" title="Visual preview only"><span>{frame.pending ? "Confirm" : "End Turn »"}</span></button>
        </div>
        {handZone}
      </div>
    </main>
  </>;
}

const presets = [
  ["Rivalry","neon-saints","bad-company"],["Similar colours","bad-company","public-enemy"],
  ["Long names",sides.at(-2)!.name,sides.at(-1)!.name],["Complex logos","heavy-industry","iron-borough"]
];
const index=(id:string)=>sides.findIndex(s=>("id" in s ? s.id : s.name)===id);
export default function ArenaLab(){
  const [scene,choose]=useState(0);
  const [home,left]=useState(index("neon-saints")), [away,right]=useState(index("bad-company"));
  const [attempt,reset]=useState(0);
  const lab=useRef<HTMLDivElement>(null);
  const controls=useRef<HTMLElement>(null);
  const show=()=>{lab.current!.scrollTop=0;};
  return <div className="arena-review" ref={lab}>
    <div className="arena-monitor">
      <Venue key={[scene,home,away,attempt].join("-")} frame={fixtures[scene]} home={sides[home]} away={sides[away]}
        retry={()=>reset(a=>a+1)} menu={()=>{controls.current!.scrollIntoView();controls.current!.querySelector("select")?.focus();}}/>
    </div>
    <aside ref={controls}>
      <h1>Live Arena Lab</h1>
      <p>Visual preview only. Hold a card and slide across the hand to inspect it.</p>
      <label>Scene<select value={scene} onChange={e=>choose(+e.target.value)}>{fixtures.map((f,i)=><option key={i} value={i}>{f.name}</option>)}</select></label>
      {[home,away].map((value,i)=><label key={i}>{i?"Away":"Home"}<select value={value} onChange={e=>(i?right:left)(+e.target.value)}>
        {sides.map((s,j)=><option key={j} value={j}>{s.name}</option>)}</select></label>)}
      <div className="lab-row">{presets.map(([name,a,b])=><button key={name} onClick={()=>{left(index(a));right(index(b));}}>{name}</button>)}</div>
      <button onClick={show}>View arena</button>
      <a href={import.meta.env.BASE_URL}>Main Menu</a>
    </aside>
  </div>;
}
