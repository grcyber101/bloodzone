// Optional Chromium smoke test against local Vite. Only writes isolated playtest fixtures.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");

async function check(browser) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  p.setDefaultTimeout(16000);
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  const base = process.env.BASE_URL || "http://127.0.0.1:5173/";
  const button = name => p.getByRole("button", { name, exact: true });
  const tap = name => button(name).tap();
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")));
  const pack = button("Open Trade Pack");
  const inventory = p.locator(".locker-actions button").first();
  const offers = p.locator(".trade-showcase .draft-offer");
  const count = p.locator(".draft-dock p:first-child");
  const capture = async name => {
    if (process.env.CAPTURE) await p.screenshot({path:process.env.CAPTURE + "/foil-" + name + ".png"});
  };
  async function locker() {
    await tap("My Teams");
    await tap("Enter Locker Room");
    await inventory.waitFor();
  }
  async function fixture(id) {
    await p.goto(base + "?dev=progression&fixture=" + id);
    await tap("Load fixture");
    await tap("Replace development save");
    await locker();
    console.log(id);
  }
  async function sealed() {
    const before = await save();
    await inventory.tap();
    await pack.waitFor();
    assert.deepEqual(await save(),before);
    const packs = before.clubs[0].unopened["core-pack"];
    assert.equal(await count.textContent(), packs + (packs === 1 ? " unopened pack" : " unopened packs"));
    assert.equal(await p.locator(".draft-hand li").count(),10);
    assert.ok(await pack.evaluate(el => [...el.querySelectorAll("img")].every(img => img.complete && img.naturalWidth)));
    assert.equal(await offers.count(),0);
    const bounds = await pack.boundingBox();
    assert.ok(bounds.y > 44 && bounds.y + bounds.height < (await p.locator(".draft-hand").boundingBox()).y);
    return before;
  }
  await p.addInitScript(() => {
    window.sounds = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.sounds.push(this.buffer?.duration);
      if (this.buffer?.duration === 2.5) {
        const track = document.querySelector(".foil-pack").getAnimations()[0];
        window.foilSync = [track.currentTime, track.effect.getTiming().duration, this.playbackRate.value];
      }
      return start.apply(this,args);
    };
  });
  await fixture("severalPacks");
  const original = await sealed();
  for(const [width,height] of [[320,568],[360,640],[430,932],[390,844]]) {
    await p.setViewportSize({width,height});
    await capture(width);
    const box = await pack.boundingBox();
    assert.ok(box.x > 0 && box.y > 44 && box.y+box.height < (await p.locator(".draft-hand").boundingBox()).y);
  }
  await tap("Back");
  await inventory.waitFor();
  assert.deepEqual(await save(),original);
  await sealed();
  await pack.evaluate(el => { el.click(); el.click(); el.click(); });
  const opened = await save();
  assert.equal(opened.clubs[0].unopened["core-pack"],2);
  assert.equal(opened.clubs[0].offer.cards.length,4);
  assert.deepEqual(opened.teams,original.teams);
  await p.locator('[data-unwrap="opening"]').waitFor();
  assert.equal(await count.textContent(), "2 unopened packs");
  assert.ok(await offers.first().evaluate(el => !!el.closest("[inert]")));
  const labels = await offers.evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
  await p.reload();
  await locker();
  await inventory.tap();
  await button("Decline Transfer").waitFor();
  assert.equal(await pack.count(),0);
  assert.deepEqual(await save(),opened);
  assert.equal(await count.textContent(), "2 unopened packs");
  assert.deepEqual(await offers.evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label"))),labels);

  await fixture("packFailure");
  const prior = await sealed();
  await pack.press("Enter");
  await p.getByText(/Pack not opened/).waitFor();
  assert.deepEqual(await save(),prior);
  assert.equal(await offers.count(),0);
  await pack.press("Space");
  await p.locator('[data-unwrap="opening"]').waitFor();
  await p.setViewportSize({width:360,height:640});
  await p.evaluate(() => {
    Object.defineProperty(document,"hidden",{value:true,configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForTimeout(2650);
  assert.ok(await p.locator('[data-unwrap="opening"]').count());
  await p.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await button("Decline Transfer").waitFor();
  assert.equal((await save()).clubs[0].unopened["core-pack"],1);
  assert.equal(await offers.count(),4);
  await fixture("singlePack");
  await sealed();
  const inventoryBox = await count.boundingBox();
  await pack.tap();
  await p.locator(".foil-card").first().waitFor({state:"attached"});
  assert.equal(await p.locator(".foil-card").count(),4);
  assert.ok(await p.locator(".foil-card > div > img").evaluateAll(images =>
    images.length === 4 && images.every(img => img.naturalWidth && img.src.endsWith("/card-back.webp"))));
  const faces = selector => p.locator(selector + " .draft-card-face").evaluateAll(cards =>
    cards.map(card => [card.textContent, ...Array.from(card.querySelectorAll("img"), img => img.src)]));
  assert.deepEqual(await faces(".foil-card"),await faces(".trade-showcase"));
  for (const [ms,name] of [[400,"lift"],[580,"tear"],[1070,"emerge"],[1510,"fan"],[1930,"turn"]]) {
    await p.waitForFunction(t => (document.querySelector(".foil-pack")?.getAnimations()[0]?.currentTime ?? 2500) >= t, ms);
    await capture(name);
  }
  await button("Decline Transfer").waitFor();
  assert.deepEqual(await p.evaluate(() => window.foilSync),[0,2500,1]);
  const after = await count.boundingBox();
  assert.equal(after.y,inventoryBox.y);
  assert.ok(Math.abs(after.x + after.width/2 - inventoryBox.x - inventoryBox.width/2) < .1);
  assert.equal((await save()).clubs[0].unopened["core-pack"],undefined);
  assert.equal(await count.textContent(), "0 unopened packs");
  const sounds = await p.evaluate(() => window.sounds);
  assert.equal(sounds.filter(t => Math.abs(t-2.5)<.001).length,1,String(sounds));
  assert.equal(await p.locator(".foil-stage").count(),0);
  await capture("revealed");

  await p.emulateMedia({reducedMotion:"reduce"});
  await fixture("severalPacks");
  await p.evaluate(() => localStorage.setItem("bloodzone.dev.progression.audio.v1",JSON.stringify({muted:true})));
  await sealed();
  const start = await p.evaluate(() => window.sounds.length);
  await pack.tap();
  assert.equal(await p.locator('[data-unwrap="dealt"]').count(),1);
  assert.equal(await p.evaluate(() => window.sounds.length),start);
  for (const name of [/Decline Transfer/i,/Really decline/i,/^Confirm$/i]) {
    await p.waitForTimeout(550);
    await p.getByRole("button",{name}).tap();
  }
  await inventory.waitFor();
  await p.emulateMedia({reducedMotion:"no-preference"});
  await sealed();
  const mutedStart = await p.evaluate(() => window.sounds.length);
  await pack.tap();
  await p.locator('[data-unwrap="opening"]').waitFor();
  await button("Decline Transfer").waitFor();
  assert.equal(await p.evaluate(() => window.sounds.length),mutedStart);
  assert.equal((await save()).clubs[0].unopened["core-pack"],1);
  assert.equal(await p.evaluate(() => localStorage.getItem("bloodzone.draft-series")),null);
  assert.deepEqual(errors,[]);
  console.log("Foil browser checks passed");
}

chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
