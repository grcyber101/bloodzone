import { afterEach, describe, expect, it, vi } from "vitest";
import { AssetPool } from "./assetPool";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("scene readiness", () => {
  it("stages both presenters for the entire Big Leagues episode using the welcome manifest", async () => {
    const { scenes } = await import("./sceneAssets");
    const { script, curtainCall } = (await import("./broadcast/bigLeagues")).bigLeagues;
    expect(script.map(beat => beat.speaker)).toEqual(["max", "nikki", "max", "nikki", "max", "nikki"]);
    for (const shot of [...script, curtainCall]) {
      for (const id of ["max", "nikki"] as const) {
        expect(scenes.welcome).toContain(`ca7/studio/${id}-${shot[id].pose}.webp`);
      }
    }
    expect(curtainCall).toMatchObject({ lead: "Register", headline: "Your Team", encore: true });
  });

  it("prepares every illustrated recruitment layer before entry", async () => {
    const { scenes } = await import("./sceneAssets");
    const layers = ["tunnel", "steam", "kit-case", "light-shaft"];
    expect(scenes.recruitment).toEqual(expect.arrayContaining(layers.map(name => `ca7/draft/${name}.webp`)));
    expect(scenes.recruitment.join(" ")).not.toMatch(/cyborg|mantis|spotlight|trauma-drone/);
  });

  it.each([true, false])("gates the aligned locker layers and reuses the chosen plate (AVIF %s)", async supported => {
    vi.resetModules();
    const { composed, prepareScene, lockerWallUrl } = await import("./sceneAssets");
    const decoded: string[] = [];
    vi.stubGlobal("document", {});
    vi.stubGlobal("Image", class {
      src = "";
      naturalWidth = 1024;
      naturalHeight = 1536;
      async decode() {
        decoded.push(this.src.split("/").pop()!);
        if (!supported && this.src.endsWith(".avif")) throw Error("Unsupported");
      }
    });
    expect(composed("locker", [])).toBe(false);
    await prepareScene("locker");
    expect(composed("locker", [])).toBe(true);
    expect(lockerWallUrl()).toMatch(supported ? /locker-room\.avif$/ : /locker-room\.webp$/);
    const first = [...decoded];
    expect(first).toEqual(expect.arrayContaining(["locker-room.avif", "locker-primary.webp", "locker-secondary.webp"]));
    expect(first.includes("locker-room.webp")).toBe(!supported);
    await prepareScene("locker");
    expect(decoded).toEqual(first);
  });

  it("shares work in flight and evicts the least recently used decoded bytes", async () => {
    const pool = new AssetPool<string>(5, item => item.length);
    const load = vi.fn(async () => "aa");
    const first = pool.load("a", load);
    expect(pool.load("a", load)).toBe(first);
    expect(pool.has("a")).toBe(false);
    await first;
    await pool.load("b", async () => "bb");
    await pool.load("a", load);
    await pool.load("c", async () => "ccc");
    expect(load).toHaveBeenCalledOnce();
    expect(["a", "b", "c"].map(id => pool.has(id))).toEqual([true, false, true]);
  });

  it("does not cache failed decodes or allow expired requests to overwrite retries", async () => {
    vi.useFakeTimers();
    const pool = new AssetPool<string>(1);
    await expect(pool.load("x", async () => { throw Error("decode"); })).rejects.toThrow("decode");
    let late!: (value: string) => void;
    const timed = expect(pool.load("x", () => new Promise(resolve => { late = resolve; }))).rejects.toThrow("timed out");
    await vi.advanceTimersByTimeAsync(25001);
    await timed;
    expect(pool.has("x")).toBe(false);
    await pool.load("x", async () => "retried");
    late("old");
    await expect(pool.load("x", async () => "unused")).resolves.toBe("retried");
  });

  it("waits for decoded images and both fonts, sharing speculative requests with entry", async () => {
    vi.resetModules();
    const { composed, prepareScene, scenes } = await import("./sceneAssets");
    let finishImage!: () => void;
    let finishFonts!: () => void;
    const image = new Promise<void>(resolve => { finishImage = resolve; });
    const fonts = new Promise<void>(resolve => { finishFonts = resolve; });
    const load = vi.fn(() => fonts);
    const decoded: string[] = [];
    vi.stubGlobal("document", { fonts: { load } });
    vi.stubGlobal("Image", class {
      src = "";
      naturalWidth = 120;
      naturalHeight = 120;
      decode() { decoded.push(this.src); return image; }
    });
    const preload = prepareScene("menu", [], "low");
    const foreground = prepareScene("menu");
    expect(composed("menu", [])).toBe(false);
    expect(decoded).toHaveLength(scenes.menu.length);
    expect(load).toHaveBeenCalledTimes(2);
    finishImage();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(composed("menu", [])).toBe(false);
    finishFonts();
    await Promise.all([preload, foreground]);
    expect(composed("menu", [])).toBe(true);
    expect(composed("welcome", [])).toBe(false);
    expect(composed("menu", ["core-001"])).toBe(false);
    await prepareScene("welcome");
    expect(new Set(decoded).size).toBe(decoded.length);
    expect(scenes.welcome.filter(name => /\/(max|nikki)-/.test(name))).toHaveLength(6);
    expect(decoded.every(url => !url.includes("/draft/"))).toBe(true);
  });

  it("prints only missing IDs for an offer and waits for their faces", async () => {
    vi.resetModules();
    const { composed, prepareScene } = await import("./sceneAssets");
    const print = vi.fn(async (ids: string[], faces: Map<string, HTMLImageElement>) => {
      for (const id of ids) faces.set(id, {} as HTMLImageElement);
    });
    vi.doMock("./pixi/draftCardArt", () => ({ printCards: print }));
    vi.stubGlobal("document", {});
    vi.stubGlobal("Image", class {
      naturalWidth = 120;
      naturalHeight = 120;
      async decode() {}
    });
    await prepareScene("recruitment", ["core-001", "core-001", "core-002"]);
    expect(composed("recruitment", ["core-001", "core-002"])).toBe(true);
    expect(composed("recruitment", ["core-003"])).toBe(false);
    await prepareScene("recruitment", ["core-001", "core-003"]);
    await prepareScene("recruitment", ["core-003"]);
    expect(print.mock.calls.map(([ids]) => ids)).toEqual([["core-001", "core-002"], ["core-003"]]);
    vi.doUnmock("./pixi/draftCardArt");
  });
});
