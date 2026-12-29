// Disposable profile. No fixtures or storage writes. Deliberately concede the field
// after the opening to reach a natural resolution against the live AI.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const dir=process.env.EVIDENCE;
fs.mkdirSync(dir,{recursive:true});
async function run(b) {
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(30000);
 const errors=[];
 p.on("pageerror",e=>{console.error(e);errors.push(e.message)});
 const portraits=new Set();
 p.on("response",res=>{
   const file=new URL(res.url()).pathname.match(/\/assets\/cards\/((?:runner|brawler|enforcer)(?:-league)?\.webp)$/);
   if(file && res.ok())portraits.add(file[1]);
 });
 const hit=name=>p.getByRole('button',{name}).first().tap();
 const shot=async name=>{await p.waitForTimeout(370);await p.screenshot({path:dir+'/'+name+'.png'});console.log(name)};
 const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("bloodzone.draft-series")));
 const ready=()=>p.locator('.pixi-host[data-renderer=ready]').waitFor();
 const first=()=>p.locator(".main-menu-modes button").first().tap();
 const access=p.locator('.pixi-access');
 const press=name=>access.getByRole('button',{name}).first().press('Enter');
 const toggle=()=>access.locator("summary").press("Enter");
 const client=await p.context().newCDPSession(p);
 const record=process.env.CAPTURE;
 const frames=[];
 if(record){
   client.on("Page.screencastFrame",({sessionId,data,metadata})=>{
     client.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
     const file="f"+frames.length+".jpg";
     fs.writeFileSync(dir+"/"+file,Buffer.from(data,"base64"));
     frames.push({file,time:metadata.timestamp});
   });
   await p.addInitScript(()=>{
     const connect=AudioNode.prototype.connect;
     AudioNode.prototype.connect=function(destination,...args){
       if(destination===this.context.destination){
         const sink=this.context.createMediaStreamDestination();
         connect.call(this,sink);
         window.sound=new MediaRecorder(sink.stream);
       }
       return connect.call(this,destination,...args);
     };
   });
 }
 async function resources(){
   await client.send("HeapProfiler.collectGarbage");
   console.log("MiB",(await client.send("Runtime.getHeapUsage")).usedSize/1048576,"canvases",await p.locator("canvas").count());
 }
 try {
 await p.goto(process.env.BASE||'http://127.0.0.1:5173/');
 await hit(/How to Play/i);await p.getByRole("button",{name:/^Menu$/i}).waitFor();await shot("guide");await hit(/^Menu$/i);
 if(process.env.FAST){
   await hit(/settings/i);
   await p.getByLabel("Animation speed").selectOption("fast");
   await hit(/^Menu$/i);
   assert.equal(await p.evaluate(()=>localStorage.getItem("bloodzone.playback-speed")),"fast");
 }
 await first();await p.locator(".studio-next").waitFor();await hit(/skip/i);
 for(let n=0;n<10;n++){
   const cards=p.locator(".draft-offer");
   await cards.first().waitFor();
   if(!n)await shot("draft");
   if(n===4){
     await p.locator('[data-hand-index="1"]').press("Enter");
     await p.locator(".draft-peek").waitFor();await shot("inspection");await p.keyboard.press("Escape");
     const previous=await save();await p.reload();await first();await cards.first().waitFor();assert.deepEqual(await save(),previous);
   }
   const cheap=p.getByRole("button",{name:/Draft .+Player, [12] Action/});
   await (await cheap.count()?cheap:cards).first().tap();await p.waitForTimeout(950);
 }
 await hit(/Begin Qualifying/i);await hit(/Next Match/i);await ready();await shot("setup");
 // The normal campaign must load the same approved paintings as the arena lab.
 assert.deepEqual([...portraits].sort(),["brawler-league.webp","enforcer-league.webp","runner-league.webp"]);
 const initial=await save();
 if(process.env.SOFTWARE)assert.equal(await p.locator('.pixi-host>canvas').getAttribute('data-backend'),'canvas');
 const lost=await p.locator(".pixi-host>canvas").evaluate(c=>{
   const ext=(c.getContext('webgl2')||c.getContext('webgl'))?.getExtension('WEBGL_lose_context');
   ext?.loseContext();return !!ext;
 });
 if(lost){await hit(/Retry/i);await ready();assert.deepEqual(await save(),initial);console.log("context recreated")}
 await toggle();
 const names=await access.locator("button").allTextContents();
 const starter=names.find(x=>/ · [12] Actions?$/.test(x))??names.find(x=>/ · \d Actions?$/.test(x));
 await press(new RegExp("^"+starter.split(" · ")[0]));
 await press(/legal card target/);await press(/^Confirm$/);
 async function startCapture(){
   await client.send("Page.startScreencast",{format:"jpeg",quality:86,everyNthFrame:2});
   await p.evaluate(()=>{window.audioStart=Date.now()/1000;window.recording=window.sound;window.recording.start()});
 }
 // A reload destroys the document and its MediaRecorder. Capture the resumed arena instead.
 if(record && !process.env.INTERRUPT) await startCapture();
 await press(/^Commit setup$/);await toggle();await access.locator("summary").blur();
 if(process.env.INTERRUPT){
   // Wait for the entire AI response to be durable, not for its animation to end.
   await p.waitForFunction(()=>{
     const s=JSON.parse(localStorage.getItem('bloodzone.draft-series'));
     return (s.resultId || s.arena?.battle.phase==="combat" && s.arena.battle.activeTeam==="blue") &&
       document.querySelector('.lab-turn .primary')?.textContent==="Resolving";
   });
   const committed=await save();
   await p.reload();await first();
   if(committed.resultId){
     assert.deepEqual(await save(),committed);
     await hit(/^Continue$/i);
     assert.equal((await save()).resultId,null);
     console.log("Terminal receipt recovered during playback");
     return;
   }
   await hit(/Resume Match/i);
   await ready();
   assert.deepEqual(await save(),committed);
   console.log("Opening recovered during playback");
   if(record){
     // Activate the newly mounted arena audio before attaching to its output.
     await p.keyboard.press("Shift");
     await startCapture();
   }
 }
 await p.waitForFunction(()=>document.querySelector('.lab-turn .primary')?.textContent.includes("End Turn")||document.querySelector('.pit-finish'));
 await shot("combat");await resources();
 await p.evaluate(()=>{
   window.framesRC=[];let last;
   requestAnimationFrame(function frame(t){if(last)window.framesRC.push(t-last);last=t;requestAnimationFrame(frame)});
 });
 for(let i=0;i<30;i++){
   await p.waitForFunction(()=>[...document.querySelectorAll('.pixi-access button')].some(el=>!el.disabled && /^(End Turn|Qualifying Result)$/i.test(el.textContent)));
   if(await p.locator('.pit-finish').count())break;
   await p.locator('.lab-turn .primary').tap();
 }
 await p.locator('.pit-finish').waitFor();await p.waitForTimeout(1280);await shot("finish");await resources();
 console.log(await p.evaluate(()=>{const a=window.framesRC.sort((a,b)=>a-b);return [a.length,a[Math.floor(a.length*.5)],a[Math.floor(a.length*.95)]]}));
 if(record){
   const [start,data]=await p.evaluate(()=>new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(new Error("No audio data from the arena recorder")),10000);
     window.recording.ondataavailable=e=>{
       const reader=new FileReader();
       reader.onload=()=>{clearTimeout(timeout);resolve([window.audioStart,reader.result.split(",")[1]])};
       reader.readAsDataURL(e.data);
     };
     window.recording.stop();
   }));
   await client.send("Page.stopScreencast");
   const sound=Buffer.from(data,"base64");
   assert(sound.length>1024,"Expected recorded match audio beyond the WebM header");
   fs.writeFileSync(dir+"/pit.webm",sound);
   fs.writeFileSync(dir+"/frames.txt",frames.map(({file,time},i)=>
     "file "+file+"\nduration "+Math.max(.001,(frames[i+1]?.time??time+.2)-time)).join("\n"));
   console.log("audio offset",start-frames[0].time);
 }
 const saved=await save();assert(saved.resultId);assert.equal(saved.series.history.length,1);
 assert.match(await p.locator('.pit-finish').innerText(),/qualifying/i);
 await p.locator('.lab-turn .primary').tap();await p.locator('.series-broadcast').waitFor();
 await p.reload();await first();await p.locator('.series-broadcast').waitFor();assert.deepEqual(await save(),saved);
 await hit(/^Continue$/i);await p.getByRole("button",{name:/Next Match/i}).waitFor();
 assert.equal((await save()).resultId,null);await shot("next");await resources();
 assert.deepEqual(errors,[]);
 } catch(e){console.log((await p.locator("body").innerText()).slice(0,340));await shot("problem");throw e}
}
chromium.launch({executablePath:process.env.CHROME_PATH,args:process.env.SOFTWARE ? ['--disable-webgl'] : []}).then(async b=>{try{await run(b)}finally{await b.close()}}).catch(e=>{console.error(e);process.exitCode=1});
