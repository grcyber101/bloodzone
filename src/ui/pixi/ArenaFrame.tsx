import { observeVisibility, scenePaused } from "../sceneVisibility";
import { useLayoutEffect,useRef,useEffect,type CSSProperties,type ReactNode } from "react";
import { brandLogo } from "../brand";
import { EmblemImage } from "../emblems/EmblemImage";
import { createEmblemRenderer } from "../emblems/renderEmblem";
import { TeamEmblem } from "../teams/FranchiseIdentity";
import { identityColour, emblemOf, type CustomIdentity } from "../../engine/professionalTeam";
import { validEmblem } from "../../engine/emblem";
import type { HeaderIdentity } from "./MatchScoreboard";
import type { SceneMatch } from "./model";
import "./arenaFrame.css";

const art = import.meta.env.BASE_URL+"assets/ca7/";
const renderer = createEmblemRenderer();
type Team = HeaderIdentity;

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
    document.fonts.addEventListener("loadingdone",fit);
    return ()=>{observer.disconnect();document.fonts.removeEventListener("loadingdone",fit);};
  },[text,coach]);
  return <div className={coach?"lab-coach":"lab-club"} ref={ref}><span dir="auto">{text}</span></div>;
}

function Territory({team,side,ready,fail}:{team:Team;side:string;ready:(ok:boolean)=>void;fail:()=>void}){
  const logo=team.emblemId==="custom" && emblemOf(team as CustomIdentity);
  const custom=logo && validEmblem(logo);
  const left=side==="home";
  useEffect(()=>{if(!custom) ready(true)},[custom,ready]);
  return <div className={"lab-side "+side} style={{"--team":identityColour(team,"primary")?.hex ?? (left?"#00c6bf":"#ff2656"),"--trim":identityColour(team,"secondary")?.hex ?? "#fff1d0"} as CSSProperties}>
    <div className="lab-mark">{custom ? <EmblemImage value={logo} renderer={renderer} fitInk size={320} onReady={ready} onError={fail}/> : team.emblemId && team.emblemId!=="custom" ? <TeamEmblem emblemId={team.emblemId}/> : <img src={art+"arena/"+(left?"viper":"reaper")+".webp"} alt=""/>}</div>
    <div className="lab-identity"><Lettering text={team.name?.trim()||team.abbreviation||(left?"Cyan":"Magenta")}/><Lettering text={team.coach?"Coach: "+team.coach:team.role||"Coach"} coach/></div>
  </div>;
}

function Actions({count}:{count:number}){
  return <div className="lab-actions" data-many={count>5} aria-label={count+" Actions"}>Actions{count>5?" "+count:""}
    <span>{Array.from({length:Math.max(5,count)},(_,i)=><i data-lit={i<count} key={i}/>)}</span>
  </div>;
}


type Display = { actions:number; opponent:number; backs:number; turn:boolean; pending?:boolean };
export function ArenaFrame({home,away,frame,scoreline,setTop,setBottom,fail,menu,pit,hand,live}:{
  home:Team; away:Team; frame:Display; scoreline:string; setTop:(value:boolean)=>void; setBottom:(value:boolean)=>void;
  fail:()=>void; menu:()=>void; pit:ReactNode; hand:ReactNode; live?:SceneMatch;
}){
  const frameRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const sync=()=>frameRef.current?.classList.toggle("off-air",scenePaused());
    sync();
    return observeVisibility(sync);
  },[]);
  const outcome=live?.winner && (live.manual ? (live.winner==="draw"?"Draw":live.winner==="blue"?"Cyan wins":"Magenta wins")
    :live.winner==="draw"?"Draw":live.viewer===live.winner?"Victory":"Defeat");
  const label=live?.turnControl.label ?? (frame.pending?"Confirm":"End Turn");
  const ownership=live?.winner?"Final":live?.handover?"Pass device":live?.phase==="setup"?"Opening setup":
    frame.turn?live?.activationTag??"Your turn":"Opponent’s turn";
  const cycle=live?.cycleFighter;
  const cancel=live?.selectedUnit && !live.turnControl.disabled && !live.resolving && !live.winner && !live.handover
    ? live.onDismiss : undefined;
  return (
      <div ref={frameRef} className="lab-composition" data-roar={outcome?"final":live?.event?.kind}>
        <div className="lab-panorama"><div><img src={art+"arena-lab/stadium.webp"} alt=""/><img className="stadium-wordmark" src={brandLogo} alt=""/>
          {live && <aside aria-hidden="true" className="pit-gallery">{[-1,1].map(sign=>
            <div key={sign} style={{transform:"scaleX("+sign+")"}}>{Array.from({length:23},(_,i)=>
              <i key={i} style={{left:(i*1.37)+"%",top:(54+i*.47+(i%3)*1.25)+"%","--fan-offset":(-i*1.137)+"s","--cheer-offset":(i%5)*26+"ms"} as CSSProperties}/>)}</div>
          )}</aside>}</div></div>
        <header className="lab-score">
          <Territory side="home" team={home} ready={setTop} fail={fail}/>
          <Territory side="away" team={away} ready={setBottom} fail={fail}/>
          <img src={brandLogo} alt="Bloodzone"/>
          <div className="lab-count" data-wide={scoreline.length>5} aria-label={"Active Players "+scoreline}>{scoreline}</div>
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
        {pit}
        {outcome && <div className="pit-finish" data-result={outcome} role="status"
          onPointerDown={e=>e.currentTarget.getAnimations({subtree:true}).forEach(a=>a.finish())}>
          <div><strong>{outcome}</strong>{live?.receipt && <span>{live.receipt}</span>}</div>
        </div>}
        <div className="lab-turn" data-editing={cancel && (live?.controls.length === 2 ? "multi" : cycle ? "cycle" : "player")}>
          <button type="button" aria-label={live?"Game menu":"Menu"} aria-haspopup={live?"dialog":undefined} onClick={menu}><span>☰</span></button>
          <Actions count={frame.actions}/>
          {cancel && <button type="button" className="lab-edit" onClick={cancel}>Cancel</button>}
          {live?.controls.length ? live.controls.map(c=><button className="lab-edit" key={c.label} disabled={c.disabled} onClick={c.run}>{c.label}</button>)
            : cycle ? <button className="lab-cycle" aria-label={cycle.label} onClick={cycle.run}>{cancel ? live.activationTag : ownership}<small>{live.ready} ready ›</small></button>
            : !cancel && <strong>{ownership}</strong>}
          <button className="bz-control arcade primary" type="button" disabled={live?live.turnControl.disabled:!frame.turn} aria-disabled={live?undefined:true}
            key={label} onClick={live?.turnControl.run} data-long={label.length>10}><span>{label}{label==="End Turn"?" »":""}</span></button>
        </div>
        {hand}
        {live?.coachTip && !outcome && <div className="pit-tip">{live.coachTip}</div>}
      </div>
  );
}
