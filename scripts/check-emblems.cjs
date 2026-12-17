// Optional browser checks against the local Vite server, in a fresh Chromium profile.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");

async function check(browser) {
  const page = await browser.newPage({viewport: {width: 360, height: 640}, hasTouch: true, isMobile: true});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    if (location.search !== "?dev=emblems") return;
    localStorage.setItem("bloodzone.draft-series", "untouched");
    window.writes = 0;
    for (const key of ["setItem","removeItem","clear"]) {
      const original = Storage.prototype[key];
      Storage.prototype[key] = function(...args) { window.writes++; return original.apply(this, args); };
    }
  });
  await page.goto("http://127.0.0.1:5173/?dev=emblems");
  const main = page.locator("figure canvas").first();
  await main.waitFor();
  const ready = () => page.waitForFunction(() => document.querySelector("figure canvas")
    .getContext("2d").getImageData(256,256,1,1).data[3] > 0);
  await ready();
  const original = await main.evaluate(c => c.toDataURL());
  for (const [width,height] of [[360,640],[390,844],[430,932]]) {
    await page.setViewportSize({width,height});
    assert.deepEqual(await page.locator("figure canvas").evaluateAll(nodes => nodes.map(n => n.clientWidth)),[256,128,64,32]);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  const hit = name => page.getByRole("button", {name, exact:true}).tap();
  for (const name of ["Dark","Light","Broadcast"]) {
    await hit(name);
    assert.equal(await page.locator("[data-ground]").getAttribute("data-ground"), name);
  }
  await hit("primary gold");
  assert(await page.getByLabel("secondary gold").isDisabled());
  await hit("secondary lime");
  assert(await page.getByLabel("primary lime").isDisabled());
  for (const key of ["background", "decoration"]) await page.getByLabel(key,{exact:true}).selectOption("none");
  await page.waitForFunction(() => [...document.querySelectorAll("canvas[data-layer=decoration],canvas[data-layer=background]")]
    .every(c => !c.getContext("2d").getImageData(0,0,144,144).data.some(Boolean)));
  await hit("Randomise Emblem");
  await hit("Reset");
  await page.waitForFunction(url => document.querySelector("figure canvas").toDataURL() === url, original);

  const metrics = await page.evaluate(async () => {
    const { layers, reference, randomEmblem } = await import("/src/ui/emblems/emblem.ts");
    const { createEmblemRenderer } = await import("/src/ui/emblems/renderEmblem.ts");
    const draw = createEmblemRenderer();
    const size = 128;
    let combinations = 0;
    const pixels = canvas => canvas.getContext("2d").getImageData(0,0,size,size).data;
    for (const foundation of Object.keys(layers.foundation)) {
      let mask;
      for (const background of Object.keys(layers.background)) {
        const tile = await draw({...reference, foundation, background},size,"background");
        const alpha = pixels(tile).filter((_,i) => i%4 === 3);
        if (alpha[0] || (background === "none" ? alpha.some(Boolean) : !alpha[size*64+64]))
          throw Error("Unexpected interior");
        if (background !== "none") {
          mask ??= alpha;
          if (!alpha.every((a,i) => a === mask[i])) throw Error("Pattern escaped mask");
        }
        for (const decoration of Object.keys(layers.decoration))
          for (const insignia of Object.keys(layers.insignia)) {
            const c = await draw({...reference,foundation,background,decoration,insignia},size);
            const data = pixels(c);
            if (!data[(size*64+64)*4+3] || data[3]) throw Error("Bad composition");
            c.width = 0;
            combinations++;
          }
      }
    }
    const baseline = (await draw(reference, size)).toDataURL();
    const start = performance.now();
    for (let i=0; i<40; i++) (await draw(randomEmblem(),size)).width = 0;
    if ((await draw(reference,size)).toDataURL() !== baseline) throw Error("Unstable after cache turnover");
    return {combinations, randomChanges:40, elapsedMs:Math.round(performance.now()-start), writes:window.writes,
      sentinel:localStorage.getItem("bloodzone.draft-series"), canvases:document.querySelectorAll("canvas").length};
  });
  console.log(metrics);
  assert.equal(metrics.combinations,192);
  assert.equal(metrics.writes,0);
  assert.equal(metrics.sentinel,"untouched");
  assert.equal(metrics.canvases,8);
  await page.evaluate(() => localStorage.clear());
  await hit("Menu");
  await page.getByRole("button",{name:/Draft New Team/i}).waitFor();
  assert.deepEqual(errors,[]);
}

chromium.launch({executablePath:process.env.CHROME_PATH}).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
