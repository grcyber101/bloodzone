// Run against a Vite server or Pages. EVIDENCE, when provided, should point outside Git.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.BASE || "http://127.0.0.1:5173/";
const out = process.env.EVIDENCE;
const sizes = [[390,844], [320,568], [360,640], [430,932]];

async function review(browser) {
  const p = await browser.newPage({ isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    reducedMotion: "reduce", viewport: { width: 390, height: 844 },
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [
      { name: "bloodzone.draft-series", value: "draft probe" },
      { name: "bloodzone.exhibition", value: "match probe" },
    ] }] } });
  const errors = [];
  const urls = [];
  p.on("request", req => urls.push(req.url()));
  p.on("pageerror", err => errors.push(err.message));
  const button = name => p.getByRole("button", { name, exact: true });
  const offers = p.locator(".draft-offer");
  const hand = p.locator(".draft-hand li");
  const peek = p.locator(".draft-peek");
  const frame = p.locator(".card-lab");
  const snapshot = async name => {
    if (out) await p.screenshot({path: path.join(out, name + ".png")});
  };
  const print = async name => {
    await button(name).tap();
    await p.locator('.card-lab [aria-pressed="true"].bz-nav').filter({hasText: name}).waitFor();
    await frame.locator("img").evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
    await p.waitForTimeout(120);
  };
  const layout = () => frame.locator(".draft-offer, .draft-hand li").evaluateAll(nodes => nodes.map(n => {
    const {x,y,width,height} = n.getBoundingClientRect();
    return [x,y,width,height];
  }));
  const prints = () => offers.evaluateAll(nodes => nodes.map(n => {
    const img = n.querySelector("img");
    return [n.getAttribute("aria-label"), img.naturalWidth, img.naturalHeight, img.src];
  }));
  await p.goto(base + "?dev=cards");
  await offers.first().waitFor();
  assert.equal(await hand.count(), 10);
  assert.equal(await button("Official").getAttribute("aria-pressed"), "true");
  assert(!urls.some(u => u.includes("/cards/studies/")));
  for (const [width, height] of sizes) {
    await p.setViewportSize({width, height});
    await print("Previous");
    const before = await layout();
    await snapshot("previous-" + width);
    await print("Official");
    assert.deepEqual(await layout(), before);
    for (const [x,y,w,h] of before) {
      assert(x >= -1 && y >= 0 && x+w <= width+1 && y+h <= height+1, "Clipped card at " + width);
    }
    await snapshot("official-" + width);
    await offers.nth(1).tap();
    await peek.waitFor();
    const src = await peek.locator("img").getAttribute("src");
    await print("Previous");
    assert.notEqual(await peek.locator("img").getAttribute("src"), src);
    await print("Official");
    assert.equal(await peek.locator("img").getAttribute("src"), src);
    await snapshot("inspection-" + width);
    await p.keyboard.press("Escape");
    await peek.waitFor({state:"hidden"});
  }

  const seen = new Map();
  for (let i=1; i<=7; i++) {
    await print("Previous");
    const original = await prints();
    await print("Official");
    const official = await prints();
    assert.equal(official.length, 4);
    official.forEach(([name,w,h,url], index) => {
      seen.set(url, name);
      assert.deepEqual([name,w,h], original[index].slice(0,3));
      assert(w > 0 && h > 0 && url !== original[index][3]);
    });
    await button("Next group").tap();
    await frame.locator("nav span").filter({hasText: (i%7+1) + " / 7"}).waitFor();
  }
  assert.equal(seen.size, 25);
  assert.equal(new Set(seen.values()).size, 25);
  assert(!urls.some(u => u.includes("/cards/studies/")));
  await button("Previous group").tap();
  await frame.locator("nav span").filter({hasText: "7 / 7"}).waitFor();
  await p.keyboard.press("ArrowRight");
  await frame.locator("nav span").filter({hasText: "1 / 7"}).waitFor();
  await offers.first().focus();
  await p.keyboard.press("i");
  await peek.waitFor();
  await p.keyboard.press("Escape");
  await peek.waitFor({state:"hidden"});
  const last = hand.last().locator("button");
  await last.tap();
  await peek.waitFor();
  await peek.locator("button").tap();
  await peek.waitFor({state:"hidden"});
  const a = await offers.first().boundingBox(), b = await offers.nth(1).boundingBox();
  await p.mouse.move(a.x+a.width/2, a.y+a.height/2);
  await p.mouse.down();
  await peek.waitFor();
  await p.mouse.move(b.x+b.width/2, b.y+b.height/2);
  await peek.filter({hasText:/VIPER/}).waitFor();
  await p.mouse.up();
  await peek.waitFor({state:"hidden"});
  assert.deepEqual(await p.evaluate(() => [localStorage.getItem("bloodzone.draft-series"),
    localStorage.getItem("bloodzone.exhibition")]), ["draft probe", "match probe"]);
  await button("Menu").tap();
  await p.locator(".main-menu").waitFor();
  assert.deepEqual(errors, []);
  await p.close();
  console.log("25 pairs, four fan and offer layouts, inspection, navigation and save isolation passed");

  // A fresh normal draft must use the same print as the Official toggle.
  const game = await browser.newPage({ isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  const requests = [];
  game.on("request", req => requests.push(new URL(req.url()).pathname));
  game.on("pageerror", e => errors.push(e.message));
  await game.goto(base);
  await game.getByRole("switch", { name: "Studio broadcasts" }).tap();
  await game.getByRole("button", { name: "Draft New Team" }).tap();
  const draft = game.locator(".draft-offer img");
  await draft.first().waitFor();
  assert.equal(await draft.count(), 4);
  for (const src of await draft.evaluateAll(images => images.map(img => img.src))) {
    assert(seen.has(src), "Draft offer differs from the official print");
  }
  assert(requests.some(s => s.endsWith("/ca7/card-ink.svg")));
  assert(!requests.some(s => /\/cards\/studies\/|\/ca7\/(frame-|crest-)/.test(s)));
  assert.deepEqual(errors, []);
  await game.close();
  console.log("Default draft matches the official faces and loads no comparison assets");
}

(async () => {
  if (out) fs.mkdirSync(out, {recursive:true});
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
  try {
    await review(browser);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
