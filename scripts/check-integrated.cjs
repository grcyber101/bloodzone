// Local Vite only. Disposable browser contexts, no existing Coach profiles.
// AUDIT points outside Git. Each argument runs one journey with time-stamped frames.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.join(process.env.AUDIT, "08-MOTION");

async function check(browser, journey) {
  const dir = path.join(root, journey);
  fs.mkdirSync(dir, {recursive:true});
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(35000);
  const client = await page.context().newCDPSession(page);
  const timeline = [], start = Date.now();
  let phase, last = -1000, frames = 0;
  function record(event) { timeline.push({ms: Date.now()-start,phase,...event}); }
  function mark(name) { phase=name; record({event:name}); console.log(journey, name); }
  client.on("Page.screencastFrame", async ({sessionId,data,metadata})=>{
    await client.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
    if(!phase || Date.now()-last<180)return;
    last=Date.now();
    const file=String(++frames).padStart(4,"0")+".jpg";
    fs.writeFileSync(path.join(dir,file),Buffer.from(data,"base64"));
    record({file,stamp:metadata.timestamp});
  });
  await client.send("Page.startScreencast",{format:"jpeg",quality:84,maxWidth:430,maxHeight:844,everyNthFrame:2});
  await page.exposeFunction("reportCue", (time,delay,duration)=>record({time,delay,duration}));
  await page.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      window.reportCue(performance.now(), (args[0]||this.context.currentTime)-this.context.currentTime,this.buffer?.duration);
      return start.apply(this,args);
    };
  });
  const el=s=>page.locator(s).first(), wait=n=>page.waitForTimeout(n);
  const hit=name=>page.getByRole("button",{name:new RegExp(name,"i")}).first().tap();
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("bloodzone.draft-series")));
  const first=()=>el(".main-menu-modes button").tap();
  const locker=async()=>{await page.locator(".main-menu-team").tap();await el(".locker-actions").waitFor()};
  const fixture=async id=>{
    await page.goto("http://127.0.0.1:5173/");
    if(id){
      await page.evaluate(async id=>{
        const {buildProgressionFixture}=await import("/src/ui/playtest/progressionFixtures.ts");
        const {createDraftSeriesStorage}=await import("/src/ui/draft/draftSeriesStorage.ts");
        if(createDraftSeriesStorage(()=>localStorage).write(buildProgressionFixture(id),null).kind!=="saved")throw Error(id);
      },id);
      await page.reload();
    }
    await el(".main-menu").waitFor();
  };
  // Same final-removal technique as the thirdDefeat fixture. Preserve the actual drafted roster.
  async function stage(wins){
    const before=await saved();
    await page.evaluate(async wins=>{
      const {createDraftNightSession}=await import("/src/ui/draft/draftNightSession.ts");
      const {createDraftSeriesStorage}=await import("/src/ui/draft/draftSeriesStorage.ts");
      const {resolveAction}=await import("/src/engine/resolve.ts");
      const {cardDefinition}=await import("/src/engine/cardDefinitions.ts");
      const {finishCombat}=await import("/src/engine/effects.ts");
      const {playAISetup}=await import("/src/engine/ai.ts");
      let seed=73;
      const rng=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
      const session=createDraftNightSession(rng,createDraftSeriesStorage(()=>localStorage));
      session.open();
      for(let i=0;i<wins.length;i++){
        const {arena,profile}=session.openMatch({profile:rng,offers:rng,selections:rng});
        let prev=arena.battle;
        const play=prev.resources.blue.hand.filter(c=>cardDefinition(c).effect.type==="deploy").map(c=>resolveAction(prev,{type:"play-card",cardId:c.id,target:{x:3,y:prev.height-1}}))
          .find(r=>!r.error);
        if(!play)throw Error("No legal initial deployment in fixture");
        const locked=resolveAction(play.state,{type:"commit-setup"}).state;
        const revealed=playAISetup(locked,()=>"blue",profile).state;
        const end=finishCombat({...revealed,units:revealed.units.filter(u=>u.player===wins[i])});
        for(const next of [play.state,locked,revealed,end]){
          if(!session.commitBattle(arena,prev,next))throw Error("Fixture checkpoint");
          prev=next;
        }
        if(i<wins.length-1&&!session.acknowledgeResult(arena.matchId))throw Error("Fixture receipt");
      }
    },wins);
    assert.deepEqual((await saved()).series.roster,before.series.roster);
    await page.reload();await first();
  }
  async function broadcast(title){
    await el(".studio-next").waitFor();mark(title);
    await wait(3300);
    for(let i=0;i<20&&await el(".studio-next").count();i++){
      await el(".studio-next").evaluate(e=>e.click());
      await wait(300);
    }
    await el(".studio-finale").waitFor();mark(title+" finale");
  }
  async function trade(){
    await el(".trade-showcase button").first().tap();
    await el(".trade-target").waitFor();await wait(500);
    await el('[data-hand-index="3"]').press("Enter");
    await hit("^Trade$");await wait(550);mark("Exchange");await hit("^Confirm$");
    await el('[data-phase="review"]').waitFor();
  }
  try{
    if(journey==="A"){
      await fixture();mark("Menu");await first();await broadcast("Welcome");
      await el(".draft-offer").waitFor();mark("Recruitment");
      for(let i=0;i<10;i++){if(i===9)mark("Draft Complete");await el(".draft-offers button").tap();await wait(900)}
      await wait(3200);await hit("Begin Qualifying");await el(".series-broadcast").waitFor();
      mark("Qualifying");await wait(1000);await stage(Array(10).fill("blue"));
      await el('[data-tone="qualified"]').waitFor();mark("Qualified");await wait(4600);
      await hit("Register this team");await broadcast("Congratulations");
      await el(".trade-showcase button").waitFor();mark("Elite offers");await trade();
      mark("Brand");await el("input[name=teamName]").fill("星雲 Midnight Raiders");
      await hit("^Register team$");await wait(520);mark("Registered");await hit("Confirm Registration");
      await el('[data-registered=true]').waitFor();await wait(3800);
      const team=(await saved()).teams[0];
      assert.equal(team.name,"星雲 Midnight Raiders");assert.equal(team.roster.length,10);
      await hit("^Continue$");await el(".main-menu-team").waitFor();mark("Team menu");await wait(900);
      assert((await el(".main-menu-team").textContent()).includes(team.name));
      await locker();mark("Locker");await wait(2500);
      assert.equal(await el(".locker-stage h2").textContent(),team.name);
      assert.deepEqual((await saved()).teams[0],team);
    }
    if(journey==="B"){
      await fixture("severalPacks");await locker();mark("Locker");await wait(1500);
      const open=async()=>{await hit("Trade Packs");await hit("Open Trade Pack");await el(".trade-showcase button").waitFor()};
      mark("Foil");await open();mark("Offers");const offer=(await saved()).clubs[0].offer;
      await trade();mark("Complete");await wait(2300);await hit("Return to Team");await el(".locker").waitFor();
      assert.equal((await saved()).teams[0].roster[3],offer.cards[0]);
      await open();const pending=await saved();mark("Resume");
      await page.reload();await locker();await el(".locker-packs").tap();
      await el(".trade-showcase button").waitFor();assert.deepEqual(await saved(),pending);
      mark("Decline");await hit("Decline Transfer");await wait(550);await hit("Really decline");await wait(550);await hit("^Confirm$");
      await el(".locker").waitFor();const end=await saved();assert.equal(end.clubs[0].offer,null);
      assert.deepEqual(end.teams,pending.teams);assert.deepEqual(end.clubs[0].unopened,pending.clubs[0].unopened);
    }
    if(journey==="C"){
      await fixture("lastChance");await first();await el(".series-broadcast").waitFor();mark("Last chance");await wait(850);
      await stage(["red"]);await el('[data-tone="eliminated"]').waitFor();mark("Eliminated");await wait(2900);
      await hit("^Continue$");await broadcast("Farewell");await el(".main-menu").waitFor();
      mark("Vacant");assert.equal((await saved())?.series??null,null);
      assert.equal(await page.locator(".main-menu-team").count(),0);
      assert(await page.getByRole("button",{name:"Draft New Team"}).isEnabled());await wait(900);
    }
    if(journey==="D"){
      let blocked=true;
      await page.route("**/menu/sky.webp",async r=>{if(!blocked)return r.continue();await wait(1700);await r.abort()});
      mark("Standby");await fixtureWithoutMenu();mark("Lost");blocked=false;await hit("Retry");
      await hit("Settings");mark("Settings");await page.getByText("Mute all audio").tap();await wait(400);
      const muted=timeline.length;
      await page.setViewportSize({width:844,height:390});await el("#broadcast[open]").waitFor();mark("Rotate");await wait(800);
      await page.setViewportSize({width:390,height:844});await hit("^Menu$");await hit("How to Play");mark("Guide");
      await el("summary").press("Space");await page.locator("summary").last().press("Enter");await hit("^Menu$");
      await page.emulateMedia({reducedMotion:"reduce"});await first();await el(".studio-next").waitFor();await wait(1200);
      assert.equal(timeline.slice(muted).filter(t=>t.duration).length,0);
      await hit("Skip dialogue");await el(".draft-offers button").waitFor();
      await page.evaluate(()=>localStorage.setItem("bloodzone.draft-series","bad"));
      await page.reload();await first();await hit("Replace unreadable");await hit("Keep save");
      assert.equal(await page.evaluate(()=>localStorage.getItem("bloodzone.draft-series")),"bad");
      async function fixtureWithoutMenu(){await page.goto("http://127.0.0.1:5173/",{waitUntil:"domcontentloaded"});await el(".feed-standby").waitFor()}
    }
    mark("Passed");
  }finally{
    await client.send("Page.stopScreencast");
    fs.writeFileSync(path.join(dir,"timeline.json"),JSON.stringify(timeline,null,2));
    await page.context().close();
  }
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{for(const j of process.argv.length>2?process.argv.slice(2):["A","B","C","D"]){
   try{await check(b,j)}catch(e){console.error(j,e);process.exitCode=1}
 }}finally{await b.close()}
})();
