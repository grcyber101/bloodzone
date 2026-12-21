// Local Chromium, isolated development fixtures. Set CAPTURE for mobile proof PNGs.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

async function check(browser) {
  const p = await browser.newPage({ isMobile:true, hasTouch:true, deviceScaleFactor:2, reducedMotion:"reduce",
    viewport:{width:390,height:844} });
  p.setDefaultTimeout(14000);
  const touch = await p.context().newCDPSession(p);
  const send = (type, point) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:point?[point]:[]});
  const hit = name => p.getByRole("button",{name:new RegExp(name,"i")}).first().tap();
  const preview = p.locator(".draft-peek");
  const offer = p.locator(".draft-offers button").first();
  const hand = p.locator("[data-hand-index]").last();
  const target = p.locator(".trade-target");
  const closed = () => p.locator(".draft-peek").waitFor({state:"detached"});
  const sizes = [[320,568],[360,640],[390,844],[430,932]];
  async function resize(width,height) {
    await p.setViewportSize({width,height});
    // Let the resize gesture cancellation run before starting a new inspection.
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  }
  const save = () => p.evaluate(()=>localStorage.getItem("bloodzone.dev.progression.draft-series"));
  const centre = async el => {
    const {x,y,width,height} = await el.boundingBox();
    return {x:x+width/2,y:y+height/2};
  };
  async function fixture(id) {
    await p.goto("http://127.0.0.1:5173/?dev=progression&fixture="+id);
    await hit("Load fixture");
    await hit("Replace development save");
    if(id==="packInterrupted"){
      await hit("My Teams");
      await hit("Enter Locker Room");
      await hit("Trade Packs");
    } else await p.locator(".main-menu-modes button").first().tap();
    await offer.waitFor();
  }
  async function inspect(el, key, name) {
    const before = await save();
    await el.press(key);
    await preview.waitFor();
    assert.equal(await p.locator("dialog[open]").count(),0);
    const box = await preview.boundingBox();
    const {width,height} = p.viewportSize();
    assert.ok(box.x>=0 && box.y>=0 && box.x+box.width<=width && box.y+box.height<=height);
    if(process.env.CAPTURE && name) await p.screenshot({path:process.env.CAPTURE+"/preview-"+name+"-"+width+".png"});
    await p.keyboard.press("Escape");
    await closed();
    assert.ok(await el.evaluate(e=>e===document.activeElement));
    await send("touchStart",await centre(el));
    await preview.waitFor();
    if(await target.count()) {
      await send("touchMove",await centre(p.locator("[data-hand-index]").first()));
      await preview.waitFor();
      await send("touchMove",await centre(target));
    }
    await send("touchEnd");
    await closed();
    assert.equal(await save(),before);
  }
  for(const id of ["partial","pendingSigning","packInterrupted"]){
    await fixture(id);
    for(const [width,height] of sizes){
      await resize(width,height);
      await inspect(offer,"i",id);
      await hand.tap();
      await preview.locator("button").tap();
      await closed();
      if(id==="partial"){
        await offer.tap();
        await offer.waitFor();
      } else {
        await offer.tap();
        await target.waitFor();
        await inspect(hand,"i");
        assert.equal(await p.locator(".trade-actions button").count(),0);
        const start=await centre(hand);
        await send("touchStart",start);
        await send("touchMove",{x:start.x,y:start.y-65});
        await send("touchMove",await centre(target));
        await p.locator('[data-over="true"]').waitFor();
        await send("touchEnd");
        await p.locator(".trade-actions button").waitFor();
        await target.tap();
        await p.waitForFunction(()=>document.querySelectorAll("[data-hand-index]").length===10);
        assert.equal(await p.locator("[data-hand-index]").count(),10);
        await hit("^Back$");
        await offer.waitFor();
      }
      console.log(id,width);
    }
    if(id==="partial"){
      for(let i=0;i<2;i++)await offer.press("Enter");
      await p.locator(".complete-enter").waitFor();
      for(const size of sizes){
        await resize(...size);
        await inspect(hand,"Enter","complete");
      }
    }
  }
  await offer.tap();
  await hand.press("Enter");
  await hit("^Trade$");
  await p.waitForTimeout(450);
  await hit("^Confirm$");
  await p.locator(".trade-win").waitFor();
  for(const size of sizes){
    await resize(...size);
    await inspect(hand,"Enter","traded");
  }
  console.log("Bay preview checks passed");
}
chromium.launch({executablePath:process.env.CHROME_PATH}).then(async b=>{
  try { await check(b); } finally { await b.close(); }
}).catch(e=>{console.error(e);process.exitCode=1});
