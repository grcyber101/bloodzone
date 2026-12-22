// Offline J.5 contact book. Set AUDIT and BASELINE to absolute external directories.
// Requires sharp via NODE_PATH. The source viewport PNGs remain untouched.
const fs = require("node:fs"), path = require("node:path"), sharp = require("sharp");
const {createHash}=require("node:crypto");
sharp.concurrency(2);
const root=process.env.AUDIT, baseline=process.env.BASELINE;
const old=JSON.parse(fs.readFileSync(path.join(baseline,"07-CAPTURE-MANIFEST.json")));
if(old.revision!=="baa5c71ec471653e4396e3ab4905b89c53a56295")throw Error("Wrong J.1 baseline");
const hash=file=>createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const out=f=>path.join(root,f);
const save=(f,s)=>fs.writeFileSync(out(f),s);
const full="03-FULL-SCREENSHOTS", art="05-ARTWORK-INVENTORY", ui="04-UI-INVENTORY", sheets="02-CONTACT-SHEETS";
const widths=[390,320,360,430], records=[], links=[];
for (const d of [sheets,art,ui,"J1"])fs.mkdirSync(out(d),{recursive:true});
const notes={
 B01:"Live opening draw", B04:"Same four opening picks, later draws can differ",
 B16:"Final live draw, new ID",B17:"Live draft entering competition, new ID",
 G11:"Topic index replaces old scroll position",G12:"Revised help section, scroll offset differs",
 F08:"Settings overlay only",F09:"Guide overlay only",G13:"Recovery action only",
 G10:"Offer preview follows the actual pointer",A09:"Network delay injected",
};
function read(){
 for(const w of widths){
  const prefix=w===390?"":"responsive/"+w+"/";
  for(const f of fs.readdirSync(out(prefix+full)).filter(f=>f.endsWith(".png")).sort()){
    const name=f.slice(0,-4), id=name.split("-")[0], file=prefix+full+"/"+f;
    const metrics=prefix+ui+"/metrics/"+name+".json";
    const m=JSON.parse(fs.readFileSync(out(metrics)));
    const raw=fs.readFileSync(out(file));
    if(m.width*m.dpr!==raw.readUInt32BE(16)||m.height*m.dpr!==raw.readUInt32BE(20))throw Error(file);
    const initial=old.entries.find(e=>e.id===id);
    let original;
    if(w===390&&initial){
      const source=path.join(baseline,initial.file);
      if(hash(source)!==initial.sha256)throw Error(initial.file);
      original="J1/"+path.basename(source);
      fs.copyFileSync(source,out(original));
    }
    const note=notes[id]||(/^E0[2-6]$/.test(id)?"Animation seek, revised choreography":
      /^E(0[7-9]|1[1-5])$/.test(id)?"Same pack inventory, live offers can differ":
      initial?.fixture!==m.route?"Check fixture or route":"Matched fixture, motion phase may differ");
    records.push({id,name,w,file,metrics,fixture:m.route,viewport:[m.width,m.height],dpr:m.dpr,source:m.source,sha256:hash(out(file)),original,baselineFixture:initial?.fixture,note});
  }
 }
}
const get=id=>records.find(r=>r.id===id && r.w===390);
const ids=s=>s.split(" ").map(get).filter(Boolean);
const panel=r=>[r.file,r.id+"  "+r.name.slice(4).replaceAll("-"," ")];
const xml=t=>t.replaceAll("&","&amp;").replaceAll("<","&lt;");
async function sheet(file,title,items,cols,w,h){
 const stride=w+16, step=h+42, width=stride*cols+16,height=62+Math.ceil(items.length/cols)*step;
 const layers=[];
 let words='<rect width="100%" height="100%" fill="#130e19"/>';
 const text=(x,y,label,size,color="#fff5df")=>{words+='<text x="'+x+'" y="'+y+'" fill="'+color+'" font-family="Arial" font-weight="bold" font-size="'+size+'">'+xml(label)+'</text>'};
 text(16,36,title,24,"#ffda31");
 for(const [i,[src,label,rect]] of items.entries()){
   let image=sharp(out(src));
   if(rect)image=image.extract(rect);
   const left=16+i%cols*stride,top=56+Math.floor(i/cols)*step;
   layers.push({left,top,input:await image.resize(w,h,{fit:"contain",background:"#211b28"}).png().toBuffer()});
   text(left,top+h+22,label,Math.min(16,w*1.55/label.length),label.startsWith("J5")?"#ffda31":"#fff5df");
 }
 const base=Buffer.from('<svg width="'+width+'" height="'+height+'" xmlns="http://www.w3.org/2000/svg">'+words+'</svg>');
 await sharp(base).composite(layers).jpeg({quality:90,chromaSubsampling:"4:4:4"}).toFile(out(file));
 links.push([file,title]);
}
async function families(){
 const primary=records.filter(r=>r.w===390);
 await sheet(sheets+"/00-Journey.jpg","BLOODZONE   /   J.5     •     Integrated journey     /     review only",
  ids("A01 A10 A11 A12 B01 B02 B16 B04 B05 B08 C01 C02 C03 C04 C05 C06 C07 C08 C12 C14 C15 D01 D04 E01 E03 E05 E07 E11 E13 E15 D10 B09 B10 B12 A07 A06 A09 G01").map(panel),8,226,489);
 for(const [group,title] of Object.entries({A:"Menu and introduction",B:"Recruitment and stadium",C:"Signing and identity",D:"Franchises",E:"Trade Packs",F:"Match utilities only",G:"Support and recovery"})){
  const rows=primary.filter(r=>r.id[0]===group);
  await sheet(sheets+"/"+group+".jpg",group+"   /   "+title,rows.map(panel),Math.min(5,rows.length),300,649);
  const pairs=rows.filter(r=>r.original);
  for(let i=0;i<pairs.length;i+=6){
    const page=1+i/6;
    await sheet(sheets+"/"+group+"-compare-"+page+".jpg",group+"   /   "+title+"     •     J1 left, J5 right     /     "+page,
     pairs.slice(i,i+6).flatMap(r=>[[r.original,"J1    "+r.id],[r.file,"J5    "+r.id]]),4,315,682);
  }
 }
}
async function artwork(){
 const files=["menu/sky.webp","menu/stadium.webp","studio/arena-view.webp","studio/floor.webp","draft/tunnel.webp","draft/palace.webp","locker-room.avif","locker-primary.webp","locker-secondary.webp","franchise-ink.webp","draft/sleeve.webp","draft/seal.webp"];
 for(const f of files)fs.copyFileSync("public/assets/ca7/"+f,out(art+"/"+path.basename(f)));
 fs.copyFileSync("design/references/ca7/locker-j4e1/original.webp",out(art+"/prior.webp"));
 const plates=files.map(f=>[art+"/"+path.basename(f),f]);
 await sheet(art+"/layers.jpg","Source plates   /   raw layers, including colour masks",plates,4,360,560);
 await sheet(art+"/locker.jpg","Locker Room   /   source and personalised composite",[[art+"/prior.webp","J1 neutral"],[art+"/locker-room.avif","J5 neutral"],[get("D04").original,"J1   D04"],[get("D04").file,"J5   D04"]],4,360,780);
 await sheet(art+"/places.jpg","One universe   /   five locations",ids("A01 A10 B02 B05 D04").map(panel),5,335,725);
}
async function components(){
 const rows=["A01","B02","B04","B05","B08","C04","C07","C12","D01","D04","E01","E07","A07","G05"];
 const csv=["id,portraitWidth,component,x,y,width,height,fontSize"];
 for(const r of records){
  const {metrics}=JSON.parse(fs.readFileSync(out(r.metrics)));
  for(const e of metrics){
    if(!/bz-control|bz-masthead|draft-hand$|draft-peek |professional-record|showcase-mark|bz-dock|identity-print|studio-caption|bz-mark/.test(e.classes||""))continue;
    csv.push([r.id,r.w,e.classes,...e.xywh,e.px].join(","));
  }
 }
 save(ui+"/geometry.csv",csv.join("\n"));
 for(const [name,which,top,height] of [["Mastheads",rows.slice(1),0,256],["Docks and hands",rows.slice(1,12),1140,548],["Confirmation",["B05","B06","B07","D04","D08","D09","E07","E08","E09"],0,190]]){
  await sheet(ui+"/"+name+".jpg",name+"    /    detail only, see full frames",which.map(id=>[...panel(get(id)),{left:0,top,width:780,height}]),3,465,Math.round(height*465/780));
 }
 await sheet(ui+"/Inspection.jpg","Inspection   /   same source-relative language",ids("B03 D07 G10").map(panel),3,390,844);
}
async function responsive(){
  // J.1 repeated only six views at the smaller and larger sizes.
  for(const w of widths.slice(1)){
    const pairs=[];
    for(const [i,id] of ["A15","D01","D04","E01","E07","C08"].entries()){
      const e=old.entries.find(e=>e.id==="R"+w+"-"+(i+1));
      const source=path.join(baseline,e.file);
      if(hash(source)!==e.sha256)throw Error(e.file);
      const r=records.find(r=>r.w===w&&r.id===id);
      r.original="J1/"+path.basename(e.file);
      fs.copyFileSync(source,out(r.original));
      r.baselineFixture=e.fixture;
      r.note=i===3||i===4?"J1 showcase vs J5 severalPacks, different inventories and draws":i===5?"Same identity, different tab":"Same fixture, different capture timing";
      pairs.push([r.original,"J1    "+e.id],[r.file,"J5    "+id]);
    }
    await sheet(sheets+"/R"+w+".jpg","Responsive   /   "+w+" CSS px    •    J1 left, J5 right",pairs,4,278,600);
  }
  for(const r of records)if(!r.original)r.note="No direct J1 capture for this state and width";
}
async function motion(){
 for(const j of "ABCD"){
  const base="08-MOTION/"+j+"/", timeline=JSON.parse(fs.readFileSync(out(base+"timeline.json")));
  if(!timeline.some(e=>e.event==="Passed"))throw Error(j);
  const clips=[];
  for(const label of new Set(timeline.map(e=>e.phase))){
    const frames=timeline.filter(e=>e.file&&e.phase===label);
    if(frames.length<2||label==="Passed")continue;
    for(const f of [.1,.35,.6,.85]){
      const t=frames[Math.floor(f*frames.length)];
      clips.push([base+t.file,label+" "+(t.ms/1000).toFixed(1)+"s"]);
    }
  }
  await sheet(base+"steps.jpg","Journey "+j+"    /    sampled frames, elapsed seconds",clips,4,214,463);
 }
}
function book(){
 save("07-CAPTURE-MANIFEST.json",JSON.stringify({baseline:old.revision,source:"J.5 working tree on 0504717518c98a915374ea5d6cdb9751c72f9c27 with approved guide changes",entries:records},null,2));
 save("01-SCREEN-INDEX.md","# Primary captures\n\n"+records.filter(r=>r.w===390).map(r=>"- ["+r.name+"]("+r.file+") · "+r.fixture+" · "+r.note).join("\n")+"\n");
 const style='<style>body{background:#16121d;color:ivory;font:16px/1.5 system-ui;max-width:1300px;margin:auto;padding:14px}a,h1{color:#ffda36}nav{display:flex;flex-wrap:wrap;gap:10px;position:sticky;top:0;background:#16121d;padding:10px 0}select,button{font:inherit;padding:5px}div{display:flex;gap:8px;align-items:flex-start}figure{margin:0;max-width:49%}img{max-width:100%;max-height:78vh}article{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px}article img{width:100%;height:245px;object-fit:contain;background:#241d2c}section{display:none}</style>';
 const selector=widths.map(w=>'<option>'+w+'</option>').join("");
 save("index.html",'<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>BLOODZONE • J.5</title>'+style+
 '<h1>BLOODZONE / Integrated visual review</h1><a href="00-START-HERE.md">Guide</a> · <a href="09-VERIFICATION.md">44 checks</a> · <a href="06-TECHNICAL.md">Technical report</a> · <a href="10-OBSERVATIONS.md">Findings</a>'+
 '<nav><select id="widths" aria-label="Viewport">'+selector+'</select><select id="screens" aria-label="State">'+records.filter(r=>r.w===390).map(r=>'<option value="'+r.id+'">'+r.name+'</option>').join("")+'</select><button onclick="move(-1)">Previous</button><button onclick="move(1)">Next</button><a href="#sheets">Contact sheets</a></nav>'+
 '<p id="caption"></p><div id="pair"></div><h2 id="sheets">Contact sheets and motion sequences</h2><article>'+links.map(([file,title])=>'<a href="'+file+'"><img loading="lazy" src="'+file+'"><br>'+title+'</a>').join("")+'</article>'+
 '<script>const rows='+JSON.stringify(records)+';function show(){const r=rows.find(e=>e.id===screens.value&&e.w==widths.value);caption.textContent=r.fixture+" • "+r.viewport.join(" × ")+" @"+r.dpr+" • "+r.note;pair.innerHTML=[r.original,r.file].map((f,i)=>f?\'<figure><figcaption>\'+(i?"J.5":"J.1")+\'</figcaption><a href="\'+f+\'"><img src="\'+f+\'"></a></figure>\':"").join("")}function move(n){screens.selectedIndex=(screens.selectedIndex+n+screens.length)%screens.length;show();scrollTo(0,0)}widths.onchange=screens.onchange=show;show()</script>');
}
(async()=>{
 read();
 await families();await components();await artwork();await responsive();await motion();book();
 console.log(records.length,"frames,",records.filter(r=>r.original).length,"baseline comparisons");
})().catch(e=>{console.error(e);process.exitCode=1});
