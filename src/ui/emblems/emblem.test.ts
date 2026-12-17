import { describe, expect, it } from "vitest";
import { composition, layers, palette, randomEmblem, reference, separateInks, validEmblem } from "./emblem";

describe("Emblem Lab", () => {
  it("keeps stable asset ids and builds every structural combination", () => {
    const groups = Object.values(layers).map(group => Object.keys(group));
    expect(groups).toEqual([
      ["shield","ring","diamond"], ["none","chevrons","burst","split"],
      ["none","wings","blades","bolts"], ["skull","alien","robot","serpent"],
    ]);
    const plans = new Set<string>();
    for (const foundation of groups[0]) for (const background of groups[1])
      for (const decoration of groups[2]) for (const insignia of groups[3]) {
        const value = { ...reference, foundation, background, decoration, insignia };
        if (!validEmblem(value)) throw Error(JSON.stringify(value));
        const plan = composition(value);
        expect(plan).toEqual(composition(JSON.parse(JSON.stringify(value))));
        expect(plan.mask).toBe(foundation + "-mask");
        expect(plan.background === null).toBe(background === "none");
        expect(plan.decoration === null).toBe(decoration === "none");
        plans.add(JSON.stringify(plan));
      }
    expect(plans.size).toBe(192);
  });

  it("rejects invalid layers, missing fields, extra transforms and matching colours", () => {
    for (const value of [null, {}, { foundation: "none" }, { insignia: "none" }, { background: "toString" },
      { decoration: "constructor" }, { primary: "red" }, { secondary: reference.primary }, { x: 0 }]) {
      expect(validEmblem(value && Object.keys(value).length ? {...reference, ...value} : value)).toBe(false);
    }
    expect(() => composition({...reference, primary: reference.secondary})).toThrow();
  });

  it("randomises reproducibly and excludes equal colours", () => {
    for (let i = 0; i < 1000; i++) {
      let seed = i;
      const config = randomEmblem(() => (seed = (seed*1664525+1013904223) >>> 0) / 2**32);
      expect(validEmblem(config)).toBe(true);
    }
    expect(randomEmblem(() => 0)).toEqual(randomEmblem(() => 0));
    expect(validEmblem(randomEmblem(() => 1 - Number.EPSILON))).toBe(true);
  });

  it("changes only the requested ink, retaining fixed ink, paper and alpha", () => {
    for (const primary of Object.keys(palette) as (keyof typeof palette)[]) {
      const data = new Uint8ClampedArray([255,0,0,128, 0,255,0,255, 0,0,0,255, 0,0,255,255]);
      separateInks(data, primary, "turquoise");
      expect([...data.slice(0,3)]).toEqual(palette[primary].slice(1).match(/../g)!.map(hex => parseInt(hex,16)));
      expect([...data.slice(3)]).toEqual([128, 0,212,203,255, 11,8,16,255, 255,239,198,255]);
    }
  });
});
