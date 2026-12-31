// Run against Vite or Pages with BASE and CHROME_PATH. All storage is disposable.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = process.env.BASE || "http://127.0.0.1:5173/";
const key = "bloodzone.dev.progression.draft-series";
const live = "bloodzone.draft-series";

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    reducedMotion: "reduce", storageState: { cookies: [], origins: [{ origin: new URL(base).origin,
      localStorage: [{ name: live, value: "untouched" }] }] } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const tap = name => page.getByRole("button", { name, exact: true }).tap();
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  const teams = page.locator(".main-menu-team");
  const primary = page.locator(".main-menu .primary");
  const team = slot => page.locator('.main-menu-team[data-slot="' + slot + '"]');
  const logos = async () => page.waitForFunction(() => [...document.querySelectorAll(".main-menu-team canvas")]
    .every(c => c.width !== 192 || c.height !== 192));
  async function fixture(id, slots, action) {
    await page.goto(base + "?dev=progression&fixture=" + id);
    await tap("Load fixture");
    await tap("Replace development save");
    if (id.startsWith("showcase")) await tap("Menu");
    await primary.waitFor();
    assert.equal(await primary.textContent(), action);
    assert.equal(await primary.isDisabled(), slots.length === 3);
    assert.equal(await page.getByText("My Teams", { exact: true }).count(), 0);
    assert.deepEqual(await teams.evaluateAll(nodes => nodes.map(n => Number(n.dataset.slot))), slots);
    const state = await save();
    for (const slot of slots) {
      const club = state.clubs.find(c => c.slot === slot);
      const entry = state.teams.find(t => t.id === club.teamId);
      assert.equal(await team(slot).textContent(), entry.name);
      await team(slot).locator(entry.emblemId === "custom" ? "canvas" : "svg").waitFor();
    }
    await logos();
    console.log(id, action, slots);
  }
  await fixture("fresh", [], "Draft New Team");
  await fixture("showcaseDraft", [1], "Continue Draft");
  await fixture("showcaseRegistration", [1], "Continue Registration");
  await fixture("teamsAndSeries", [1, 2], "Continue Qualifying");
  await fixture("showcaseGap", [1, 3], "Draft New Team");
  await team(3).tap();
  await page.locator(".locker-stage > h2").waitFor();
  assert.equal(await page.locator(".locker-stage > h2").textContent(), "Iron Vipers");
  await tap("Back");
  await team(3).waitFor();
  assert(await team(3).evaluate(node => node === document.activeElement));
  await fixture("proReview", [1, 2, 3], "Draft New Team");
  const original = await save();
  for (const [width, height] of [[320,568], [360,640], [390,844], [430,932]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    assert(await teams.evaluateAll(nodes => nodes.every(button => {
      const label = button.querySelector("b");
      const bounds = button.getBoundingClientRect();
      return button.offsetHeight >= 44 && bounds.top >= 0 && bounds.bottom < innerHeight &&
        label.firstElementChild.scrollWidth <= label.clientWidth + 1 &&
        label.firstElementChild.offsetHeight <= label.clientHeight + 1;
    })), "Team names or touch targets at " + width);
    if (process.env.EVIDENCE) await page.screenshot({ path: process.env.EVIDENCE + "/teams-" + width + ".png" });
  }
  for (const slot of [1, 2, 3]) {
    const palette = await team(slot).evaluate(el => ["--team-a", "--team-b"].map(k => el.style.getPropertyValue(k)));
    if (slot === 2) await team(slot).press("Enter");
    else await team(slot).tap();
    await page.locator(".locker-stage > h2").waitFor();
    const id = original.clubs.find(c => c.slot === slot).teamId;
    assert.equal(await page.locator(".locker-stage > h2").textContent(), original.teams.find(t => t.id === id).name);
    assert.deepEqual(await page.locator(".locker").evaluate(el =>
      ["--home", "--away"].map(k => el.style.getPropertyValue(k))), palette);
    await tap("Back");
    await team(slot).waitFor();
    assert(await team(slot).evaluate(el => el === document.activeElement));
    assert.deepEqual(await save(), original);
  }
  await team(2).tap();
  await tap("Disband");
  await page.waitForTimeout(450);
  await tap("Permanently disband?");
  await page.waitForTimeout(450);
  await tap("Confirm");
  await primary.waitFor();
  assert(await primary.isEnabled());
  assert.deepEqual(await teams.evaluateAll(nodes => nodes.map(n => n.dataset.slot)), ["1", "3"]);
  assert.deepEqual((await save()).teams, original.teams.filter(t =>
    t.id !== original.clubs.find(c => c.slot === 2).teamId));
  await fixture("fresh", [], "Draft New Team");
  await page.evaluate(() => localStorage.setItem("bloodzone.dev.progression.exhibition", "bad"));
  await page.reload();
  await tap("Continue playtest"); // A fresh fixture leaves no saved Coach after reload.
  await tap("Match Recovery");
  await page.getByText("Clear unreadable match save").waitFor();
  await fixture("rewardPending", [1], "Draft New Team");
  // A separately saved win outlives a lost Coach record. It must not deadlock new competition.
  const old = "bloodzone.dev.progression.exhibition";
  const source = await page.evaluate(([key, old]) => {
    localStorage.removeItem(key);
    return localStorage.getItem(old);
  }, [key, old]);
  assert(JSON.parse(source).rewardEligible);
  await page.reload();
  await tap("Continue playtest");
  await tap("Match Recovery");
  await tap("Archive result");
  await tap("Main Menu");
  assert.equal(await page.evaluate(k => localStorage.getItem(k), old), source);
  await page.setViewportSize({ width: 320, height: 568 });
  await tap("Match Recovery");
  await tap("Archive result");
  await page.waitForTimeout(450);
  await tap("Forfeit reward?");
  if (process.env.EVIDENCE) await page.screenshot({ path: process.env.EVIDENCE + "/orphan-result.png" });
  await page.waitForTimeout(450);
  await tap("Confirm archive");
  await primary.waitFor();
  assert.equal(await page.getByRole("button", { name: "Match Recovery" }).count(), 0);
  assert.equal(await page.evaluate(k => localStorage.getItem(k), old), null);
  assert.deepEqual(await page.evaluate(k => Object.keys(localStorage)
    .filter(name => name.startsWith(k + ".recovery.")).map(name => localStorage.getItem(name)), old), [source]);
  assert.equal(await save(), null);
  assert.equal(await page.evaluate(k => localStorage.getItem(k), live), "untouched");
  assert.deepEqual(errors, []);
  console.log("Direct locker access, colours, focus return, save isolation and recovery passed");
}

chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
