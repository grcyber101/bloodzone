// Set CAPTURE outside the repository for the optional 16-image review set.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const path = require("node:path");
const out = process.env.CAPTURE;

async function check(browser) {
  const page = await browser.newPage({ viewport: {width:390,height:844}, deviceScaleFactor:2, isMobile:true, hasTouch:true });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(20000);
  await page.addInitScript(() => {
    localStorage.setItem("bloodzone.draft-series", "isolation probe");
    localStorage.setItem("bloodzone.exhibition", "legacy probe");
    window.writes = [];
    for (const method of ["setItem","removeItem","clear"]) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (...args) {
        window.writes.push(args[0]);
        return original.apply(this,args);
      };
    }
  });
  await page.goto((process.env.BASE_URL || "http://127.0.0.1:5173/") + "?dev=franchises");
  const ready = selector => page.waitForFunction(selector => {
    const marks = [...document.querySelectorAll(selector)];
    return marks.length && marks.every(c => c.width > 0 && c.height > 0 &&
      c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((x,i) => i%4 === 3 && x > 200));
  }, selector);
  const all = page.locator(".franchise-grid article");
  await all.nth(11).waitFor();
  assert.equal(await all.count(),12);
  await ready(".lab-crest canvas");
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const items = await all.evaluateAll(nodes => nodes.map(n => {
    const button = n.querySelector("button");
    return {id:button.id,name:button.firstChild.textContent,coach:button.querySelector("span").textContent};
  }));
  await page.getByText("32px").tap();
  assert.equal((await page.locator(".lab-crest").first().boundingBox()).width,32);
  await page.getByText("32px").tap();
  const tiles = [];
  const sharp = out && require("sharp");
  if (out) require("node:fs").mkdirSync(out,{recursive:true});
  for (const [i,item] of items.entries()) {
    if (out) tiles.push(await all.nth(i).screenshot());
    await page.locator("#"+item.id).tap();
    await ready(".showcase-mark canvas");
    await page.waitForTimeout(480);
    assert.equal(await page.locator(".showcase-copy h2").textContent(),item.name);
    assert.equal(await page.locator(".showcase-copy h3").textContent(),"Coach · "+item.coach);
    assert.ok(await page.locator(".franchise-notes").evaluate(n => n.getBoundingClientRect().bottom <= innerHeight));
    if (out) await sharp(await page.screenshot()).webp({quality:89}).toFile(path.join(out,item.id+".webp"));
    await page.getByText("Roster",{exact:true}).tap();
    const hand = page.locator("[data-hand-index]");
    await hand.nth(9).waitFor();
    assert.equal(await hand.count(),10);
    assert.equal(await page.locator(".lab-roster > ol > li").count(),10);
    await hand.nth(4).press("Enter");
    await page.locator(".draft-peek").waitFor();
    await page.getByText("Profile",{exact:true}).tap();
    await page.getByText("Back",{exact:true}).tap();
  }
  await page.locator("#"+items[0].id).tap();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("heading",{name:items[11].name}).waitFor();
  await page.getByRole("button",{name:"Next franchise"}).tap();
  await page.getByRole("heading",{name:items[0].name}).waitFor();
  await page.keyboard.press("Escape");
  await all.first().waitFor();
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem("bloodzone.draft-series"),
    localStorage.getItem("bloodzone.exhibition"),window.writes]),["isolation probe","legacy probe",[]]);
  assert.deepEqual(errors,[]);
  if (out) {
    const {width,height} = await sharp(tiles[0]).metadata();
    for (let t=0;t<=3;t++) {
      const cols=t?2:4,rows=t?2:3;
      const selected=t?tiles.slice(4*t-4,4*t):tiles;
      await sharp({create:{width:cols*(width+20)+20,height:rows*(height+32)+16,channels:3,background:"#130e1a"}})
        .composite(selected.map((input,i)=>({input,left:20+(i%cols)*(width+20),top:24+Math.floor(i/cols)*(height+32)})))
        .webp({quality:92}).toFile(path.join(out,t?"0"+t+"-tier-"+t+".webp":"00-founders.webp"));
    }
  }
  console.log("12 galleries and posters, 32px sizing, wraparound, keyboard and storage isolation passed");
}

chromium.launch({executablePath:process.env.CHROME_PATH}).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode=1; });
