// Run against Vite or a bundled preview. Optional EVIDENCE points outside the repo.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.BASE || "http://127.0.0.1:5173/";
const out = process.env.EVIDENCE;
const players = [
  ["002", "Kip Ransom"], ["003", "Gill Brass"], ["005", "Iris Vane"], ["006", "Ma Shale"],
  ["007", "Mr Velvet"], ["008", "Rook Raye"], ["009", "Feedback"], ["026", "Luma Lag"],
  ["027", "Doc Bliss"], ["012", "Showtime"], ["013", "Widowmaker"], ["014", "Deadlock"], ["015", "Overkill"],
];
const paintingPath = number => "cards/players/core-" + number + ".webp";
const previous = number => number === "003" ? "cards/gunner.webp"
  : (Number(number) >= 12 && Number(number) <= 15 ? "branding/" : "cards/") + "core-" + number + ".webp";
const saves = [
  { name: "bloodzone.draft-series", value: "isolated Coach probe" },
  { name: "bloodzone.exhibition", value: "isolated match probe" },
];

// Each page gets its own browser context, cache and sentinel storage.
async function check(browser, query, review) {
  const p = await browser.newPage({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: saves }] },
  });
  try {
    p.setDefaultTimeout(30000);
    const errors = [], files = new Set();
    p.on("pageerror", e => errors.push(e.message));
    p.on("request", request => {
      const file = new URL(request.url()).pathname.split("/assets/").at(-1);
      if (file.endsWith(".webp")) files.add(file);
    });
    await p.goto(base + query);
    await review(p, files);
    assert.deepEqual(await p.evaluate(keys => keys.map(key => localStorage.getItem(key)), saves.map(s => s.name)),
      saves.map(s => s.value), "A normal save changed on " + query);
    assert.deepEqual(errors, []);
  } finally {
    await p.close();
  }
}

async function gallery(p) {
  const entries = p.locator(".player-lab .study-grid button");
  await entries.first().waitFor();
  assert.equal(await entries.count(), players.length);
  const detail = p.locator(".study-detail");
  const button = name => detail.getByRole("button", { name: new RegExp("^" + name + "$", "i") });
  const picture = detail.locator("img.study-picture");
  async function ready(source, width) {
    await p.waitForFunction(({ source, width }) => {
      const img = document.querySelector(".study-detail img.study-picture");
      return img?.complete && img.naturalWidth && (source === "card" ? img.src.startsWith("data:image/")
        : img.src.endsWith("/assets/" + source)) && (!width || (img.naturalWidth === width && img.naturalHeight === 600));
    }, { source, width });
    await picture.evaluate(img => img.decode());
    assert(await picture.isVisible(), source);
  }
  async function fits(selector) {
    const overflow = await p.locator(selector).evaluate(node =>
      Math.max(node.scrollWidth - node.clientWidth, document.documentElement.scrollWidth - innerWidth));
    assert(overflow <= 1, selector + " overflows by " + overflow);
  }
  async function painting(index) {
    const [number, name] = players[index];
    await detail.locator("h2").filter({ hasText: new RegExp(name, "i") }).waitFor();
    await ready(paintingPath(number), 780);
    await fits(".study-detail");
  }
  await fits(".player-lab");
  await entries.first().tap();
  await painting(0);
  await p.keyboard.press("ArrowRight");
  await painting(1);
  await p.keyboard.press("ArrowLeft");
  await painting(0);
  await button("Next Player").tap();
  await painting(1);
  await button("Previous Player").tap();
  for (const [index, [number]] of players.entries()) {
    if (index) await button("Next Player").tap();
    await painting(index);
    await button("Card").tap();
    await ready("card");
    await button("Previous").tap();
    await ready(previous(number));
    await button("Painting").tap();
    await painting(index);
  }
  await p.keyboard.press("Escape");
  await detail.waitFor({ state: "hidden" });
  for (const [width, height] of [[320, 568], [360, 800], [390, 844], [430, 932]]) {
    await p.setViewportSize({ width, height });
    await fits(".player-lab");
    await entries.first().tap();
    await painting(0);
    if (out) await p.screenshot({ path: path.join(out, "players-" + width + ".png") });
    await p.keyboard.press("Escape");
    await detail.waitFor({ state: "hidden" });
  }
  console.log("13 full paintings, printed cards, previous artwork, navigation and four portrait sizes passed");
}

chromium.launch({ executablePath: process.env.CHROME_PATH }).then(async browser => {
  try {
    if (out) fs.mkdirSync(out, { recursive: true });
    await check(browser, "?dev=players", gallery);
    for (const preview of [false, true]) {
      const query = preview ? "?dev=1&cast=studio" : "?dev=1";
      await check(browser, query, async (p, files) => {
        await p.locator(".pixi-host[data-renderer=ready]").waitFor();
        assert.deepEqual([...files].filter(file => file.startsWith("cards/players/")).sort(),
          players.map(([number]) => paintingPath(number)).sort());
        for (const [number] of players) assert(!files.has(previous(number)), previous(number));
        for (const file of ["cards/runner-league.webp", "cards/brawler-league.webp",
          "cards/enforcer-league.webp", "branding/core-011.webp"]) assert(files.has(file), file);
        console.log(query, "artwork requests passed");
      });
    }
  } finally {
    await browser.close();
  }
}).catch(error => { console.error(error); process.exitCode = 1; });
