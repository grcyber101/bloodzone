// Isolated mobile Chromium checks. Optional EVIDENCE directory and BASE URL.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");

async function check(browser) {
  const p = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", error => errors.push(error.message));
  const button = name => p.getByRole("button", { name: new RegExp(name, "i") }).first();
  const tap = name => button(name).tap();
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")));
  const capture = async id => {
    if (!process.env.EVIDENCE) return;
    fs.mkdirSync(process.env.EVIDENCE, { recursive: true });
    await p.waitForTimeout(320); // Let touch feedback clear before capturing the resting state.
    await p.screenshot({ path: process.env.EVIDENCE + "/" + id + ".png" });
  };
  const touch = await p.context().newCDPSession(p);
  async function swipe(x, y, distance) {
    for (const [type, dx] of [["touchStart",0],["touchMove",distance/2],["touchMove",distance],["touchEnd",distance]]) {
      if (type !== "touchStart") await p.waitForTimeout(55);
      await touch.send("Input.dispatchTouchEvent", {type, touchPoints:type === "touchEnd" ? [] : [{x:x+dx,y}]});
    }
  }
  const base = process.env.BASE || "http://127.0.0.1:5173/";
  for (const [packs, [width, height]] of [[320,568],[360,640],[390,844],[430,932]].entries()) {
    await p.setViewportSize({width, height});
    await p.emulateMedia({ reducedMotion: packs % 2 ? "no-preference" : "reduce" });
    await p.goto(base + "?dev=progression&fixture=compete" + packs);
    await tap("Load fixture");
    await tap("Replace development");
    await button("Play Scrim").waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator(".competition output").textContent(), String(packs));
    assert(await button("Multiplayer").isDisabled());
    const art = p.locator(".campaign-art");
    assert.deepEqual(await art.evaluateAll(list => list.map(img => img.complete && img.naturalWidth > 0)), [true, true]);
    const before = await save();
    const geometry = () => p.locator(".competition-arrows button, .competition .primary").evaluateAll(nodes =>
      nodes.map(n => [n.offsetTop,n.offsetLeft,n.offsetWidth,n.offsetHeight]));
    const layout = await geometry();
    await capture(width+"-scrim");
    if (packs === 0) await p.waitForTimeout(3200);
    assert.equal(await p.locator(".campaign p").innerText(), "Practice Match");
    const play = await button("Play Scrim").boundingBox();
    await swipe(width*.7,play.y+play.height/2,-width*.4);
    await button("Play Skirmish").waitFor();
    assert.deepEqual(await geometry(), layout);
    assert.deepEqual(await save(), before);
    await swipe(width*.3,height*.35,width*.4);
    await button("Play Scrim").waitFor();
    // Separate the synthetic fling from the next tap. Chromium can suppress
    // the first click during fling cancellation even after pointerup.
    await p.waitForTimeout(350);
    await tap("Next competition");
    await button("Play Skirmish").waitFor();
    await tap("Previous competition");
    await button("Play Scrim").waitFor();
    await button("Previous competition").focus();
    await p.keyboard.press("ArrowRight");
    assert.equal(await p.locator(".campaign p").innerText(), "Gamble Trade Packs");
    assert(await button("Play Skirmish").isDisabled());
    for (const n of [1,2,3]) assert.equal(await button("Stake "+n).isDisabled(), n > packs);
    for (const r of await p.locator(".competition button").evaluateAll(nodes => nodes.map(n=>n.getBoundingClientRect().toJSON()))) {
      assert(r.left >= 0 && r.right <= width && r.bottom <= height && r.top >= 0);
    }
    await capture(width+"-skirmish");
    await p.locator('.campaign-art[data-active=true]').evaluate(img => Promise.all(img.getAnimations().map(a => a.finished)));
    assert.equal(await art.evaluateAll(list => list.map(img => getComputedStyle(img).opacity).join(",")), "0,1");
    if (packs) {
      await button("Stake "+packs).focus();
      await p.keyboard.press("Space");
      await capture(width+"-selected");
      await tap("Play Skirmish");
      await capture(width+"-confirm");
      await button("Confirm").focus();
      await p.keyboard.press("ArrowLeft");
      await button("Play Scrim").waitFor();
      await tap("Next competition");
      assert(await button("Play Skirmish").isDisabled());
      await tap("Stake "+packs);
      await tap("Play Skirmish");
      await p.keyboard.press("Escape");
      await tap("Play Skirmish");
      await p.locator(".competition h1").tap();
      if (packs > 1) {
        await tap("Play Skirmish");
        await tap("Stake 1");
        await button("Play Skirmish").waitFor();
        await tap("Stake "+packs);
      }
      await tap("Play Skirmish");
      await tap("Confirm");
      assert.deepEqual(await save(), before);
      await p.waitForTimeout(480);
      await tap("Confirm");
    } else {
      await tap("Previous competition");
      await tap("Play Scrim");
    }
    const stage = p.locator(".collision[data-ready=true]");
    await stage.waitFor();
    const start = Date.now();
    const committed = await save();
    const { franchise, mode, stake, teamId } = committed.competition;
    const names = [committed.teams.find(t => t.id === teamId).name, franchise.name];
    assert.deepEqual(await stage.locator(".collision-name").allTextContents(), names);
    assert.deepEqual(await stage.locator(".collision-coach").allTextContents(), ["Coach","Coach · "+franchise.coach]);
    assert.equal((await stage.locator(".collision-brand").textContent()).replace(/\s+/g," "), stake ? mode+" "+stake+" Trade Pack"+(stake===1?"":"s") : "Scrim");
    assert(await p.locator(".pixi-app").evaluate(node => node.inert));
    if (packs === 1) await stage.evaluate(node => { node.click(); node.click(); });
    else if (packs === 2) await p.keyboard.press("Escape");
    else {
      await p.waitForTimeout(1450);
      await capture(width+"-collision");
    }
    await stage.waitFor({state:"detached", timeout:5000});
    assert(packs===1 || packs===2 ? Date.now()-start < 2000 : Date.now()-start >= 2600);
    await p.locator("[data-renderer=ready] .lab-side.away").waitFor({timeout:30000});
    assert.deepEqual(await p.locator(".lab-side .lab-club").evaluateAll(nodes => nodes.map(n => n.textContent)), names);
    assert.equal((await save()).competition.id, committed.competition.id);
    await capture(width+"-arena");
    const after = await save();
    assert.equal(after.competition.stake, packs);
    assert.equal(after.competition.mode, packs ? "Skirmish" : "Scrim");
    if (packs) assert.equal(after.competition.tier, packs);
    assert.equal(after.competition.opponentId, after.competition.franchise.id);
    assert.equal(after.clubs[0].unopened["core-pack"] ?? 0, 0);
    assert.equal(await p.evaluate(() => localStorage.getItem("bloodzone.draft-series")), null);
    if (packs === 3) {
      await p.reload();
      await tap("My Teams");
      await tap("Enter Locker Room");
      await tap("Compete");
      await button("Resume Match").waitFor();
      assert.equal(await button("Play Scrim").count(), 0);
      assert.deepEqual((await save()).competition, after.competition);
      await tap("Resume Match");
      await p.locator("[data-renderer=ready] .lab-side.away").waitFor({timeout:30000});
      assert.equal((await save()).competition.id, after.competition.id);
    }
    console.log(width, after.competition.mode, packs, after.competition.opponentId);
  }
  assert.deepEqual(errors, []);
}
chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
