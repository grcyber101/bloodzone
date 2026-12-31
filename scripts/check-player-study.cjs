// Playwright Core, CHROME_PATH, optional BASE and EVIDENCE.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const { BASE = "http://127.0.0.1:5173/", CHROME_PATH, EVIDENCE } = process.env;
if (EVIDENCE) fs.mkdirSync(EVIDENCE, { recursive: true });

async function check(browser, width, height) {
  const mobile = width < 500;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile });
  const press = control => mobile ? control.tap() : control.click();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (r.status() >= 400) errors.push(r.url()); });
  await page.addInitScript(() => {
    localStorage.setItem("bloodzone.draft-series", "protected");
    window.before = JSON.stringify(localStorage);
  });
  const root = BASE + "?dev=players";
  const gallery = page.locator(".study-grid button");
  const dialog = page.locator("dialog.study-detail");
  const button = name => page.getByRole("button", { name, exact: true });
  async function capture(name) {
    await page.locator(".study-stage img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
    assert(await page.evaluate(() => window.before === JSON.stringify(localStorage)));
    assert(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth));
    assert(await dialog.evaluate(d => d.scrollHeight <= d.clientHeight + 1), name + " overflows vertically");
    if (EVIDENCE) await page.screenshot({ path: EVIDENCE + "/" + width + "-study-" + name + ".png" });
  }
  await page.goto(root + "&review=core#008");
  await dialog.waitFor();
  assert.equal(await gallery.count(), 17);
  assert.match(await dialog.innerText(), /Rook Raye/i);
  await capture("rook");
  await press(button("Both"));
  await capture("pair");
  assert.equal(await page.locator(".study-picture").count(), 2);
  await page.keyboard.press("ArrowRight");
  assert.match(await dialog.innerText(), /Feedback/i);
  await press(button("Live"));
  await capture("berserker");
  assert.match(await dialog.innerText(), /raises Attack to seven/i);
  await press(button("Previous Player"));
  assert.match(await dialog.innerText(), /Rook Raye/i);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  if (EVIDENCE) await page.screenshot({ path: EVIDENCE + "/" + width + "-study-gallery.png" });
  await press(gallery.first());
  assert.equal(await page.locator(".study-picture").getAttribute("data-view"), "Proposal");
  if (width === 390) {
    const seen = new Set();
    for (let i = 0; i < 17; i++) {
      const id = new URL(page.url()).hash.slice(1);
      assert.match(id, /^0\d\d$/);
      seen.add(id);
      await capture(id);
      await button("Next Player").tap();
    }
    assert.equal(seen.size, 17);
    assert.equal(new URL(page.url()).hash, "#001");
    await page.goto(root + "#003");
    await button("Previous").waitFor();
    assert.equal(await gallery.count(), 13);
    await press(button("Card"));
    await capture("official");
  }
  assert.deepEqual(errors, []);
  console.log(width, height, "passed");
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
  try {
    for (const [w,h] of [[390,844],[320,568],[360,800],[430,932],[1366,768]]) await check(browser,w,h);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
