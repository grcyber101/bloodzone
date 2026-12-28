// Isolated fault injection and recovery checks. Set VIDEO to a directory for a silent recording.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");

async function check(browser) {
  const viewport = { width: 390, height: 844 };
  const p = await browser.newPage({ viewport, hasTouch: true, isMobile: true,
    recordVideo: process.env.VIDEO ? { dir: process.env.VIDEO, size: viewport } : undefined });
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  const base = process.env.BASE || "http://127.0.0.1:5173/";
  const tap = label => p.getByRole("button", { name: new RegExp(label,"i") }).first().tap();
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")));
  const stage = p.locator(".collision[data-ready=true]");
  const arena = p.locator(".pixi-app:not([inert]) [data-renderer=ready] .lab-side.away");
  await p.addInitScript(() => {
    localStorage.setItem("bloodzone.draft-series", "untouched");
    window.seenIntro = false;
    new MutationObserver(() => { if (document.querySelector(".collision")) window.seenIntro = true; })
      .observe(document, { subtree:true, childList:true });
    window.contexts = [];
    window.AudioContext = class extends AudioContext {
      constructor() { super(); window.contexts.push(this); }
    };
  });
  async function load(id = "compete3") {
    await p.goto(base + "?dev=progression&fixture=" + id);
    await tap("Load fixture");
    await tap("Replace development");
  }
  async function commit() {
    await tap("Next competition");
    await tap("Stake 2");
    await tap("Play Skirmish");
    await p.waitForTimeout(650);
    await tap("Confirm");
  }
  async function open() {
    await tap("My Teams");
    await tap("Enter Locker Room");
    await tap("Compete");
  }
  const hide = value => p.evaluate(hidden => {
    Object.defineProperty(document,"hidden",{ configurable:true, value:hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  },value);

  if (process.env.VIDEO) {
    await load();
    await p.waitForTimeout(1200);
    await commit();
    await stage.waitFor();
    await arena.waitFor();
    await p.waitForTimeout(1400);
    await p.close();
    console.log(await p.video().path());
    return;
  }

  await load();
  await p.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key.endsWith("draft-series") && JSON.parse(value).competition) throw Error("blocked write");
      write.call(this, key, value);
    };
  });
  await commit();
  await p.locator(".exhibition-notice").waitFor();
  assert(!(await read()).competition);
  assert.equal((await read()).clubs[0].unopened["core-pack"],3);
  assert.equal(await arena.count(),0);
  assert.equal(await p.evaluate(() => window.seenIntro),false);
  console.log("Failed transaction stays out of broadcast and arena");

  await load();
  await commit();
  await stage.waitFor();
  const saved = await read();
  assert.equal(saved.clubs[0].unopened["core-pack"],1);
  await p.reload();
  await open();
  await tap("Resume Match");
  await arena.waitFor();
  assert.deepEqual((await read()).competition, saved.competition);
  assert.equal(await p.evaluate(() => window.seenIntro),false);
  console.log("Reload resumes unchanged committed match directly");

  // Stall only the collision plate. Reload before the artwork is available.
  const plate = "**/draft/draftBurst.webp";
  let requested = false;
  // Leave the request pending until navigation cancels it.
  await p.route(plate, () => { requested = true; });
  await load();
  await commit();
  await p.locator("#broadcast[open]").waitFor();
  assert(requested);
  const preparing = await read();
  assert.equal(preparing.competition.stake,2);
  assert.equal(await p.evaluate(() => window.seenIntro),false);
  await p.reload({waitUntil:"domcontentloaded"});
  await p.unroute(plate);
  await open();
  await tap("Resume Match");
  await arena.waitFor();
  assert.deepEqual(await read(),preparing);
  assert.equal(await p.evaluate(() => window.seenIntro),false);
  console.log("Interrupted preparation resumes directly with original stake");

  await load("rewardProcessed");
  await open();
  await p.locator(".exhibition-options h2").waitFor();
  assert.equal(await p.evaluate(() => window.seenIntro),false);
  console.log("Outstanding legacy result retains priority");

  await load();
  await commit();
  await stage.waitFor();
  await hide(true);
  await p.waitForTimeout(3400);
  assert(await stage.isVisible());
  assert.equal(await p.evaluate(() => contexts.at(-1).state),"suspended");
  await hide(false);
  await stage.tap();
  await arena.waitFor();
  assert(await p.evaluate(() => contexts.every(c => c.state === "closed")));
  console.log("Visibility pause, touch skip and audio cleanup");

  await load();
  await p.evaluate(() => {
    localStorage.setItem("bloodzone.dev.progression.audio.v1", JSON.stringify({ muted:true }));
    window.contexts.length = 0;
  });
  await commit();
  await stage.waitFor();
  assert.equal(await p.evaluate(() => contexts.length),0);
  await stage.tap();
  await arena.waitFor();
  console.log("Isolated mute preference");

  for (const fault of ["playback","art"]) {
    if (fault === "art") await p.route("**/draft/draftBurst.webp", route => route.abort());
    await load();
    if (fault === "playback") await p.evaluate(() => {
      const animate = Element.prototype.animate;
      Element.prototype.animate = function(...args) {
        if (this.matches(".territory")) { window.injected = true; throw Error("animation unavailable"); }
        return animate.apply(this,args);
      };
    });
    await commit();
    const snapshot = await read();
    await arena.waitFor();
    if (fault === "playback") assert(await p.evaluate(() => window.injected));
    else assert.equal(await p.evaluate(() => window.seenIntro),false);
    assert.deepEqual((await read()).competition, snapshot.competition);
    assert.equal((await read()).clubs[0].unopened["core-pack"],1);
    assert.equal(await p.evaluate(() => localStorage.getItem("bloodzone.draft-series")),"untouched");
    console.log(fault,"failure retains the match and one deduction");
  }
  assert.deepEqual(errors, []);
  await p.close();
}

chromium.launch({executablePath:process.env.CHROME_PATH}).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
