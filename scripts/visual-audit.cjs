// Local Vite only. Fresh Chromium context per route. No persistent user profile.
const { chromium } = require("playwright-core");
const fs = require("node:fs"), path = require("node:path");
const root = process.env.AUDIT, base = "http://127.0.0.1:5173/";
// J.5 uses the original case IDs, fixtures and untouched viewport PNGs.
const review = Number(process.env.J5_WIDTH);
const heights = {320:568,360:640,390:844,430:932};
if (review && !heights[review]) throw Error("Unsupported J.5 viewport");
const output = review && review !== 390 ? path.join(root,"responsive",String(review)) : root;
const shots = path.join(output,"03-FULL-SCREENSHOTS"), data = path.join(output,"04-UI-INVENTORY","metrics");
for(const d of [shots,data]) fs.mkdirSync(d,{recursive:true});
const cases = {};
let p,b,route;
const el = s => p.locator(s).first(), wait = ms=>p.waitForTimeout(ms);
const hit = name=>p.getByRole("button",{name:new RegExp(name,"i")}).first().tap();
const go = async (id="fresh",width=390,height=844,extra="")=>{
  if(review){width=review;height=heights[width]}
  await p?.context().close();
  p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:review && review!==390 ? 1 : 2});
  p.setDefaultTimeout(review ? 25000 : 11500);
  route=id+(extra?' / '+extra:'');
  await p.goto(base);
  if(id!=="fresh"){
    await p.evaluate(async ({id,extra})=>{
      const m=await import("/src/ui/playtest/progressionFixtures.ts");
      const store=await import("/src/ui/draft/draftSeriesStorage.ts");
      const ex=await import("/src/ui/exhibition/exhibitionSession.ts");
      const save=m.buildProgressionFixture(id);
      const match=m.buildRewardExhibitionFixture(id,save);
      if(["blue","red","draw","combat"].includes(extra)){
        const {playCard,commitSetup}=await import("/src/engine/cards.ts");
        const {cardDefinition}=await import("/src/engine/cardDefinitions.ts");
        const {finishCombat}=await import("/src/engine/effects.ts");
        let state=match.battle;
        for(const player of ["blue","red"]){
          const unit=state.resources[player].hand.find(c=>cardDefinition(c).effect.type==="deploy");
          state=playCard(state,{cardId:unit.id,target:{x:3,y:player==="blue"?6:0}}).state;
          state=commitSetup(state,()=>"blue").state;
        }
        state.units=state.units.map(u=>({...u,y:u.player==="blue"?4:3}));
        match.battle=extra==="combat"?state:finishCombat({...state,units:state.units.filter(u=>u.player===extra)});
      }
      if(extra==="neutral"){const {prepareSeriesMatch,recordSeriesResult}=await import("/src/engine/draftSeries.ts");save.series=recordSeriesResult(prepareSeriesMatch(save.series,"draw",Date.now(),{offers:Math.random,selections:Math.random,profile:Math.random}),"draw",{phase:"complete",winner:"draw"},Date.now()+1)}
      if(extra==="receipt"||extra==="neutral")save.resultId=save.series.history.at(-1).id;
      if(extra==="invalid")localStorage.setItem(store.draftSeriesStorageKey,"{");
      else if(store.createDraftSeriesStorage(()=>localStorage).write(save,null).kind!=="saved")throw Error(id);
      if(match)localStorage.setItem(ex.exhibitionStorageKey,JSON.stringify({version:ex.exhibitionSaveVersion,match,rewardEligible:match.battle.phase==="complete"&&match.battle.winner==="blue"}));
    },{id,extra});
    await p.reload();
  }
  await el(".main-menu").waitFor();
};
async function snap(name,source,delay=700){
  await wait(delay);
  await capture(name, source, shots, data);
  // Optional recovery and inventory states stay mounted during secondary viewport checks.
  if(review===390 && process.env.J5_RESIZE){
    for(const width of [320,360,430]){
      const folder=path.join(root,"responsive",String(width));
      await p.setViewportSize({width,height:heights[width]});
      await wait(250);
      await capture(name,source,path.join(folder,"03-FULL-SCREENSHOTS"),path.join(folder,"04-UI-INVENTORY","metrics"));
    }
    await p.setViewportSize({width:390,height:844});
  }
}
async function capture(name,source,shots,data){
  for(const dir of [shots,data])fs.mkdirSync(dir,{recursive:true});
  const info=await p.evaluate(async ()=>{
    await document.fonts.ready;
    const metrics=[];
    for(const e of document.querySelectorAll("body *")){
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      if(!r.height||!r.width||s.visibility==="hidden"||r.bottom<0||r.top>innerHeight)continue;
      const row={node:e.localName,classes:e.getAttribute("class"),label:e.getAttribute("aria-label")||e.innerText?.trim().slice(0,64),
        xywh:[r.x,r.y,r.width,r.height].map(n=>+n.toFixed(1)),font:s.fontFamily,px:s.fontSize,weight:s.fontWeight,ink:s.color,fill:s.backgroundColor,border:s.borderTop,padding:s.padding,transform:s.transform};
      if(e.src)row.image=e.src.replace(location.origin,"");
      metrics.push(row);
    }
    return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,metrics,assets:performance.getEntriesByType("resource").map(x=>x.name.replace(location.origin,"")).filter(n=>/\.(webp|svg|png|ttf|avif)/.test(n))};
  });
  await p.screenshot({path:path.join(shots,name+".png"),timeout:25000});
  fs.writeFileSync(path.join(data,name+".json"),JSON.stringify({name,source,route,...info}));
  console.log(name);
}
const finale=async()=>{
  for(let i=0;i<18&&await el(".studio-next").count();i++){
    await el(".studio-next").evaluate(e=>e.click());await wait(270);
  }
  await el(".studio-finale").waitFor();
};
const menu="GameShell + broadcast/Spaceport", studio="broadcast/Performance", draft="draft/DraftNight", road="draft/DraftSeriesOverview", trade="teams/Recruitment", show="teams/Showcase", room="teams/TeamGallery", arena="App + pixi", foil="teams/FoilPack";
const campaign=async()=>{await el(".main-menu-modes button").tap()};
// Retain the old carousel reference captures only in its development fixture.
const showcase=async()=>{
  const fixture=route;
  await p.goto(base+"?dev=progression&fixture="+fixture);
  await hit("Load fixture");await hit("Replace development save");
  await el("main.showcase").waitFor();
  route=fixture+" / carousel diagnostic";
};
const locker=async(n=1)=>{await el('.main-menu-team[data-slot="'+n+'"]').tap();await el(".locker-actions").waitFor()};
const slot=async n=>{await hit("Slot "+n+" ·");await wait(550)};
const inspect=async(name,src)=>{
  const r=await el('[data-hand-index="9"], [data-hand-index="3"]').boundingBox();
  await p.mouse.move(r.x+r.width*.85,r.y+r.height*.55);await p.mouse.down();
  await el(".draft-peek").waitFor();await snap(name,src,380);await p.mouse.up();await wait(300);
};
cases.menu=async()=>{
  await go();
  for(const [i,guest] of ["assassin","star","robot","oracle"].entries()){
    await el('img[src$="/'+guest+'.webp"]').waitFor({timeout:22000});
    await snap("A0"+(i+1)+"-menu-"+guest,menu,1450);
  }
};
cases.support=async()=>{
  await go();await p.getByRole("switch").first().tap();await snap("A05-broadcasts-off",menu);
  await hit("How to Play");await snap("A06-how-to-play","HowToPlay");
  if(review){
    await el("summary").tap();
    await snap("G11-help-topics","HowToPlay");
    await p.locator("summary").last().press("Enter");
    await p.locator(".how-to p").last().scrollIntoViewIfNeeded();
    await snap("G12-help-route","HowToPlay");
  }
  await hit("Menu");await hit("Settings");await snap("A07-settings","GameSupport");
  await p.setViewportSize({width:heights[review]||844,height:review||390});await snap("A08-landscape","BroadcastInterruption");
  await p.setViewportSize({width:review||390,height:heights[review]||844});
  await p.route("**/menu/*.webp",async r=>{await wait(3500);await r.abort().catch(()=>{})});
  await p.reload({waitUntil:"domcontentloaded"});await snap("A09-standby","SceneReady",850);
  await snap("G01-signal-failure","SceneReady",4100);
  if(review){await p.unrouteAll();await hit("Retry");await el(".main-menu").waitFor()}
};
cases.welcome=async()=>{
  await go();await campaign();await el(".studio-next").waitFor();
  await snap("A10-welcome-max",studio,3600);await el(".studio-next").tap();
  await snap("A11-welcome-nikki",studio,2900);
  await finale();await snap("A12-welcome-finale",studio,830);
  await el(".draft-offer").waitFor();await snap("B01-initial-recruitment",draft);
};
cases.draft=async()=>{
  await go("partial");await snap("A13-continue-draft",menu);await campaign();await el(".draft-offer").waitFor();
  await snap("B02-partial-recruitment",draft);await inspect("B03-roster-inspection",draft);
  for(let i=0;i<6;i++){if(review&&i===5)await snap("B16-final-pick",draft);await el(".draft-offer").tap();await wait(1100)}
  await el(".complete-enter").waitFor();await snap("B04-draft-complete",draft,3700);
  if(review){await hit("Begin Qualifying");await el(".series-broadcast").waitFor();await snap("B17-begin",road)}
};
cases.road=async()=>{
  await go("midway");await snap("A14-continue-qualifying",menu);await campaign();await el(".disband-team").waitFor();
  await snap("B05-qualifying",road,1600);await el(".disband-team").tap();await snap("B06-really-disband",road);
  await el(".disband-team").tap();await snap("B07-confirm-disband",road);
};


cases.clubs=async()=>{
 await go("showcase");await snap("A15-slots-full",menu);await showcase();
 for(const i of [1,2,3]){await slot(i);await snap("D0"+i+"-franchise",show)}
 await go("showcase");
 for(const i of [1,2,3]){
   await locker(i);await snap("D0"+(i+3)+"-locker",room,1400);
   if(i===1){
    await inspect("D07-inspection",room);
    await hit("^Disband$");await snap("D08-disband",room);await hit("Permanently disband");await snap("D09-confirm",room);
   }
   await hit("^Back$");
 }
};
cases.states=async()=>{
 for(const [i,id] of ["showcaseGap","showcaseDraft","showcaseQualifying","showcaseRegistration","showcaseLegacy","showcaseLocker","showcaseSuspended","pendingPackReceipt"].entries()){
  await go(id);
  if(i>=5)await locker();else{await showcase();await slot(2)}
  await snap("D"+(10+i)+"-"+id,i>=5?room:show,1150);
  if(!review && i===5){await hit("Compete");await snap("F01-match-entry","exhibition/Exhibition",1250)}
 }
};
cases.eliminated=async()=>{
 await go("eliminated");await campaign();await el(".series-broadcast").waitFor();await snap("B09-eliminated",road,3100);
 await hit("^Continue$");await el(".studio-next").waitFor();await snap("B10-farewell",studio,3000);
 await el(".studio-next").tap();await snap("B11-farewell-nikki",studio,2700);
 await finale();await snap("B12-finale",studio,760);
};
cases.qualified=async()=>{
 await go("qualified");await snap("A16-continue-registration",menu);await campaign();await el(".series-broadcast").waitFor();
 await snap("B08-qualified",road,4700);await hit("Register this team");await el(".studio-next").waitFor();
 await snap("C01-congratulations",studio,4000);await el(".studio-next").tap();await snap("C02-congratulations-nikki",studio,3000);
 await finale();await snap("C03-finale",studio,800);
};
cases.brand=async()=>{
 await go("registrationReady");await campaign();const src="teams/TeamRegistration";
 await el(".identity-stage").waitFor();
 for(const [i,tab] of ["foundation","background","decoration","insignia","colours"].entries()){
  await hit("^"+tab+"$");await snap("C"+String(8+i).padStart(2,"0")+"-"+tab,src);
 }
 await el("input[name=teamName]").focus();await snap("C13-name-entry",src);
 const register=el(".identity-stage .arcade");
 await register.click();await snap("C14-confirm-registration",src);await register.click();
 await el('[data-registered="true"]').waitFor();await snap("C15-registered",src,3600);
};
const table=async elite=>{
 await el(".trade-showcase button").tap();await el(".trade-target").waitFor();
 await snap(elite?"C05-incoming":"E11-incoming",trade);
 const card=el('[data-hand-index="3"]');
 await card.evaluate(e=>e.click());await el(".trade-actions .complete-enter").waitFor();
 await snap(elite?"C06-outgoing":"E12-outgoing",trade);
 await el(".trade-actions .complete-enter").click();await snap(elite?"C07-confirm":"E13-confirm",trade);
 if(!elite){
  await el(".trade-actions .complete-enter").click();await el(".trade-win").waitFor();
  await snap("E14-complete",trade,600);await snap("E15-review",trade,3200);
 }
};
cases.elite=async()=>{
 await go("pendingSigning");await campaign();await el(".trade-showcase").waitFor();await snap("C04-elite-offers",trade);
 await table(true);
};
cases.pack=async()=>{
 await go("severalPacks");await locker();await hit("Trade Packs");await el(".foil-pack").waitFor();await snap("E01-sealed",foil);
 await el(".foil-pack").evaluate(e=>e.click());
 for(const [ms,name] of [[450,"02-lift"],[625,"03-rupture"],[1080,"04-emergence"],[1550,"05-fan"],[1930,"06-turn"]]){
  await el(".foil-stage").evaluate((e,t)=>e.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=t}),ms);
  await snap("E"+name,foil,80);
 }
 await el(".foil-stage").evaluate(e=>e.getAnimations({subtree:true}).forEach(a=>a.play()));
 await el(".trade-showcase button").waitFor();await snap("E07-offers",trade);
 await hit("Decline Transfer");await snap("E08-really-decline",trade);
 await hit("Really decline");await snap("E09-confirm-decline",trade);
 await el(".trade-fan").tap();await wait(300);
 if(await el(".draft-peek button").count())await el(".draft-peek button").tap();
 await table(false);
};
const ex="exhibition/Exhibition";
async function match(extra){
 await go("showcaseSuspended",390,844,extra);await locker();await hit("Compete");await el(".exhibition-options").waitFor();
}
cases.results=async()=>{
 for(const [i,extra] of ["blue","red","draw"].entries()){
  await match(extra);await snap("F"+(10+i)+"-"+["victory","defeat","draw"][i],ex,1200);
 }
};
cases.receipt=async()=>{
 await go("midway",390,844,"receipt");await campaign();await el(".series-broadcast").waitFor();await snap("F13-qualifying-result",road,2000);
};
cases.pitch=async()=>{
 await match("combat");await hit("Resume Match");await el(".lab-turn button:first-child, .arena-menu").waitFor();
 await snap("F03-populated",arena,2100);
 const pos=await p.evaluate(async()=>{
   const {venueLayout,boardTileCentre}=await import("/src/ui/pixi/layout.ts");
   const r=document.querySelector(".pixi-host").getBoundingClientRect();
   const pit=document.querySelector(".lab-pit").getBoundingClientRect();
   const fit=venueLayout(r.width,r.height,pit.top-r.top,pit.height,document.querySelector(".lab-turn").getBoundingClientRect().height);
   const point=boardTileCentre({x:3,y:4},fit.arena);
   return [r.left+point.x*fit.scale,r.top+point.y*fit.scale];
 });
 await p.mouse.move(...pos);await p.mouse.down();await wait(730);await snap("F04-inspection",arena,260);await p.mouse.up();await wait(500);
 await p.touchscreen.tap(...pos);await snap("F05-movement",arena);await p.touchscreen.tap(pos[0],pos[1]-55);await snap("F06-attack",arena);
 await hit("Game menu");await snap("F07-game-menu",arena);await hit("Settings");await snap("F08-match-settings",arena);
 await el("dialog .dialog-heading button").tap();await hit("How to play");await snap("F09-match-help",arena);
};
cases.setup=async()=>{
 await match("");await snap("G02-suspended",ex);await hit("Abandon Match");await snap("G03-abandon",ex);
 await go("opening");await campaign();await hit("Next Match");await el(".lab-turn button:first-child, .arena-menu").waitFor();await snap("F02-opening",arena,2200);
};
cases.recovery=async()=>{
 await go("partial",390,844,"invalid");await campaign();await p.getByText(/save could not be read/).waitFor();await snap("G04-unreadable",draft,1500);await hit("Replace unreadable");await snap("G05-confirm-reset",draft);
};
for(const [w,h] of [[320,568],[360,640],[430,932]]){
 cases["size"+w]=async()=>{
  await go("showcase",w,h);
  await snap("R"+w+"-1-menu",menu,1300);await showcase();await snap("R"+w+"-2-showcase",show,1400);
  await go("showcase",w,h);
  await locker();await snap("R"+w+"-3-locker",room,1400);await hit("Trade Packs");await el(".foil-pack").waitFor();
  await snap("R"+w+"-4-pack",foil);await el(".foil-pack").tap();await el(".trade-showcase button").waitFor();
  await snap("R"+w+"-5-offers",trade);
  await go("registrationReady",w,h);await campaign();await el(".identity-stage").waitFor();await snap("R"+w+"-6-brand","teams/TeamRegistration");
 };
}
cases.more=async()=>{
 await go("showcaseLegacy");
 await p.evaluate(()=>{const k="bloodzone.draft-series",raw=localStorage.getItem(k);localStorage.setItem(k,JSON.stringify({...JSON.parse(raw),archive:raw}))});
 await p.reload();await p.getByLabel("View archived progress").tap();await snap("G06-archive",menu);
 await go("singlePack");await locker();await hit("Trade Packs");await el(".foil-pack").waitFor();await snap("E10-one-pack",foil);
 await p.evaluate(blockProgress);
 await hit("Open Trade Pack");await snap("G07-pack-save-error",trade);
 await go("partialIdentity");await campaign();await el(".identity-stage").waitFor();await snap("G08-partial-brand","teams/TeamRegistration");
 await go("matchPoint");await campaign();await el(".series-broadcast").waitFor();await snap("B13-match-point",road,1250);
 await go("showcaseDraft");await showcase();await slot(3);await snap("D18-blocked-vacancy",show);
};
cases.help=async()=>{
 await go();await hit("How to Play");await wait(1000);
 for(let i=1;i<=2;i++){
  if(!await el(".how-to").evaluate(e=>{
   while(e && e.scrollHeight<=e.clientHeight+2)e=e.parentElement;
   if(!e||e.scrollTop+e.clientHeight>=e.scrollHeight-1)return false;
   const last=e.scrollTop;e.scrollTop+=e.clientHeight*.86;return e.scrollTop!==last;
  }))break;
  await snap("G"+(10+i)+"-help-scroll","HowToPlay");
 }
};
cases.edges=async()=>{
 await go("signed");await campaign();await el(".identity-stage").waitFor();await snap("G09-no-name","teams/TeamRegistration");
 await go("pendingSigning");await campaign();const card=el(".trade-showcase button");await card.waitFor();await wait(800);
 const bounds=await card.boundingBox();await p.mouse.move(bounds.x+40,bounds.y+90);await p.mouse.down();await el(".draft-peek").waitFor();await snap("G10-offer-hold",trade);await p.mouse.up();
};
cases.overflow=async()=>{
 await go("full");
 await p.evaluate(async()=>{
  const m=await import("/src/ui/playtest/progressionFixtures.ts");
  const a=m.buildProgressionFixture("full");
  localStorage.setItem("bloodzone.draft-series",JSON.stringify({version:5,...(await import("/src/ui/draft/draftSeriesStorage.ts")).emptySeriesSave,series:m.buildProgressionFixture("partial").series,teams:a.teams.map(t=>({...t,roster:t.foundingRoster,foundingRoster:undefined}))}));
 });
 route="full + partial / v5";await p.reload();await p.getByText("Choose active teams").waitFor();await snap("G15-legacy-slots","teams/ResolveSlots");
};
cases.errors=async()=>{
 await go("partial");
 await p.evaluate(()=>localStorage.setItem("bloodzone.draft-series",JSON.stringify({version:999})));
 await p.reload();await campaign();await p.getByText(/requires a compatible/).waitFor();await snap("G16-incompatible",draft);
 await go("showcaseLocker");await p.evaluate(async()=>localStorage.setItem((await import("/src/ui/exhibition/exhibitionSession.ts")).exhibitionStorageKey,"{"));
 await p.reload();await locker();await hit("Compete");await hit("Clear unreadable");await snap("G17-match-recovery",ex);
};
cases.extra=async()=>{
 await go("lastChance");await campaign();await el(".series-broadcast").waitFor();await snap("B14-last-chance",road,1300);
 await go("pendingPackReceipt");await locker();await el(".locker-actions button").tap();await el(".trade-showcase").waitFor();await snap("E16-restored-offers",trade);
 await go("opening");await campaign();await el(".series-broadcast").waitFor();await snap("B15-new-campaign",road,1200);
};
cases.warnings=async()=>{
 await go("registrationReady");await campaign();await el(".identity-stage").waitFor();await wait(1100);
 await p.evaluate(blockProgress);await el(".identity-stage .arcade").click();await wait(540);await el(".identity-stage .arcade").click();
 await p.getByText(/Registration not saved/).waitFor();await snap("G18-registration-error","teams/TeamRegistration");
};
cases.invalidArena=async()=>{
 await go("midway");
 await p.evaluate(async()=>{
 const {createDraftNightSession}=await import("/src/ui/draft/draftNightSession.ts");
 const {createDraftSeriesStorage}=await import("/src/ui/draft/draftSeriesStorage.ts");
 const store=createDraftSeriesStorage(()=>localStorage);
 const s=createDraftNightSession(Math.random,store);s.open();s.openMatch({profile:Math.random,offers:Math.random,selections:Math.random});
 const k="bloodzone.draft-series";localStorage.setItem(k,JSON.stringify({...JSON.parse(localStorage.getItem(k)),arena:null}));
 });
 await p.reload();await campaign();await el("#draft-series-match-status").waitFor();await snap("G19-arena-recovery",road);
};
cases.receipts=async()=>{
 for(const [id,extra,file] of [["lastChance","receipt","F14-qualifying-loss"],["midway","neutral","F15-qualifying-draw"]]){
  await go(id,390,844,extra);await campaign();await el(".series-broadcast").waitFor();await snap(file,road,1600);
 }
};
const blockProgress=()=>{
 const orig=Storage.prototype.setItem;
 Storage.prototype.setItem=function(k,v){
  if(k==="bloodzone.draft-series")throw new DOMException("Quota","QuotaExceededError");
  return orig.call(this,k,v);
 };
};
cases.reward=async()=>{
 await go("rewardPending");
 await p.addInitScript(blockProgress);await p.reload();await locker();await hit("Compete");
 await hit("Retry Reward");await snap("G13-reward-retry",ex);
};
cases.tradeError=async()=>{
 await go("pendingSigning");await campaign();await el(".trade-showcase button").tap();await el(".trade-target").waitFor();await wait(500);
 await el('[data-hand-index="3"]').evaluate(e=>e.click());await wait(480);
 await p.evaluate(blockProgress);const confirm=el(".trade-actions .complete-enter");
 await confirm.click();await wait(550);await confirm.click();await el(".trade-actions [role=alert]").waitFor();
 await snap("G14-trade-retry",trade);
};
cases.utilities=async()=>{
 await match("combat");await hit("Resume Match");await el(".lab-turn button:first-child, .arena-menu").waitFor();
 await hit("Game menu");await hit("Settings");await snap("F08-match-settings",arena);
 await el("dialog .dialog-heading button").tap();await hit("How to play");await snap("F09-match-help",arena);
};
const integrated=["menu","support","welcome","draft","road","qualified","eliminated","elite","brand","clubs","states","pack","utilities","recovery","edges","warnings","reward","tradeError","invalidArena"];
// Run selected journeys, or all of them.
(async()=>{
 b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{for(const key of process.argv.length>2?process.argv.slice(2):review ? integrated : Object.keys(cases).filter(k=>k!=="utilities")){
 try{await cases[key]()}catch(e){console.error(key,e.message.slice(0,240),await p.locator("body").innerText().then(x=>x.slice(0,180)).catch(()=>""));process.exitCode=1}
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
