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
    await p.waitForTimeout(180); // Let touch feedback clear before capturing the resting state.
    await p.screenshot({ path: process.env.EVIDENCE + "/" + id + ".png" });
  };
  const base = process.env.BASE || "http://127.0.0.1:5173/";
  for (const [packs, [width, height]] of [[320,568],[360,640],[390,844],[430,932]].entries()) {
    await p.setViewportSize({width, height});
    await p.goto(base + "?dev=progression&fixture=compete" + packs);
    await tap("Load fixture");
    await tap("Replace development");
    await button("Play Scrim").waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator(".competition output").textContent(), String(packs));
    assert(await button("Multiplayer").isDisabled());
    assert(await button("Play Skirmish").isDisabled());
    for (const n of [1,2,3]) assert.equal(await button("Stake "+n).isDisabled(), n > packs);
    for (const r of await p.locator(".competition button").evaluateAll(nodes => nodes.map(n=>n.getBoundingClientRect().toJSON()))) {
      assert(r.left >= 0 && r.right <= width && r.bottom <= height && r.top >= 0);
    }
    await capture(width+"-initial");
    const before = await save();
    if (packs) {
      await button("Stake "+packs).focus();
      await p.keyboard.press("Space");
      await capture(width+"-selected");
      await tap("Play Skirmish");
      await capture(width+"-confirm");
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
    } else await tap("Play Scrim");
    await p.locator(".score-team.red").waitFor({timeout:30000});
    const after = await save();
    assert.equal(after.competition.stake, packs);
    assert.equal(after.competition.mode, packs ? "Skirmish" : "Scrim");
    if (packs) assert.equal(after.competition.tier, packs);
    assert.equal(after.competition.opponentId, after.competition.franchise.id);
    assert.equal(after.clubs[0].unopened["core-pack"] ?? 0, 0);
    assert.equal(await p.evaluate(() => localStorage.getItem("bloodzone.draft-series")), null);
    console.log(width, after.competition.mode, packs, after.competition.opponentId);
  }
  assert.deepEqual(errors, []);
}
chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
