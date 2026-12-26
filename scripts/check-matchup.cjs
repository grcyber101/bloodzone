// Run with playwright-core and Chromium. EVIDENCE is an optional directory outside the checkout.
const {chromium} = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");

async function check(browser) {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem("bloodzone.draft-series", "isolation sentinel");
    window.contexts = [];
    window.AudioContext = class extends AudioContext {
      constructor() { super(); window.contexts.push(this); }
    };
  });
  await page.goto((process.env.BASE || "http://127.0.0.1:5173/") + "?dev=matchup");
  const stage = page.locator(".collision[data-ready=true]");
  const ready = async () => {
    await stage.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll(".collision img")].every(i=>i.complete && i.naturalWidth));
  };
  const press = async name => page.getByRole("button",{name,exact:true}).tap();
  const select = (name, index) => page.getByRole("combobox",{name,exact:true}).selectOption({index});
  const status = name => page.getByRole("status").filter({hasText:name}).waitFor();
  const shot = async name => {
    if (!process.env.EVIDENCE) return;
    fs.mkdirSync(process.env.EVIDENCE,{recursive:true});
    await stage.screenshot({path:process.env.EVIDENCE+"/"+name+".png"});
  };
  await ready();
  assert.deepEqual(await stage.locator(".collision-name").allTextContents(),["Heavy Industry","Neon Saints"]);
  assert.match(await stage.innerText(),/2 Trade Packs/i);
  for (const [w,h,preset] of [[390,844,"Contrast"],[360,640,"Same colours"],[320,568,"Long names"],[430,932,"Scrim"],[390,844,"Complex logos"]]) {
    await page.setViewportSize({width:w,height:h});
    await press(preset);
    await ready();
    assert.equal(await stage.locator(".pack-icon").count(), Number(preset !== "Scrim"));
    assert.equal(await stage.locator(".collision-name,.collision-coach").evaluateAll(all =>
      all.every(n => n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1)), true);
    if (preset === "Same colours") {
      const matrix = await stage.locator("feColorMatrix").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("values")));
      assert.equal(matrix.length,2);
      assert.equal(matrix[0],matrix[1]);
    }
    await shot(w+"-"+preset.replaceAll(" ","-"));
  }
  await press("Contrast");
  for(let i=0;i<12;i++) {
    await select("Upper",i);
    await select("Lower",(i+1)%12);
    await ready();
    assert(await stage.locator("canvas").evaluateAll(nodes => nodes.length===2 && nodes.every(n =>
      n.getContext("2d").getImageData(0,0,n.width,n.height).data.some(v => v>0))));
    const label = await page.getByRole("combobox",{name:"Upper",exact:true}).locator("option:checked").textContent();
    assert.equal(await stage.locator(".upper .collision-name").textContent(),label);
  }
  await select("Mode",0);
  assert.equal(await stage.locator(".pack-icon").count(),0);
  await select("Mode",1);
  for(const n of [1,2,3]) {
    await select("Stake",n-1);
    assert((await stage.textContent()).includes(n+" Trade Pack"+(n>1?"s":"")));
  }
  await press("Contrast");
  await press("Swap");
  await ready();
  assert.equal(await stage.locator(".upper .collision-name").textContent(),"Neon Saints");
  await press("Swap");
  await ready();
  const animations = () => stage.evaluate(el=>el.getAnimations({subtree:true}).length);
  await press("Replay");
  await status("Playing");
  assert(await animations()>0);
  await stage.tap();
  await status("skipped");
  assert.equal(await animations(),0);
  await press("Replay");
  await page.waitForTimeout(250);
  await press("Static");
  await status("Static");
  assert.equal(await animations(),0);
  await page.evaluate(() => localStorage.setItem("bloodzone.audio.v1", JSON.stringify({muted:true})));
  const count = () => page.evaluate(()=>window.contexts.length);
  const previous = await count();
  assert(previous>0);
  await page.emulateMedia({reducedMotion:"reduce"});
  await press("Replay");
  await status("Playing");
  assert.equal(await animations(),0);
  assert.equal(await count(),previous);
  await stage.tap();
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(()=>localStorage.removeItem("bloodzone.audio.v1"));
  await press("Replay");
  const hide = hidden => page.evaluate(value => {
    Object.defineProperty(document,"hidden",{configurable:true,value});
    document.dispatchEvent(new Event("visibilitychange"));
  },hidden);
  await hide(true);
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(()=>window.contexts.at(-1).state),"suspended");
  await hide(false);
  await stage.tap();
  await status("skipped");
  await page.evaluate(() => {
    const node = document.querySelector('.matchup-lab [role="status"]');
    window.timings = {};
    new MutationObserver(() => { window.timings[node.textContent] = performance.now(); }).observe(node,{childList:true,characterData:true,subtree:true});
  });
  await press("Replay");
  await status("completed");
  const elapsed = await page.evaluate(()=>window.timings.completed-window.timings.Playing);
  assert(elapsed>=2900 && elapsed<3300, String(elapsed));
  assert.equal(await animations(),0);
  assert(await page.evaluate(()=>window.contexts.every(a=>a.state==="closed")));
  assert.deepEqual(await page.evaluate(()=>({...localStorage})),{"bloodzone.draft-series":"isolation sentinel"});
  assert.deepEqual(errors,[]);
  console.log("All twelve identities, four sizes, modes, stakes, playback, skip, simulated visibility, mute and isolation passed.",elapsed,"ms");
}
chromium.launch({executablePath:process.env.CHROME_PATH}).then(async browser=>{
  try { await check(browser); } finally { await browser.close(); }
}).catch(e=>{console.error(e);process.exitCode=1;});
