// Run on the same seeds before and after tuning. No browser or saves.
import {createServer} from 'vite';
import {writeFileSync} from 'node:fs';
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try {
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const {runExperiment}=await load('simulation/experiments');
  const {franchises}=await load('engine/franchises');
  const {franchiseRosters}=await load('engine/franchiseRosters');
  for(const seed of [7781,39143,84217]){
    const run=(id,options)=>{
      const {summary,series}=runExperiment({experiment:'core',first:'random',mirrored:true,seed,maxTurns:60,matches:24,...options});
      console.log(seed,id,summary.totals);
      writeFileSync(process.argv[2]+'/'+seed+'-'+id+'.json',JSON.stringify({summary,series}),{flag:"wx"});
    };
    for(const {id,initialTier:t} of franchises) run(id,{rosterB:franchiseRosters[id],profileA:{draftingIntelligence:55,tacticalIntelligence:55},profileB:{tacticalIntelligence:[25,50,80][t-1]}});
    run('core',{matches:192});
    run('series',{experiment:'series',mirrored:false,matches:240});
  }
}finally{await server.close()}
