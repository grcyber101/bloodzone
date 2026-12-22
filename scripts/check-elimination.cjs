// Run against local Vite using the same optional Playwright setup as check-trade.cjs.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(18000);
  const button = name => page.getByRole("button", { name, exact: true });
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")));
  const snap = name => process.env.CAPTURE && page.screenshot({ path: process.env.CAPTURE + "/" + name + ".png" });
  const stadium = page.locator('[data-tone="eliminated"]');
  const menu = button("Draft New Team");
  const studio = page.locator(".studio-next");
  await page.addInitScript(() => {
    window.stings = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (Math.abs(this.buffer?.duration - 2.64) < .001) window.stings++;
      return start.apply(this, args);
    };
  });
  async function fixture(id) {
    await page.goto("http://127.0.0.1:5173/?dev=progression&fixture=" + id);
    await page.locator("select").waitFor();
    assert.equal(await page.locator("select").inputValue(), id);
    await button("Load fixture").tap();
    await button("Replace development save").tap();
  }
  await fixture("eliminatedWithTeams");
  await stadium.waitFor();
  await page.waitForTimeout(2800);
  await snap("stadium");
  assert.equal(await page.evaluate(() => window.stings), 1);
  const before = await save();
  assert.equal(before.campaignSlot, undefined);
  assert.equal(before.teams.length, 2);
  assert.equal(await stadium.locator('[data-kind="loss"] [data-lit="true"]').count(), 3);
  assert.equal(await stadium.locator('[data-kind="win"] [data-lit="true"]').count(), 4);
  assert.equal(await stadium.locator("[data-hand-index]").count(), 10);
  await stadium.locator("[data-hand-index]").first().press("Enter");
  await page.locator(".draft-peek").waitFor();
  await page.keyboard.press("Escape");
  await page.reload();
  await button("Continue Qualifying").tap();
  await stadium.waitFor();
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.stings), 0);
  assert.deepEqual((await save()).series, before.series);
  await button("Continue").tap();
  await studio.waitFor();
  assert.equal((await save()).series, null);
  assert.deepEqual((await save()).clubs, before.clubs);
  assert.deepEqual((await save()).teams, before.teams);
  let captionBounds;
  for (const [index, speaker] of ["max", "nikki", "max", "nikki"].entries()) {
    await button("Next line").waitFor();
    assert.equal(await page.locator(".playhouse").getAttribute("data-speaker"), speaker);
    const bounds = await page.locator(".studio-caption strong, .studio-caption small").evaluateAll(nodes =>
      nodes.map(node => [node.offsetTop, node.offsetLeft, node.offsetWidth, node.offsetHeight]));
    assert.equal(bounds.length, 2);
    captionBounds ??= bounds;
    assert.deepEqual(bounds, captionBounds, "Nameplate and Next must stay anchored across beats");
    assert.equal(await page.locator(".studio-copy span").last().textContent(), [
      "Well, Coach... that's three defeats. And in BLOODZONE, three strikes means you're OUT!",
      "Look on the bright side, Max. Some of them are still alive.",
      "That's show business, baby! But there's always room for another team in the BLOODZONE.",
      "Better luck next time, Coach. We'll be watching.",
    ][index]);
    if (!index) await snap("farewell");
    await button("Next line").tap();
  }
  await page.locator(".studio-finale").waitFor();
  await page.waitForTimeout(1030);
  await snap("outro");
  assert.match(await page.locator(".studio-finale").textContent(), /Next victim, Please!/i);
  await menu.waitFor();
  await menu.tap();
  await page.locator(".studio-next").waitFor();
  assert.equal((await save()).campaignSlot, 3);
  await fixture("farewell");
  await button("Skip dialogue").tap();
  await menu.waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 568 });
  await fixture("interruptedElimination");
  await stadium.waitFor();
  await snap("short");
  assert.equal(await page.evaluate(() => window.stings), 0);
  await button("Main menu").tap();
  await menu.waitFor();
  await page.getByRole("switch", { name: "Studio broadcasts" }).tap();
  await page.evaluate(() => localStorage.setItem("bloodzone.dev.progression.audio.v1", JSON.stringify({ muted: true })));
  await fixture("thirdDefeat");
  await stadium.waitFor();
  await page.waitForTimeout(450);
  assert.equal(await page.evaluate(() => window.stings), 0);
  assert.equal(await stadium.locator(".arena-gate").evaluate(el => el.getAnimations().length), 0);
  await button("Continue").tap();
  await menu.waitFor();
  await page.getByRole("switch", { name: "Studio broadcasts" }).tap();
  await page.setViewportSize({ width: 430, height: 932 });
  await fixture("eliminated");
  await stadium.waitFor();
  await snap("tall");
  await button("Continue").tap();
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(220);
    await button("Next line").tap();
  }
  await page.locator(".studio-finale").waitFor();
  await menu.waitFor();
  await fixture("eliminated");
  await button("Continue").tap();
  await studio.waitFor();
  await page.reload();
  await page.getByRole("button", { name: "Continue playtest" }).tap();
  await menu.waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("bloodzone.draft-series")), null);
  assert.deepEqual(errors, []);
  console.log("Elimination browser checks passed");
}

chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
