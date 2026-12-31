// Playwright Core, CHROME_PATH, optional BASE and EVIDENCE. No production saves.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright-core");
const { EVIDENCE, CHROME_PATH, BASE = "http://127.0.0.1:5173/" } = process.env;
if (EVIDENCE) fs.mkdirSync(EVIDENCE, { recursive: true });

async function check(browser, width, height) {
  const page = await browser.newPage({ viewport: {width,height}, hasTouch:true, isMobile:true,
    reducedMotion:width === 320 ? "reduce" : "no-preference" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (r.status() >= 400 && r.url().includes("/assets/")) errors.push(r.url()); });
  await page.addInitScript(() => {
    for (const key of ["bloodzone.draft-series","bloodzone.exhibition","bloodzone.dev.progression.draft-series"])
      localStorage.setItem(key, "protected");
    window.initial = JSON.stringify(localStorage);
  });
  const host = page.locator(".pixi-host[data-renderer=ready]");
  const dock = page.locator(".lab-turn .primary");
  const control = name => page.locator(".lab-turn").getByRole("button", {name, exact:true});
  async function checkDock() {
    const bounds = await page.locator(".lab-turn button").evaluateAll(controls => controls.map(b => {
      const {width,height,left,right} = b.getBoundingClientRect();
      return {width,height,left,right};
    }));
    for (const {width:w,height:h,left,right} of bounds) {
      assert(w >= 44 && h >= 44 && left >= 0 && right <= width, JSON.stringify(bounds));
    }
  }
  const button = name => page.getByRole("button",{name, exact:true});
  const entry = prefix => page.locator(".pixi-access button").filter({hasText:new RegExp("^"+prefix)}).first();
  const inspect = pos => entry("Inspect "+pos+",").textContent();
  async function tile(x,y) {
    const point = await host.locator(":scope > canvas").evaluate((canvas,[x,y]) => {
      const d=canvas.dataset, b=canvas.getBoundingClientRect();
      const w=+d.farWidthCss+(d.boardWidthCss-d.farWidthCss)*(y+.5)/7;
      return [b.left+b.width/2+w*(x-3)/7,b.top+(+d.boardTopCss)+(+d.boardHeightCss)*(y+.5)/7];
    }, [x,y]);
    await page.touchscreen.tap(...point);
  }
  async function capture(name) {
    assert(await page.evaluate(() => window.initial === JSON.stringify(localStorage)));
    if (EVIDENCE) await page.screenshot({path:EVIDENCE+"/"+width+"-"+name+".png"});
  }
  async function ready() {
    await host.waitFor();
    await page.waitForTimeout(380);
    assert.equal(await host.locator(":scope > canvas").count(),1);
  }
  async function select(id) {
    await button("Game menu").tap();
    await page.locator("aside select").first().selectOption(id);
    await button("View arena").tap();
    await ready();
  }
  async function commit() {
    assert.match(await dock.innerText(),/Confirm/i);
    await dock.tap();
    await page.waitForFunction(()=>/End Turn/i.test(document.querySelector(".lab-turn .primary")?.textContent));
  }
  await page.goto(BASE+"?dev=arena&tactic=wings");
  await ready();
  await checkDock();
  await control("Select next fighter").tap();
  await control("Cancel").tap();
  assert.match(await dock.innerText(),/End Turn/i);
  await tile(3,6);
  await tile(2,6);
  await tile(3,0);
  assert.match(await inspect("D1"),/proposed Defence 1\b/);
  await control("Cancel").focus();
  await page.keyboard.press("Escape");
  assert.match(await dock.innerText(),/End Turn/i);
  assert.doesNotMatch(await inspect("D1"),/proposed/);
  await tile(3,6);
  await tile(2,6);
  await tile(3,0);
  assert.match(await inspect("D1"),/proposed Defence 1\b/);
  await capture("shelter");
  await commit();
  assert.match(await inspect("C7"),/protected from direct attacks/);
  await button("Game menu").tap();
  await button("Reset rehearsal").tap();
  await ready();
  await tile(4,6);
  await tile(3,0);
  assert.match(await inspect("D1"),/proposed knockout/);
  await capture("inspire");
  await commit();
  assert.match(await inspect("E7"),/Attack 7/);
  await select("pin");
  await tile(3,2);
  assert.match(await inspect("D3"),/proposed remove shield.*add ensnared/i);
  assert.match(await inspect("D5"),/proposed Defence 6/);
  await capture("pin");
  await commit();
  assert.match(await inspect("D3"),/Defence 12, Ensnared/);
  await button("Game menu").tap();
  await button("Previous cards").tap();
  await ready();
  await tile(3,2);
  assert.doesNotMatch(await inspect("D3"),/ensnared/i);
  assert.match(await inspect("D5"),/Defence 9/);
  await button("Game menu").tap();
  await button("Live cards").tap();
  await ready();
  assert.match(await inspect("D5"),/Defence 8/);
  for (const id of ["retreat","snared"]) {
    await select(id);
    await tile(3,2);
    assert.match(await dock.innerText(),/Stay/i);
    assert.equal(await entry("F6, retreat").count(),id==="retreat"?1:0);
    if(id==="retreat"){
      await checkDock();
      await control("Edit shot").tap();
      await dock.tap(); // Back
      await control("Edit move").tap();
      await control("Cancel").tap();
      assert.match(await dock.innerText(),/End Turn/i);
      assert.doesNotMatch(await inspect("D3"),/proposed/);
      await tile(3,4);
      await tile(3,2);
    }
    await tile(id==="retreat"?5:4,5);
    await capture(id);
    await commit();
    const pos=await inspect(id==="retreat"?"F6":"E6");
    assert.equal(pos.includes("protected from direct attacks"), id==="retreat");
  }
  await select("cover");
  await tile(3,4);
  assert.match(await inspect("D3"),/protected from direct attacks/);
  assert.match(await inspect("E3"),/Frozen, attack available/);
  await capture("cover");
  await button("Game menu").tap();
  await button("Reset rehearsal").tap();
  await ready();
  await entry("Cryo Blast").evaluate(el=>el.click());
  await tile(3,2);
  assert.match(await inspect("D3"),/proposed add freeze/);
  await commit();
  assert.match(await inspect("D3"),/Frozen/);
  await select("finish");
  await tile(3,2);
  assert.match(await inspect("D3"),/proposed knockout/);
  assert.doesNotMatch(await inspect("D5"),/proposed Defence/);
  await commit();
  await capture("finish");
  assert.equal(await entry("Inspect D3,").count(),0);
  assert.deepEqual(errors,[]);
  console.log(width+" × "+height+" passed");
  await page.close();
}
chromium.launch({executablePath:CHROME_PATH}).then(async browser=>{
  try { for(const size of [[390,844],[320,568]]) await check(browser,...size); }
  finally { await browser.close(); }
}).catch(e=>{console.error(e);process.exitCode=1;});
