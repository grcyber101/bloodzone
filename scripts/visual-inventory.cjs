// Offline packaging. Run from repo root with AUDIT pointing to the capture directory.
const fs=require("node:fs"),path=require("node:path"),sharp=require("sharp");
const root=process.env.AUDIT,rev=process.env.AUDIT_REV || require("node:child_process").execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
const out=(file,text)=>fs.writeFileSync(path.join(root,file),text);
const sheets="02-CONTACT-SHEETS",full="03-FULL-SCREENSHOTS",ui="04-UI-INVENTORY",art="05-ARTWORK-INVENTORY";
for(const dir of [sheets,art,ui+"/details"])fs.mkdirSync(path.join(root,dir),{recursive:true});
const records=fs.readdirSync(path.join(root,ui,"metrics")).sort().map(f=>require(path.join(root,ui,"metrics",f)));
const groups={A:"Front end and broadcast",B:"Draft and Qualifying",C:"Professional registration",D:"My Teams and Locker Room",E:"Trade Packs",F:"Live Arena and Results • unfinished / deferred",G:"Exceptions and overlays",R:"Responsive comparison"};
const slug=r=>r.name.match(/^R\d+-\d|^[A-G]\d+/)[0];
const title=r=>({D01:"Void Reapers",D02:"Iron Vipers",D03:"Midnight Raiders",D04:"Reapers locker",D05:"Vipers locker",D06:"Raiders locker",D10:"Empty slot",D11:"Draft in progress",D12:"Qualifying",D13:"Registration reserved",D14:"Legacy name",D15:"Zero packs",D16:"Match lock",D17:"Resume trade",F06:"Attack preview",G11:"Help · abilities",G12:"Help · progression",G15:"Overflow (v5)",G13:"Reward retry",G14:"Trade retry"}[slug(r)]||r.name.slice(slug(r).length+1).replace(/([a-z])([A-Z])/g,"$1 $2").replaceAll("-"," "));
const pic=r=>full+"/"+r.name+".png";
const notes={
 A:"CA.7C menu and CA.7D.1 intro accepted. Support screens recorded as implemented",
 B:"Recruitment, completion, Qualifying, Qualified and farewell accepted",
 C:"CA.7F.2–4 accepted at milestone level. Identity accepted for now",
 D:"CA.7G.1B and 2B accepted. Legacy record fields can be unavailable",
 E:"CA.7H.2 and 2R owner accepted, 8/8",
 F:"Unfinished and deferred. No visual approval",
 G:"Functional state only. No separate sign-off",R:"Viewport evidence only. No separate sign-off"
};
const status=id=>/^A0[67]/.test(id)?"Support UI, no separate sign-off":/^A0[89]/.test(id)?"CA.7D.2 accepted. Later CRT treatment captured as implemented":notes[id[0]];
const clean=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const label=(s,w,h,px)=>Buffer.from('<svg width="'+w+'" height="'+h+'" xmlns="http://www.w3.org/2000/svg"><text x="10" y="'+Math.round(h*.69)+'" font-family="Arial" font-size="'+px+'" font-weight="bold" fill="#f2f2f2">'+clean(s)+'</text></svg>');
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n));
const pages=[];
async function sheet(items,name,heading,cols,w,h,folder){
 const cell=w+24, row=h+50, width=cols*cell+24,height=66+Math.ceil(items.length/cols)*row;
 const layers=[{input:label(heading,width,55,26),left:12,top:0}];
 for(const [i,item] of items.entries()){
  const x=24+i%cols*cell,y=55+Math.floor(i/cols)*row;
  const {data,info}=await sharp(item.file).resize(w,h,{fit:"inside"}).png().toBuffer({resolveWithObject:true});
  layers.push({input:data,left:x+Math.floor((w-info.width)/2),top:y+Math.floor((h-info.height)/2)},
    {input:label(item.label,w+18,40,folder===art?15:18),left:x-7,top:y+h});
 }
 const file=folder+"/"+name+".png";
 await sharp({create:{width,height,channels:3,background:"#303136"}}).composite(layers).png().toFile(path.join(root,file));
 pages.push({file,heading,items:items.map(i=>i.label)});
}
const sections={A:[[1,2,3,4],[5,6,7],[8,9],[10,11,12],[13,14,15,16]],B:[[1,2,3,4],[15,5,14,13],[6,7,8,9],[10,11,12]],C:[[1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15]],D:[[1,2,3],[4,5,6],[7,8,9],[10,11,12],[13,14,18],[15,16,17]],E:[[1,2,3,4],[5,6,7],[8,9,16,10],[11,12,13],[14,15]],F:[[1,2,3],[4,5,6],[7,8,9],[10,11,12],[13,14,15]]};
async function screens(){
 for(const [group,heading] of Object.entries(groups)){
  const all=records.filter(r=>r.name[0]===group);
  let batches=sections[group]?.map(nums=>nums.map(i=>all.find(r=>Number(slug(r).slice(1))===i)).filter(Boolean))||chunks(all,4);
  if(group==="R")batches=[1,2,3,4,5,6].map(i=>all.filter(r=>slug(r).endsWith("-"+i)));
  const missing=all.filter(r=>!batches.flat().includes(r));batches.push(...chunks(missing,4));
  for(const [i,list] of batches.entries()){
   if(!list.length)continue;
   const key=group+"-"+(i+1);
   for(const r of list)r.sheet=key;
   await sheet(list.map(r=>({file:path.join(root,pic(r)),label:slug(r)+"  "+title(r)})),key,key+"   /   "+heading,list.length,390,844,sheets);
  }
 }
}
function family(f){
 if(f.includes("/emblems/"))return "Marks • CA.7F.4A.2 • C D F • four inks, aperture before frame, decoration behind, insignia on top";
 if(f.includes("/menu/"))return "Spaceport • CA.7C • A B • sky, traffic, stadium, rotating foreground";
 if(f.includes("/studio/"))return "Studio • CA.7D.1 / F.2 / F.5 • A B C • vista and floor, pose cutouts, crew";
 if(f.includes("/draft/"))return /seal|sleeve/.test(f)?"Wrapper • CA.7H.1 • E • independent seal and sleeve with live logo":"Recruitment and stadium • CA.7D • B C E • tunnel, cases, shaft, steam or palace over sky. Includes retired layers";
 if(f.includes("/arena/")||f.includes("/arena-"))return "Arena • CA.7E.1R • F • venue, surface, props and scoreboard layers. Includes alternatives";
 if(/locker|franchise-ink/.test(f))return "Franchise • CA.7G • D • recolourable graphic or locker with wall masks";
 if(/logo/.test(f))return "Branding • CA.7 • wordmark or older variant. Signal copy for interruptions";
 if(/broadcast|branding/.test(f))return "Earlier broadcasts and identity • retained environment, presenter or Elite illustration";
 return "Card rendering • CA.7B • B C D E F • illustration, frame, back or stat overlay";
}
async function artwork(){
 const files=fs.readdirSync("public",{recursive:true}).map(f=>"public/"+f.replaceAll("\\","/")).filter(f=>/\.(png|webp|svg|ttf)$/.test(f)).sort().concat(["src/ui/signal-logo.webp"]);
 const inventory=[],sets=new Map();
 for(const [i,file] of files.entries()){
  const font=file.endsWith(".ttf"),meta=font?{}:await sharp(file).metadata(),id="P"+String(i+1).padStart(3,"0");
  const used=records.filter(r=>r.assets.some(url=>url.split("?")[0]===file.replace(/^public/,"")||url.split("?")[0]==="/"+file)).map(slug);
  const group=font?"Typography • mainMenu.css • Shout / BloodzoneDisplay":family(file);
  inventory.push({id,file,bytes:fs.statSync(file).size,dimensions:font?"font":meta.width+"×"+meta.height,alpha:font?"–":meta.hasAlpha?"alpha":"opaque",group,requests:used});
  if(font)continue;
  if(!sets.has(group))sets.set(group,[]);
  sets.get(group).push({file,label:id+" "+file.split("/").at(-1)});
 }
 out(art+"/files.json",JSON.stringify(inventory,null,2));
 out(art+"/INDEX.md","# Source artwork\n\nNative file bytes and decoded dimensions. Alpha denotes channel presence, including masks. SVG sizes are intrinsic raster defaults. Raw plates are shown without game recolouring. Group letters indicate related scenes, not proof of visible use. The request lists in files.json include prefetch and previous navigation. Retained alternatives are included to avoid mistaking files on disk for current screen evidence.\n\n"+[...sets.keys(),"Typography • mainMenu.css • Shout / BloodzoneDisplay"].map(g=>"## "+g+"\n\nID | Path | Pixels | Bytes | Channel\n---|---|---|---:|---\n"+inventory.filter(a=>a.group===g).map(a=>[a.id,a.file,a.dimensions,a.bytes,a.alpha].join(" | ")).join("\n")).join("\n\n"));
 let i=0;
 for(const [g,assets] of sets)for(const list of chunks(assets,16))await sheet(list,"plates-"+(++i),g.split(" • ")[0]+"   /   source files "+i,4,280,220,art);
}

const samples=[
 ["A01","arcade primary","mainMenu.css","Primary • menu"],
 ["A01","studio-switch","mainMenu.css","Studio switch"],
 ["A15","arcade primary","mainMenu.css","Full slots • disabled"],
 ["A06","@Menu","teams/franchise.css","Support Menu"],
 ["A10","@Main menu","broadcast/performance.css","Studio Menu"],
 ["A10","studio-caption","broadcast/performance.css","Studio caption"],
 ["B02","draft-dock","draft/draftChannel.css","Draft count"],
 ["B02","draft-offer","draft/DraftCard.tsx","Recruitment card"],
 ["B03","draft-peek","draft/useRosterHand.tsx","Inspection"],
 ["B04","complete-enter","draft/draftCelebration.css","Completion action"],
 ["B05","h1","draft/roadToPrimeTime.css","Masthead"],
 ["B05","series-record","draft/seriesBroadcast.css","Progress tracks"],
 ["B05","complete-enter","draft/roadToPrimeTime.css","Match action"],
 ["B06","disband-team","draft/DraftSeriesOverview.tsx","Destructive warning"],
 ["B07","disband-team","draft/DraftSeriesOverview.tsx","Final confirmation"],
 ["C07","complete-enter","teams/trade.css","Confirm trade"],
 ["C08","mark-tabs","teams/identity.css","Component selectors"],
 ["C12","ink-tray","teams/identity.css","Colour controls"],
 ["C14","arcade primary","teams/TeamRegistration.tsx","Confirm registration"],
 ["D01","showcase-enter","teams/showcase.css","Locker entry"],
 ["D04","locker-actions","teams/locker.css","Secondary and primary"],
 ["D04","draft-hand-zone","draft/useRosterHand.tsx","Fanned roster"],
 ["D15","locker-actions","teams/TeamGallery.tsx","No packs"],
 ["E08","trade-warning","teams/trade.css","Decline consequence"],
 ["F03","match-scoreboard","pixi/MatchScoreboard.tsx","Scoreboard"],
 ["F07","game-menu","styles.css","Match overlay"],
 ["G03","exhibition-confirm","exhibition/Exhibition.tsx","Abandon confirmation"]];
async function details(){
 let md="# Interface specimen book\n\nAll bounds are x, y, width, height in CSS pixels at 390 × 844, measured after transforms. Crops are for comparison only. Background colour excludes pseudo-elements, artwork and gradient layers. Font values are computed on the selected container. See the per-screen metrics for child text and the listed sources under src/ui for layered effects.\n\n";
 const items=[];
 for(const [id,selector,source,name] of samples){
  const r=records.find(v=>slug(v)===id);
  const e=r.metrics.find(e=>selector.startsWith("@")?e.label===selector.slice(1)&&e.node==="button":e.node===selector||(" "+e.classes+" ").includes(" "+selector+" "));
  if(!e){console.warn("missing",id,selector);continue}
  const [x,y,w,h]=e.xywh,left=Math.max(0,Math.floor(2*x)-6),top=Math.max(0,Math.floor(2*y)-6);
  const file="details/"+id+"-"+items.length+".png";
  await sharp(path.join(root,pic(r))).extract({left,top,width:Math.min(780,Math.ceil(2*(x+w))+6)-left,height:Math.min(1688,Math.ceil(2*(y+h))+6)-top}).png().toFile(path.join(root,ui,file));
  items.push({file:path.join(root,ui,file),label:id+" "+name});
  md+="## "+id+" · "+name+"\n\n!["+name+"]("+file+")\n\n"+source+" · "+selector+" · "+e.xywh.join(", ")+"\n\n"+e.font+" · "+e.px+" / "+e.weight+" · text "+e.ink+" · fill "+e.fill+" · border "+e.border+"\n\n";
 }
 out(ui+"/INDEX.md",md);
 for(const [i,list] of chunks(items,9).entries())await sheet(list,"controls-"+(i+1),"Interface details   /   "+(i+1),3,390,230,ui);
 const rows=["Screen | Wordmark | Hand zone | First offer | First arcade action | First navigation button","---|---|---|---|---|---"];
 for(const r of records){
  const cell=fn=>r.metrics.find(fn)?.xywh.join(", ")||"–";
  rows.push([slug(r),cell(e=>e.image?.includes("logo.webp")),cell(e=>e.classes==="draft-hand-zone"),cell(e=>e.classes?.split(" ").includes("draft-offer")),cell(e=>e.classes?.split(" ").includes("arcade")),cell(e=>e.node==="button"&&/^(Back|Menu|Main menu|Game menu)$/i.test(e.label))].join(" | "));
 }
 out(ui+"/GEOMETRY.md","# Rendered bounds in CSS pixels\n\nX, Y, width, height. First matching DOM element. A dash indicates no matching element. Canvas internals and background images are outside this measurement.\n\n"+rows.join("\n"));
}
function index(){
 const hash=file=>require("node:crypto").createHash("sha256").update(fs.readFileSync(path.join(root,file))).digest("hex");
 const entries=records.map(r=>({id:slug(r),state:title(r),group:groups[r.name[0]],file:pic(r),sha256:hash(pic(r)),sheet:r.sheet,fixture:r.route,source:r.source,viewport:[r.width,r.height],dpr:r.dpr,status:status(slug(r)),metrics:ui+"/metrics/"+r.name+".json"}));
 if(new Set(entries.map(e=>e.id)).size!==entries.length||entries.some(e=>!e.sheet))throw Error("Missing or repeated ID");
 out("07-CAPTURE-MANIFEST.json",JSON.stringify({revision:rev,browser:"Chromium headless, touch, fresh storage, local Vite",entries,pages},null,2));
 let md="# Screen index\n\nAll source names relative to src/ui. Fixture names refer to playtest/progressionFixtures.ts. Read the capture notes for staged outcomes and temporary elements. Milestone acceptance does not imply individual screenshot approval.\n";
 for(const [key,name] of Object.entries(groups)){
  md+="\n## "+name+"\n\nID | State | Starting fixture | Source | PNG | Status\n---|---|---|---|---|---\n";
  for(const e of entries.filter(v=>v.id[0]===key))md+=[e.id,e.state,e.fixture,e.source,"["+path.basename(e.file)+"]("+e.file+")",e.status].join(" | ")+"\n";
 }
 out("01-SCREEN-INDEX.md",md);
 const gallery=pages.map(({file,heading,items})=>'<section><h2><a href="'+file+'">'+heading+'</a></h2><a href="'+file+'"><img loading="lazy" src="'+file+'"></a><p>'+items.map(s=>{const e=entries.find(v=>s.startsWith(v.id+" "));return e?'<a href="'+e.file+'">'+clean(s)+'</a>':clean(s)}).join(" · ")+"</p></section>").join("");
 out("index.html",'<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BLOODZONE • Visual inventory</title><style>body{margin:3vw auto;padding:0 3vw;max-width:1200px;font:16px/1.5 system-ui;background:#17181b;color:#eee}img{max-width:100%}a{color:#efcf85}section{margin-bottom:4em}</style><h1>BLOODZONE / CA.7J.1</h1><p>'+entries.length+' captures · '+rev+' · Group F unfinished and deferred</p><a href="00-START-HERE.md">Method</a> · <a href="01-SCREEN-INDEX.md">Screen index</a> · <a href="06-TECHNICAL-OBSERVATIONS.md">Observations</a>'+gallery);
 console.log(entries.length,"screens",pages.length,"sheets");
}
(async()=>{await screens();await details();await artwork();index()})().catch(e=>{console.error(e);process.exitCode=1});
