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
  const slot = n => p.locator(".showcase nav button").nth(n - 1).tap();
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem("bloodzone.dev.progression.draft-series")));
  const expectSlot = async n => {
    await p.locator('.showcase[data-slot="' + n + '"]').waitFor();
    const state = await save();
    assert.equal(await p.locator(".showcase header b").count(), 0);
    assert.equal(await p.locator(".showcase nav [aria-current]").textContent(), String(n));
    const club = state?.clubs.find(c => c.slot === n);
    if (club) {
      const team = state.teams.find(t => t.id === club.teamId);
      assert.equal(await p.locator(".showcase h2").textContent(), team.name);
      assert.equal(await p.locator(".showcase dd").first().textContent(), String(club.rewards.processed.length));
      if (team.emblemId === "custom") {
        await p.waitForFunction(() => {
          const c = document.querySelector(".showcase-mark:not([hidden]) canvas");
          return c && (c.width !== 768 || c.height !== 768);
        });
      }
    } else assert.equal(await p.locator(".showcase dd").count(), 0);
  };
  async function fixture(name) {
    await p.goto(base + "?dev=progression&fixture=" + name);
    await tap("Load fixture");
    await tap("Replace development save");
    await expectSlot(1);
    console.log(name);
  }
  async function capture(name) {
    await p.waitForTimeout(480);
    assert.equal(await p.locator(".showcase-copy h2 span").evaluate(el => el.scrollWidth <= el.parentElement.clientWidth + 1 && el.offsetHeight <= el.parentElement.clientHeight + 1), true);
    const mark = await p.locator(".showcase-mark:not([hidden])").boundingBox();
    const prev = await p.locator('[aria-label="Previous franchise"]').boundingBox();
    const next = await p.locator('[aria-label="Next franchise"]').boundingBox();
    assert.ok(prev.x + prev.width < mark.x && mark.x + mark.width < next.x);
    if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE + "/" + name + ".png" });
  }
  await p.addInitScript(() => {
    window.stings = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (Math.abs(this.buffer?.duration - .43) < .001) window.stings++;
      return start.apply(this, args);
    };
  });
  await fixture("showcase");
  const original = await save();
  const touch = await p.context().newCDPSession(p);
  const swipe = (type, x) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: x ? [{ x, y: 280 }] : [] });
  await swipe("touchStart", 300);
  await swipe("touchMove", 190);
  await p.waitForTimeout(75);
  await swipe("touchMove", 95);
  await p.waitForTimeout(140);
  await swipe("touchEnd");
  await expectSlot(2);
  assert.match(await p.locator(".showcase-copy p").textContent(), /1 Trade Pack .*Offer pending/);
  await tap("Next franchise");
  await expectSlot(3);
  await tap("Previous franchise");
  await expectSlot(2);
  for (let i = 0; i < 23; i++) await p.keyboard.press("ArrowRight");
  await expectSlot(1);
  assert.equal(await p.locator(".showcase canvas").count(), 3);
  for (const [width, height] of [[320,568],[360,640],[390,844],[430,932]]) {
    await p.setViewportSize({width, height});
    for (const n of [1,2,3]) {
      await slot(n);
      await expectSlot(n);
      await capture("showcase-" + width + "-" + n);
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.addStyleTag({ content: ".showcase-frame { inset: 47px 0 34px !important; }" });
  await capture("showcase-safe");
  await slot(2);
  await tap("Enter Locker Room");
  await p.locator(".locker-stage > h2").waitFor();
  assert.match(await p.locator(".locker-stage > h2").textContent(), /Iron Vipers/);
  assert.equal(await p.locator(".draft-hand li").count(), 10);
  await p.locator(".locker-actions small").waitFor();
  await tap("Back");
  await expectSlot(2);
  await capture("showcase-back");
  assert.deepEqual(await save(), original);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.evaluate(() => localStorage.setItem("bloodzone.dev.progression.audio.v1", JSON.stringify({ muted: true })));
  await fixture("showcaseGap");
  await slot(3);
  await expectSlot(3);
  await slot(2);
  await expectSlot(2);
  assert.equal(await p.evaluate(() => window.stings), 0);
  assert.equal(await p.locator(".showcase").evaluate(el => el.getAnimations({subtree:true}).length), 0);
  await capture("vacant");
  await tap("Draft New Team");
  await p.locator(".studio-next").waitFor();
  assert.equal((await save()).campaignSlot, 2);
  for (const [id,label,target] of [
    ["Draft","Continue Draft",".draft-offers"],
    ["Qualifying","Continue Qualifying",".series-record"],
    ["Registration","Continue Registration",".identity-stage"],
  ]) {
    await fixture("showcase" + id);
    await slot(3);
    assert.equal(await button("Draft New Team").isDisabled(), true);
    assert.doesNotMatch(await p.locator(".showcase-copy").innerText(), /finish your current campaign first/i);
    const palette = () => p.locator(".showcase").evaluate(el =>
      ["--team-a", "--team-b"].map(key => getComputedStyle(el).getPropertyValue(key).trim()));
    const emptyPalette = await palette();
    await slot(2);
    assert.deepEqual(await palette(), emptyPalette);
    const before = await save();
    assert.doesNotMatch(await p.locator(".showcase-copy").innerText(), /franchise slot reserved|disband team/i);
    if (id === "Draft") assert.equal(await p.locator(".showcase h2").textContent(), "Draft in Progress");
    if (id === "Qualifying") assert.equal(await p.locator(".showcase h2").textContent(), "Qualifying...");
    await capture("reserved-" + id);
    await tap(label);
    await p.locator(target).waitFor();
    assert.equal((await save()).series.id, before.series.id);
  }
  await fixture("showcaseLegacy");
  await slot(2);
  await capture("legacy");
  await fixture("showcaseEmpty");
  await tap("Menu");
  await button("Draft New Team").waitFor();
  assert.equal(await p.locator(".main-menu-team").count(), 0);
  assert.equal(await button("My Teams").count(), 0);
  assert.equal(await p.evaluate(() => localStorage.getItem("bloodzone.draft-series")), null);
  assert.deepEqual(errors, []);
  console.log("Showcase browser checks passed");
}

chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
