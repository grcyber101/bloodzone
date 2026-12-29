import {readFileSync,readdirSync} from 'node:fs';
const dirs=process.argv.slice(2);
const pct=(a,b)=>(100*a/b).toFixed(1);
const rate=(g,f)=>pct(g.filter(f).length,g.length);
const mean=(g,f)=>(g.reduce((s,r)=>s+Number(f(r)),0)/g.length).toFixed(2);
const first=r=>r.win===r.opener;
const subject=r=>r.win==='a';
const report=(label,g)=>console.log(label,g.length,'first',rate(g,first),'A',rate(g,subject),'turns',mean(g,r=>r.turns),'draws/timeouts',...['draw','timeout'].map(w=>g.filter(r=>r.win===w).length));
for(const dir of dirs){
  const files=readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(readFileSync(dir+'/'+f)));
  console.log(dir);
  for(const [mode,set] of Object.entries(Object.groupBy(files,f=>f.mode))){
    const all=set.flatMap(f=>f.rows.map(r=>({...r,seed:f.seed})));
    report(mode,all);
    if(mode==='campaign'||mode==='draft'){
      for(const [tag,g] of Object.entries(Object.groupBy(all,r=>r.tag))){
        const runs=Object.values(Object.groupBy(g,r=>r.seed+'-'+r.block));
        const wins=runs.map(run=>run.filter(subject).length);
        const losses=runs.filter(run=>run.filter(r=>r.win==='b').length===3).map(run=>run.filter(subject).length);
        const q=wins.filter(n=>n===10).length;
        console.log(tag,q,'/',losses.length+q,pct(q,q+losses.length),'loss avg',mean(losses,n=>n),'early',rate(wins,n=>n<3),'bands',...[0,4,7].map((n,i)=>rate(g.filter(r=>r.step>=n&&r.step<[4,7,10][i]),subject)),'A first/second',...['a','b'].map(o=>rate(g.filter(r=>r.opener===o),subject)));
      }
    }else if(mode==='pro'||mode==='registered'){
      for(const [id,g] of Object.entries(Object.groupBy(all,r=>r.tag)))console.log(id,g[0].step,g.filter(r=>r.win==='b').length,g.length);
      for(const [t,g] of Object.entries(Object.groupBy(all,r=>r.step)))console.log('tier',t,g.filter(r=>r.win==='b').length,g.length);
      const cards={};
      for(const f of set)for(const {name,...stats} of Object.values(f.cards)){
        const entry=cards[name]??={};
        for(const [k,v] of Object.entries(stats))entry[k]=(entry[k]||0)+v;
      }
      console.log('card copies played opening survive damage KO win eligible (bench >=4)');
      for(const [name,c] of Object.entries(cards))console.log(name,...Object.values(c));
    }else {
      console.log('first hit and KO on T1',rate(all,r=>r.hit===1),rate(all,r=>r.ko===1),'reply spent',mean(all,r=>r.reply||0),'formation size',mean(all,r=>r.size));
      for(const [tag,g] of Object.entries(Object.groupBy(all,r=>r.tag)))report(tag,g);
      for(const id of [1,2,3,5,6,10,26]){
        const opening=all.filter(r=>r.f.includes(id));
        console.log('first opened',id,opening.length,rate(opening,first));
      }
    }
  }
}