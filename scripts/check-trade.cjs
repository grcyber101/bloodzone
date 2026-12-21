// Optional Chromium integration check. Uses an isolated browser and development fixtures only.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true,
    isMobile: true, reducedMotion: "reduce" });
  page.setDefaultTimeout(12000);
  const touch = await page.context().newCDPSession(page);
  const hit = name => page.getByRole("button", { name: new RegExp(name, "i") }).first().tap();
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")));
  const table = page.locator(".trade-target");
  const confirm = page.locator(".trade-actions .complete-enter");
  async function commitTrade() {
    const before = await save();
    assert.equal(await confirm.textContent(), "Trade");
    await confirm.click();
    assert.equal(await confirm.textContent(), "Confirm");
    assert.deepEqual(await save(), before);
    await page.waitForTimeout(450);
    await confirm.click();
  }
  async function fixture(id) {
    await page.goto("http://127.0.0.1:5173/?dev=progression");
    if (await save()) await hit("Progression Fixtures");
    await page.locator("select").first().selectOption(id);
    await hit("Load fixture");
    await hit("Replace development");
  }
  async function incoming(index) {
    await page.locator(".trade-showcase button").nth(index).tap();

    await table.waitFor();
  }
  async function handPoint(index) {
    const start = await page.evaluate(index => {
      const box = document.querySelector(".draft-hand").getBoundingClientRect();
      for (let y = box.y + 35; y < box.bottom; y += 6)
        for (let x = box.x + 5; x < box.right; x += 3)
          if (document.elementFromPoint(x,y)?.closest("[data-hand-index]")?.dataset.handIndex === String(index))
            return { x: x + 3, y };
    }, index);
    assert(start);
    return start;
  }
  async function drag(index, result) {
    const start = await handPoint(index);
    const box = await table.boundingBox();
    const send = (type, point) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
    await send("touchStart", start);
    await send("touchMove", { x: start.x, y: start.y - 65 });
    await page.locator(".trade-drag").waitFor();
    await send("touchMove", { x: result === "outside" ? 4 : box.x + 35, y: box.y + 50 });
    if (result !== "outside") await page.locator('[data-over="true"]').waitFor();
    await send(result === "cancel" ? "touchCancel" : "touchEnd");
    await page.locator(".trade-drag").waitFor({state:"hidden"});
  }
  await fixture("qualified");
  await hit("Continue Registration");
  await hit("Register this team");
  await page.locator(".studio-next").waitFor();
  const first = await save();
  await page.reload();
  await hit("Continue Registration");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (let i = 0; i < 6; i++) {
    await hit("Next line");
  }
  await page.locator(".studio-finale").waitFor();
  assert.match(await page.locator(".studio-finale").textContent(), /Register Your Team/i);
  assert.equal(await page.locator(".studio-proceed").count(), 0);
  await page.locator(".trade-showcase").waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await hit("Continue Registration");
  await page.locator(".trade-showcase").waitFor();
  assert.equal(await page.locator(".trade-fan [data-hand-index]").count(), 10);
  assert.equal(await page.locator(".disband-team").count(), 0);
  await page.locator('[data-hand-index="3"]').focus();
  await page.keyboard.press("Enter");
  await page.locator("dialog.franchise-inspection[open]").waitFor();
  await page.keyboard.press("Escape");
  const card = await page.locator(".trade-showcase button").first().boundingBox();
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: card.x+30, y: card.y+40 }] });
  await page.locator("dialog.franchise-inspection[open]").waitFor();
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.locator("dialog.franchise-inspection[open]").waitFor({ state: "hidden" });
  await page.locator(".trade-showcase").waitFor();
  await incoming(0);
  await hit("^Back$");
  await incoming(1);
  await page.locator(".trade-arrival").tap();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.equal(await confirm.count(), 0);
  assert.deepEqual((await save()).signing, first.signing);
  await page.locator('[data-hand-index="3"]').focus();
  await page.keyboard.press("Enter");
  await page.locator(".trade-target [data-dealt]").waitFor();
  assert(await confirm.isEnabled());
  await table.tap();
  const point = await handPoint(8);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.locator("dialog.franchise-inspection[open]").waitFor();
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.locator("dialog.franchise-inspection[open]").waitFor({state:"hidden"});
  assert.equal(await confirm.count(), 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.touchscreen.tap(point.x, point.y);
  await page.locator(".trade-target [data-dealt]").waitFor();
  await page.locator(".trade-target [data-dealt]").evaluate(face =>
    Promise.all(face.getAnimations().map(animation => animation.finished)));
  assert.equal(await page.locator('[data-hand-index="8"]').count(), 0);
  assert.equal(await page.locator(".trade-fan li").count(), 9);
  await confirm.dblclick();
  assert.equal(await confirm.textContent(), "Confirm");
  await page.locator("h2").first().click();
  assert.equal(await confirm.textContent(), "Trade");
  await table.click();
  const returned = page.locator('[data-hand-index="8"]');
  await returned.waitFor();
  assert(await returned.evaluate(async button => {
    const animation = button.parentElement.getAnimations().find(a => a.animationName === "trade-return");
    if (!animation) return false;
    await animation.finished;
    return true;
  }));
  assert.equal(await page.locator(".trade-fan li").count(), 10);
  assert.equal(await confirm.count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const result of ["outside", "cancel"]) {
    await drag(3, result);
    assert.equal(await confirm.count(), 0);
  }
  await drag(8, "inside");
  assert.equal(first.series.roster[3], first.series.roster[8]);
  assert.deepEqual((await save()).series.roster, first.series.roster);
  assert(await confirm.isEnabled());
  await commitTrade();
  await page.locator('[data-phase="review"]').waitFor();
  assert.deepEqual((await save()).signing, {position:8, incoming:first.signing.cards[1]});
  await page.reload();
  await hit("Continue Registration");
  const name = page.locator("input[name=teamName]");
  await name.fill("  星 Wolves #7  ");
  for (const [category, count] of [["foundation",8],["background",9],["decoration",13],["insignia",24]]) {
    await hit("^" + category + "$");
    const tiles = page.locator(".mark-strip button");
    assert.equal(await tiles.count(), count);
    await tiles.last().tap();
    if (category === "background" || category === "decoration") await hit("^None$");
  }
  const chosen = (await save()).registration.identity;
  assert.equal(chosen.background, "none");
  assert.equal(chosen.decoration, "none");
  await hit("^Next component$");
  assert.equal((await save()).registration.identity.insignia, "skull");
  await hit("^Previous component$");
  assert.equal((await save()).registration.identity.insignia, chosen.insignia);
  await hit("^Colours$");
  await hit("primary gold");
  assert(await page.getByLabel("secondary gold").isDisabled());
  await hit("secondary cobalt");
  await hit("Randomise Logo");
  const edited = await save();
  assert.equal(edited.registration.identity.primary, "gold");
  assert.equal(edited.registration.identity.secondary, "cobalt");
  assert.equal(edited.registration.identity.name, "  星 Wolves #7  ");
  await page.reload();
  await hit("Continue Registration");
  await name.waitFor();
  assert.deepEqual((await save()).registration, edited.registration);
  assert.equal(await page.locator(".trade-fan li").count(), 10);
  const register = page.locator(".identity-stage .arcade");
  await register.dblclick();
  assert.equal(await register.textContent(), "Confirm Registration");
  await name.tap();
  assert.equal(await register.textContent(), "Register Team");
  await register.tap();
  await page.waitForTimeout(450);
  await register.tap();
  await page.locator('.identity-stage[data-registered="true"]').waitFor();
  const result = await save();
  assert.equal(result.teams.length, 1);
  assert.equal(result.teams[0].id, edited.series.id);
  assert.equal(result.teams[0].name, "星 Wolves #7");
  assert.equal(result.clubs[0].slot, edited.campaignSlot);
  const expected = [...edited.series.roster];
  expected[8] = first.signing.cards[1];
  assert.deepEqual(result.teams[0].roster, expected);
  assert.deepEqual(result.teams[0].foundingRoster, edited.series.roster);
  await hit("^Continue$");
  await hit("My Teams");
  await hit("Enter Locker Room");
  await page.locator(".locker-emblem canvas").waitFor();
  await page.reload();
  await hit("My Teams");
  await hit("Enter Locker Room");
  await page.locator(".locker-emblem canvas").waitFor();
  assert.deepEqual((await save()).teams, result.teams);

  await fixture("registrationFailure");
  await hit("Continue Registration");
  await register.tap();
  await page.waitForTimeout(450);
  await register.tap();
  await page.getByText(/Registration not saved/i).waitFor();
  assert.equal((await save()).teams.length, 0);
  await register.tap();
  await page.waitForTimeout(450);
  await register.tap();
  await page.locator('.identity-stage[data-registered="true"]').waitFor();

  await fixture("tradeFailure");
  await hit("Continue Registration");
  await incoming(0);
  await drag(3, "inside");
  const original = await save();
  await commitTrade();
  await page.locator(".trade-actions [role=alert]").waitFor();
  assert.deepEqual(await save(), original);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await commitTrade();
  await page.locator('[data-phase="impact"]').waitFor();
  await page.reload();
  await hit("Continue Registration");
  await page.locator('[data-phase="review"]').waitFor();

  await fixture("severalPacks");
  await hit("My Teams");
  await hit("Enter Locker Room");
  await hit("Trade Packs");
  await hit("Open Trade Pack");
  await incoming(0);
  await drag(3, "inside");
  const pack = (await save()).clubs[0].offer;
  await commitTrade();
  await page.getByRole("button", {name: /Return to Team/i}).click();
  await page.locator(".locker-emblem").waitFor();
  assert.equal((await save()).teams[0].roster[3], pack.cards[0]);
  await page.getByRole("button", {name: /Trade Packs/i}).click();
  await hit("Open Trade Pack");
  await page.getByRole("button", {name: /Decline Transfer/i}).press("Enter");
  await page.locator(".trade-warning").waitFor();
  await hit("Really decline");
  await page.locator(".trade-fan").tap();
  await hit("Close card");
  await hit("Decline Transfer");
  await page.waitForTimeout(450);
  await hit("Really decline");
  await page.waitForTimeout(450);
  await hit("^Confirm$");
  await page.locator(".locker-emblem").waitFor();
  const final = await save();
  assert.equal(final.clubs[0].offer, null);
  assert.equal(final.clubs[0].unopened["core-pack"], 1);
  await fixture("qualified");
  const studio = page.getByRole("switch", { name: "Studio broadcasts" });
  assert.equal(await studio.getAttribute("aria-checked"), "true");
  await studio.tap();
  await page.reload();
  assert.equal(await studio.getAttribute("aria-checked"), "false");
  await hit("Continue Registration");
  await hit("Register this team");
  await page.locator(".trade-showcase").waitFor();
  assert.equal((await save()).registrationStep, undefined);
  assert.equal(await page.evaluate(() => localStorage.getItem("bloodzone.studio-broadcasts")), null);
  assert.equal(await page.evaluate(() => localStorage.getItem("bloodzone.draft-series")), null);
  console.log("Trade browser checks passed");
}

chromium.launch({executablePath: process.env.CHROME_PATH}).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
