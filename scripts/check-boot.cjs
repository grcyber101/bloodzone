// Run against Vite or its built preview in a fresh, isolated browser context.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = process.env.BASE || "http://127.0.0.1:5173/";
const entry = /\/(?:assets\/index-[\w-]+\.js|src\/main\.tsx)(?:\?.*)?$/;

async function check(browser) {
  const p = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  const button = name => p.getByRole("button", { name, exact: true });
  const menu = async () => {
    await p.locator(".main-menu").waitFor();
    assert.equal(await p.locator("#boot-retry").count(), 0);
    assert.equal(await p.locator("#broadcast[open]").count(), 0);
  };

  await p.goto(base);
  await menu();
  await p.getByRole("switch").tap();
  await button("Draft New Team").tap();
  await p.locator(".draft-offers button").first().waitFor();
  const save = () => p.evaluate(() => localStorage.getItem("bloodzone.draft-series"));
  const draft = await save();
  assert(draft);

  // Block just the entry, before React or the scene fallback can run.
  await p.route(entry, route => route.abort(), { times: 1 });
  await p.goto(base);
  await button("Retry").waitFor({ timeout: 4000 });
  assert.equal(await p.locator("#boot-message").textContent(), "Signal lost");
  assert.equal(await save(), draft);
  await button("Retry").tap();
  await menu();
  assert.equal(await p.getByRole("switch").getAttribute("aria-checked"), "false");
  assert.equal(await save(), draft);
  console.log("Failed entry recovered by user Retry, preserving draft and preferences");

  // Hold the real entry beyond the watchdog. Late success must reclaim the CRT.
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await p.route(entry, async route => { await gate; await route.continue(); }, { times: 1 });
  try {
    await p.reload({ waitUntil: "commit" });
    await button("Retry").waitFor({ timeout: 18000 });
    assert.equal(await p.locator("#boot-message").textContent(), "Still connecting…");
  } finally {
    release();
  }
  await menu();
  assert.equal(await save(), draft);
  console.log("Stalled entry recovered without reload or stale Retry");

  async function returnFrom(label) {
    await button(label).press("Enter");
    await button("Menu").press("Enter");
    await menu();
    assert(await button(label).evaluate(el => el === document.activeElement), "Focus should return to " + label);
  }
  await returnFrom("Settings");
  await returnFrom("How to Play");
  await p.goto(base + "?dev=progression&fixture=showcase");
  await button("Load fixture").tap();
  await button("Replace development save").tap();
  await p.locator("main.showcase").waitFor();
  await button("Menu").tap();
  await menu();
  assert(await button("Draft New Team").isDisabled());
  assert(await p.locator(".main-menu-team").first().evaluate(el => el === document.activeElement));
  await returnFrom("Settings");
  await returnFrom("How to Play");
  console.log("Settings and Help return focus with empty and full slots");

  await p.goto(base + "?dev=1");
  await p.locator('.pixi-host[data-renderer="ready"]').waitFor();
  await button("Game menu").tap();
  await button("Accessible match controls").tap();
  const access = p.locator(".pixi-access");
  const summary = access.locator("summary");
  await p.locator(".pixi-access[open]").waitFor();
  assert(await summary.evaluate(el => el === document.activeElement && el.offsetHeight >= 44));
  await access.getByRole("button", { name: /^Runner/ }).first().tap();
  await access.getByRole("button", { name: /^A7/ }).tap();
  await summary.tap();
  assert.equal(await access.getAttribute("open"), null);
  assert.equal(await save(), draft);
  assert.deepEqual(errors, []);
  console.log("Touch Game Menu opens alternate Pixi controls, selects Runner and A7, then closes");
}

chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try { await check(browser); } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
