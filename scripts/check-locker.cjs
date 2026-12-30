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
  async function room(fixture, slot) {
    await p.goto(base + "?dev=progression&fixture=" + fixture + "&locker=" + slot);
    await tap("Load fixture");
    await tap("Replace development save");
    await button("Compete").waitFor();
    const state = await save();
    const club = state.clubs.find(c => c.slot === slot);
    const team = state.teams.find(t => t.id === club.teamId);
    assert.equal(await p.locator(".locker-stage > h2").textContent(), team.name);
    assert.equal(await p.locator(".locker dd").first().textContent(), String(club.rewards.processed.length));
    assert.equal(await p.locator(".locker-actions b").textContent(), String(club.unopened["core-pack"] || 0));
    assert.equal(await p.locator(".locker-actions small").count(), Number(!!club.offer));
    assert.equal(await p.locator(".draft-hand img").count(), 10);
    if (team.emblemId === "custom") await p.waitForFunction(() => {
      const c = document.querySelector(".locker-emblem canvas");
      return c && (c.width !== 768 || c.height !== 768);
    });
    else await p.locator(".locker-emblem svg").waitFor();
    assert.ok(await p.locator(".locker-stage > h2 span").evaluate(el =>
      el.scrollWidth <= el.parentElement.clientWidth + 1 && el.offsetHeight <= el.parentElement.clientHeight + 1));
    await p.waitForTimeout(250);
    if (process.env.CAPTURE) await p.screenshot({path:process.env.CAPTURE + "/" + fixture + "-" + slot + "-" + p.viewportSize().width + ".png"});
    console.log(team.name, fixture);
    return p.locator(".locker").evaluate(el => ["--home","--away"].map(k => el.style.getPropertyValue(k)).join());
  }
  const palettes = new Set();
  for (const [width,height,slot] of [[320,568,2],[360,640,1],[390,844,1],[430,932,3]]) {
    await p.setViewportSize({width,height});
    palettes.add(await room("showcase",slot));
    const original = await save();
    const card = await p.locator("[data-hand-index='9']").boundingBox();
    await p.mouse.move(card.x + card.width/2,card.y + card.height/2);
    await p.mouse.down();
    await p.locator(".draft-peek-held").waitFor();
    await p.mouse.move(width*.2,card.y+10);
    await p.mouse.up();
    await p.locator(".draft-peek").waitFor({state:"hidden"});
    assert.equal(await button("Team History").count(), 0);
    const packs = await p.locator(".locker-actions button").first().boundingBox();
    const record = await p.locator(".professional-record").boundingBox();
    const wall = await p.locator(".locker-wall").boundingBox();
    assert.ok(record.y >= wall.y + wall.height * .63, "Record covers the trophy cabinet");
    assert.ok(record.y + record.height < packs.y);
    assert.equal(await p.locator(".locker .pack-icon").count(), 1);
    const compete = await button("Compete").boundingBox();
    const hand = await p.locator(".draft-hand-zone").boundingBox();
    assert.ok(packs.x + packs.width < compete.x && Math.abs(packs.y - compete.y) < 1);
    assert.ok(compete.y + compete.height <= hand.y && packs.y + packs.height <= hand.y);
    assert.ok(Math.abs(hand.y + hand.height - height) < 1);
    assert.ok(Math.abs(hand.width - Math.min(width, height * .48)) < 1);
    await tap("Disband");
    await tap("Permanently disband?");
    await button("Permanently disband?").waitFor();
    await p.locator(".locker-emblem").tap();
    await button("Disband").waitFor();
    await tap("Back");
    await p.locator('.showcase[data-slot="' + slot + '"]').waitFor();
    assert.deepEqual(await save(),original);
  }
  assert.equal(palettes.size,3);
  await room("showcase",3);
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", { value:true, configurable:true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.ok(await p.locator(".locker-wall").evaluate(el =>
    el.getAnimations({subtree:true}).length > 0 && el.getAnimations({subtree:true}).every(a => a.playState === "paused")));
  await p.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await tap("Back");
  assert.equal(await p.locator(".locker-wall").count(),0);
  await p.emulateMedia({reducedMotion:"reduce"});
  await room("showcaseLegacy",2);
  assert.equal(await p.locator(".locker-wall").evaluate(el => el.getAnimations({subtree:true}).length),0);
  // Simulate an older archived snapshot only in the isolated playtest store.
  await p.evaluate(() => {
    const key = "bloodzone.dev.progression.draft-series";
    const raw = localStorage.getItem(key);
    localStorage.setItem(key, JSON.stringify({...JSON.parse(raw), archive:raw}));
  });
  const archived = await save();
  await p.reload();
  await p.getByLabel("View archived progress").tap();
  await p.getByText(/Your original save/).waitFor();
  await p.keyboard.press("Escape");
  assert.equal(await p.getByLabel("View archived progress").evaluate(el => el.closest("details").open), false);
  assert.deepEqual(await save(),archived);
  await room("showcase",2);
  const before = await save();
  await p.locator(".locker-actions button").first().tap();
  await p.locator(".trade-showcase").waitFor();
  assert.deepEqual(await save(),before);
  await room("showcaseSuspended",1);
  assert.ok(await button("Disband").isDisabled());
  assert.ok(await p.locator(".locker-actions button").first().isDisabled());
  await tap("Compete");
  await button("Resume Match").waitFor();
  await room("showcaseLocker",1);
  assert.deepEqual(await p.locator(".locker dd").allTextContents(),["0","0","0"]);
  await tap("Compete");
  await button("Play Scrim").waitFor();
  await tap("Back");
  await button("Compete").waitFor();
  assert.equal(await p.locator(".locker-stage > h2").textContent(), (await save()).teams[0].name);
  await room("showcase",1);
  await tap("Disband");
  await p.waitForTimeout(450);
  await tap("Permanently disband?");
  await p.waitForTimeout(450);
  await tap("Confirm");
  await p.locator("main.showcase").waitFor();
  assert.equal((await save()).teams.length,2);
  assert.equal(await p.evaluate(() => localStorage.getItem("bloodzone.draft-series")), null);
  assert.deepEqual(errors, []);
  console.log("Locker browser checks passed");
}

chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
