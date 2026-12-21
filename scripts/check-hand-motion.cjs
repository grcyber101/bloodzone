// Local Vite, disposable Chromium context. Optional CAPTURE directory for motion-on proof.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
async function check(browser) {
  const p = await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:"no-preference"});
  p.setDefaultTimeout(18000);
  const cdp = await p.context().newCDPSession(p);
  const send = (type,point) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:point?[point]:[]});
  const hit = name => p.getByRole("button",{name:new RegExp(name,"i")}).first().tap();
  const el = s => p.locator(s).first();
  const wait = ms => p.waitForTimeout(ms);
  const peek = el(".draft-peek");
  const metrics = {};
  async function fixture(id){
    await p.goto("http://127.0.0.1:5173/?dev=progression&fixture="+id);
    await hit("Load fixture");
    await hit("Replace development save");
    if(id==="severalPacks"){
      await hit("My Teams");
      await hit("Enter Locker Room");
    } else if(id!=="eliminated") await el(".main-menu-modes button").tap();
  }
  async function sequence(name){
    await el(".draft-hand button").waitFor();
    await wait(["Qualified","Eliminated","DraftComplete"].includes(name)?4200:1000);
    const before = await p.evaluate(()=>JSON.stringify(localStorage));
    const hand = await el(".draft-hand").boundingBox();
    const pos = x=>({x:hand.x+hand.width*x,y:hand.y+hand.height*.48});
    const snap = async n=>{
      if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+"/"+name+"-"+n+".png"});
    };
    const frames = [];
    await snap(1);
    await send("touchStart",pos(.31));
    await peek.waitFor();
    for (const x of [.31,.5,.69]){
      if(x!==.31)await send("touchMove",pos(x));
      await wait(190);
      assert.equal(await p.locator("dialog[open]").count(),0);
      const active=el(".draft-hand-active button");
      assert.equal(await peek.locator("img").getAttribute("src"),await active.locator("img").getAttribute("src"));
      frames.push([await peek.boundingBox(),await active.getAttribute("data-hand-index")]);
      await snap(frames.length+1);
    }
    await send("touchEnd");
    await peek.waitFor({state:"hidden"});
    await wait(200);
    await snap(5);
    assert.equal(await p.evaluate(()=>JSON.stringify(localStorage)),before);
    assert.equal(new Set(frames.map(f=>f[1])).size,3);
    if(metrics.Qualifying && name!=="Recruitment")assert.deepEqual(frames,metrics.Qualifying,name);
    metrics[name]=frames;
    console.log(name,frames.map(([r,i])=>[i,r.x,r.y,r.width,r.height]));
    if(process.env.CAPTURE)fs.writeFileSync(process.env.CAPTURE+"/positions.json",JSON.stringify(metrics,null,2));
  }
  await fixture("midway");
  await sequence("Qualifying");
  const offer=el(".draft-offers button");
  async function offers(name) {
    await offer.waitFor();
    await wait(500);
    const before=await p.evaluate(()=>JSON.stringify(localStorage));
    const points=await p.locator(".draft-offers button").evaluateAll(buttons=>buttons.map(b=>{
      const r=b.getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    }));
    const snap=async n=>{if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+"/"+name+"-"+n+".png"})};
    await snap(1);
    await send("touchStart",points[0]);
    await peek.waitFor();
    for(const i of [0,1,2]){
      if(i)await send("touchMove",points[i]);
      await wait(190);
      const box=await peek.boundingBox();
      const [ref]=metrics.Qualifying[0];
      assert.deepEqual([box.width,box.height,box.y],[ref.width,ref.height,ref.y]);
      assert.ok(i===1 ? box.x+box.width/2>195 : box.x+box.width/2<195);
      assert.equal(await peek.locator("img").getAttribute("src"),
        await p.locator(".draft-offers button").nth(i).locator("img").getAttribute("src"));
      await snap(i+2);
    }
    await send("touchEnd");
    await peek.waitFor({state:"hidden"});
    await snap(5);
    assert.equal(await p.evaluate(()=>JSON.stringify(localStorage)),before);
  }
  for(const id of ["qualified","eliminated","signed"]){
    await fixture(id);
    await sequence({qualified:"Qualified",eliminated:"Eliminated",signed:"Registration"}[id]);
  }
  await fixture("partial");
  await sequence("Recruitment");
  await offers("DraftOffers");
  for(let i=0;i<6;i++){await offer.tap();await wait(1150);}
  await el(".complete-enter").waitFor();
  await sequence("DraftComplete");
  await fixture("pendingSigning");
  await sequence("EliteSigning");
  await offers("EliteOffers");
  await offer.tap();
  await el(".trade-target").waitFor();
  await sequence("Exchange");
  await fixture("severalPacks");
  await sequence("LockerRoom");
  await hit("Trade Packs");
  await el(".foil-pack").waitFor();
  await sequence("TradePacks");
  await el(".foil-pack").tap();
  await el(".bz-danger").waitFor();
  await sequence("Revealed");
  await offers("PackOffers");
  await offer.tap();
  await el(".trade-target").waitFor();
  await sequence("PackExchange");
  await el('[data-hand-index="3"]').press("Enter");
  await hit("^Trade$");
  await wait(500);
  await hit("^Confirm$");
  await el('[data-phase="review"]').waitFor();
  await sequence("TradeComplete");
}
chromium.launch({executablePath:process.env.CHROME_PATH}).then(async browser=>{
  try {await check(browser);} finally {await browser.close();}
}).catch(e=>{console.error(e);process.exitCode=1});
