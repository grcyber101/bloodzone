// Playwright Core, CHROME_PATH, optional BASE and EVIDENCE. Disposable contexts only.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { BASE = "http://127.0.0.1:5173/", CHROME_PATH, EVIDENCE } = process.env;
if (EVIDENCE) require("node:fs").mkdirSync(EVIDENCE, { recursive: true });

async function review(browser, width, height) {
  const mobile = width < 600;
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, reducedMotion: "reduce" });
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("response", r => { if (r.status() >= 400) errors.push(r.url()); });
  const press = name => {
    const button = p.getByRole("button", { name, exact: true }).first();
    return mobile ? button.tap() : button.click();
  };
  const shot = async label => { if (EVIDENCE) await p.screenshot({ path: EVIDENCE + "/" + width + "-" + label + ".png" }); };
  const save = () => p.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) =>
    /draft-series|exhibition|competition|progression/.test(key))));
  await p.goto(BASE);
  await press("How to Play");
  const original = await save();
  await press("Card guide");
  const image = p.locator(".guide-print img");
  const name = () => p.locator(".card-guide h2").evaluate(h => h.firstChild.textContent);
  const printed = async () => {
    await image.evaluate(img => img.decode());
    assert(await image.evaluate(img => img.naturalWidth >= 240));
    assert(await p.locator(".utility-body").evaluate(b => b.scrollWidth <= b.clientWidth + 1));
  };
  assert.equal(await name(), "Jett Skarr");
  const seen = new Set();
  for (let n = 0; n < (width === 390 ? 25 : 1); n++) {
    await printed();
    seen.add(await name());
    if (n === 0 || n >= 17) await shot(n + 1);
    await press("Next card");
  }
  if (width === 390) assert.equal(seen.size, 25);
  await press("Elite");
  await printed();
  assert.equal(await name(), "VIPER");
  await press("Special");
  await printed();
  assert.equal(await name(), "Armour");
  await press("Arena");
  await printed();
  assert.equal(await name(), "Blast Wall");
  const box = await image.boundingBox();
  const y = box.y + box.height / 2;
  if (mobile) {
    const touch = await p.context().newCDPSession(p);
    for (const [type, x] of [["touchStart",width*.65],["touchMove",width*.35],["touchEnd",0]]) {
      await touch.send("Input.dispatchTouchEvent", {type, touchPoints:x ? [{x,y}] : []});
    }
  } else await p.keyboard.press("ArrowRight");
  await p.waitForFunction(() => document.querySelector(".card-guide h2").firstChild.textContent === "Gambit");
  await p.keyboard.press("ArrowLeft");
  assert.equal(await name(), "Blast Wall");
  await (mobile ? press("Back") : p.keyboard.press("Escape"));
  await p.locator(".first-match").waitFor();
  await shot("help");
  await press("Train now");
  await p.locator(".pixi-host[data-renderer=ready]").waitFor();
  const access = p.locator(".pixi-access");
  assert.equal(await access.locator("button[aria-pressed]").count(), 10);
  await shot("training");
  if (width === 390) {
    await access.locator("summary").press("Enter");
    for (const name of [/^Iris Vane/, /^C7, legal/, /^Confirm$/, /^Rook Raye/, /^D7, legal/, /^Confirm$/]) {
      await access.getByRole("button", {name}).first().press("Enter");
    }
    await access.getByRole("button", {name:/^Commit setup$/i}).press("Enter");
    await access.locator("summary").press("Enter");
    for (let i = 0; i < 30; i++) {
      await p.waitForFunction(() => [...document.querySelectorAll(".pixi-access button")]
        .some(el => !el.disabled && /^(End Turn|How to Play)$/i.test(el.textContent)));
      if (await p.locator(".pit-finish").count()) break;
      await p.locator(".lab-turn .primary").tap();
    }
    await p.locator(".pit-finish").waitFor();
    await shot("result");
    await p.locator(".lab-turn .primary").tap();
    await press("Train now");
    await p.locator(".pixi-host[data-renderer=ready]").waitFor();
    assert.equal(await access.locator("button[aria-pressed]").count(), 10);
  }
  await p.getByLabel("Game menu").click();
  await press("Main Menu");
  await p.locator(".main-menu-modes").waitFor();
  assert.deepEqual(await save(), original);
  assert.deepEqual(errors, []);
  await p.close();
  console.log(width, height, "passed", seen.size, "sequential prints");
}
(async () => {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
  try {
    for (const size of [[390,844],[320,568],[360,800],[430,932],[1366,768]]) await review(browser,...size);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
