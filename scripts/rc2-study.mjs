// Node 24. Each worker holds one isolated, in-memory engine. Never read browser saves.
import {Worker,isMainThread,workerData} from 'node:worker_threads';
import {createServer} from 'vite';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [folder,selection='core,campaign,pro',count='4',offset='0']=process.argv.slice(2);
const seeds=[7781,39143,84217,192013,550231,712807,831023,945187,1033891,1230103];
if(isMainThread){
  mkdirSync(folder,{recursive:true});
  const tasks=seeds.slice(+offset,+offset + +count).flatMap(seed=>selection.split(',').map(mode=>({seed,mode})));
  async function next(){
    while(tasks.length){
      const task=tasks.shift();
      await new Promise((ok,fail)=>{
        const w=new Worker(new URL(import.meta.url),{argv:[folder],workerData:task});
        w.on('error',fail).on('exit',n=>n?fail(new Error('study failed')):ok());
      });
    }
  }
  await Promise.all(Array.from({length:Number(process.env.JOBS||4)},next));
}else{
  const {seed,mode}=workerData;
  const server=await createServer({configFile:false,logLevel:'error',server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true},appType:'custom'});
  try{
    const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
    const {scheduledMatches}=await load('simulation/experiments');
    const {simulateMatch}=await load('simulation/match');
    const ai=await load('engine/ai');
    const {draftRoster,qualifyingProfile,createAICoachProfile}=await load('engine/aiCoach');
    const {franchises}=await load('engine/franchises');
    const {matchRoster}=await load('engine/franchiseRosters');
    const {ACTIONS}=await load('engine/cardDefinitions');
    const {CORE_SET}=await load('engine/coreSet');
    const styles=['Aggressive','Defensive','Tactical','Balanced'];
    function random(key){
      let x=seed;
      for(const c of key)x=Math.imul(x^c.charCodeAt(0),16777619);
      return ()=>{
        x=(x+0x6d2b79f5)|0;
        let z=Math.imul(x^(x>>>15),x|1);
        z^=z+Math.imul(z^(z>>>7),z|61);
        return ((z^(z>>>14))>>>0)/4294967296;
      };
    }
    const profile=(level,i,draft=level)=>({playingStyle:styles[i%4],draftingIntelligence:draft,tacticalIntelligence:level});
    const entrant=(profile,k)=>({profile,roster:draftRoster(profile,{offers:random(k+'o'),selections:random(k+'s')})});
    const rows=[],cards={},zero=()=>0;
    for(const c of CORE_SET)cards[c.id]={name:c.name,copies:0,played:0,opening:0,survivors:0,damage:0,kos:0,won:0,eligible:0};
    function play(plan,tag,step=0){
      let end;
      const spy={playAISetup:ai.playAISetup,playAIMatchTurn(...args){
        const res=ai.playAIMatchTurn(...args);
        end=res.state;
        for(const e of res.events)if(e.kind==='damage'&&e.damage?.actual){
          const row=cards[e.damage.source.kind];
          if(row){row.damage+=e.damage.actual;row.kos+=Number(!!e.damage.knockout)}
        }
        return res;
      }};
      const m=simulateMatch({...plan,maxTurns:60,traceResources:mode==='pro'},zero,{a:spy,b:spy});
      for(const u of end?.units??[])cards[u.kind].survivors++;
      for(const team of ['blue','red']){
        const t=m.teams[team];
        for(const id of [...t.used,...t.unused])cards[id].copies++;
        for(const id of t.used){cards[id].played++;cards[id].won+=Number(m.result===team)}
        for(const id of t.openingUsed)cards[id].opening++;
        for(const r of Object.values(m.recruitment?.[team]??{}))if(r.legalTurns)cards[r.definitionId].eligible++;
      }
      const seat=t=>t==='blue'?m.blue:(m.blue==='a'?'b':'a');
      const win=m.result==='blue'||m.result==='red'?seat(m.result):m.result;
      const opener=seat(m.first);
      const opened=t=>m.teams[t].openingUsed.map(id=>+id.slice(-3));
      const second=m.first==='blue'?'red':'blue';
      rows.push({tag,block:m.block,step,win,opener,blue:m.blue,turns:m.turns,hit:m.firstDamage?.turn,ko:m.firstElimination?.turn,
        f:opened(m.first),s:opened(second),spend:m.teams[m.first].openingSpent,reply:m.firstRound[1]?.spent,
        size:m.openingFormation.units.filter(u=>u.player===m.first).length,
        centre:m.openingFormation.units.some(u=>u.player===m.first&&u.x===3)});
      return win;
    }
    if(mode==='campaign'||mode==='draft'){
      for(const skill of (mode==='campaign'?[20,50,75,95]:[20,50,95]))for(let i=0;i<12;i++){
        const k='career/'+i;
        const a=entrant(profile(mode==='draft'?75:skill,i,skill),k);
        let losses=0,wins=0;
        for(let j=0;j<24&&wins<10&&losses<3;j++){
          const id=k+'/'+j;
          const b=entrant((qualifyingProfile??createAICoachProfile)(wins,random(id+'p')),id);
          const win=play({blue:'a',first:random(id+'i')()<.5?'blue':'red',coaches:{a,b},block:i,group:mode},skill,wins);
          if(win==='a')wins++;
          if(win==='b')losses++;
        }
      }
    }else if(mode==='pro'||mode==='registered'){
      for(const {id,initialTier:t} of franchises)for(let i=0;i<3;i++){
        const k='pro/'+i;
        const a=entrant(profile(55,i),k);
        const registered=mode==='registered';
        if(registered){
          // Replace a non-anchor pick with a single Elite, rotating the five signings.
          a.roster=[...a.roster.slice(0,-1),'core-0'+(11+(i+seeds.indexOf(seed))%5)];
        }
        const b={roster:matchRoster(id,random(k+'r')),profile:registered
          ?createAICoachProfile([3,6,9][t-1],random(k+id+'profile'))
          :profile([25,50,80][t-1],i)};
        for(const blue of ['a','b'])for(const first of ['blue','red'])play({blue,first,coaches:{a,b},block:i,group:id},id,t);
      }
    }else{
      // Optional isolated compensation probes. Never saved.
      if(mode.startsWith('income'))ACTIONS.secondTeamFirstTurn=Number(mode.slice(6));
      const plans=scheduledMatches({experiment:'core',seed,first:'random',mirrored:true,matches:256},zero);
      for(const m of plans){
        const i=m.block,level=[20,50,75,95][i%4];
        for(const slot of ['a','b']){
          const old=m.coaches[slot];
          m.coaches[slot]=entrant({...old.profile,tacticalIntelligence:level,draftingIntelligence:level},'core/'+i+slot);
        }
        play(m,level);
      }
    }
    writeFileSync(join(folder,mode+'-'+seed+'.json'),JSON.stringify({seed,mode,rows,cards}));
    console.log(mode,seed,rows.length,rows.filter(r=>r.win===r.opener).length,'first wins');
  }finally{await server.close()}
}
