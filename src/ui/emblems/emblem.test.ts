import { describe, expect, it } from "vitest";
import { composition, layers, palette, randomEmblem, reference, separateInks, validEmblem, type Layer } from "./emblem";
import { examples } from "./examples";

describe("Emblem Lab", () => {
  it("keeps stable asset ids and builds every structural combination", () => {
    const groups = Object.values(layers).map(group => Object.keys(group));
    expect(groups.map(g => g.length)).toEqual([8,9,13,24]);
    expect(groups.map((g,i) => g.slice(0, i ? 4 : 3))).toEqual([
      ["shield","ring","diamond"], ["none","chevrons","burst","split"],
      ["none","wings","blades","bolts"], ["skull","alien","robot","serpent"],
    ]);
    const plans = new Set<string>();
    for (const foundation of groups[0]) for (const background of groups[1])
      for (const decoration of groups[2]) for (const insignia of groups[3]) {
        const value = { ...reference, foundation, background, decoration, insignia };
        if (!validEmblem(value)) throw Error(JSON.stringify(value));
        const plan = composition(value);
        const key = JSON.stringify(plan);
        if (key !== JSON.stringify(composition(JSON.parse(JSON.stringify(value)))) ||
          plan.mask !== foundation + "-mask" || (plan.background?.id ?? "none") !== background ||
          (plan.decoration?.id ?? "none") !== decoration || plan.insignia.id !== insignia ||
          !(plan.foundation.size <= 1000 && plan.insignia.size > 0)) throw Error(key);
        plans.add(key);
      }
    expect(plans.size).toBe(22464);
    const count = Object.keys(palette).length;
    expect(plans.size * count * (count - 1)).toBe(2021760);
  });

  it("preserves the approved reset and covers every layer in the fixed line-up", () => {
    expect(reference).toEqual({ foundation: "shield", decoration: "wings", background: "burst",
      insignia: "skull", primary: "crimson", secondary: "turquoise" });
    expect(examples[0]).toEqual(reference);
    expect(examples.every(validEmblem)).toBe(true);
    for (const key of Object.keys(layers) as Layer[])
      expect(new Set(examples.map(item => item[key]))).toEqual(new Set(Object.keys(layers[key])));
  });

  it("rejects invalid layers, missing fields, extra transforms and matching colours", () => {
    for (const value of [null, {}, { foundation: "none" }, { insignia: "none" }, { background: "toString" },
      { decoration: "constructor" }, { primary: "red" }, { secondary: reference.primary }, { x: 0 }]) {
      expect(validEmblem(value && Object.keys(value).length ? {...reference, ...value} : value)).toBe(false);
    }
    expect(() => composition({...reference, primary: reference.secondary})).toThrow();
  });

  it("randomises reproducibly and excludes equal colours", () => {
    const seen = new Set<string>();
    let seed = 42;
    for (let i = 0; i < 1000; i++) {
      const config = randomEmblem(() => (seed = (seed*1664525+1013904223) >>> 0) / 2**32);
      expect(validEmblem(config)).toBe(true);
      Object.entries(config).forEach(([key,id]) => seen.add(key + "/" + id));
    }
    for (const [key,group] of Object.entries({...layers, primary:palette, secondary:palette}))
      for (const id of Object.keys(group)) expect(seen.has(key + "/" + id)).toBe(true);
    expect(randomEmblem(() => 0)).toEqual(randomEmblem(() => 0));
    expect(validEmblem(randomEmblem(() => 1 - Number.EPSILON))).toBe(true);
  });

  it("changes only the requested ink, retaining fixed ink, paper and alpha", () => {
    for (const primary of Object.keys(palette) as (keyof typeof palette)[]) {
      const data = new Uint8ClampedArray([255,0,0,128, 0,255,0,255, 0,0,0,255, 0,0,255,255]);
      separateInks(data, primary, "turquoise");
      expect([...data.slice(0,3)]).toEqual(palette[primary].slice(1).match(/../g)!.map(hex => parseInt(hex,16)));
      expect([...data.slice(3)]).toEqual([128, 0,212,203,255, 11,8,16,255, 255,239,198,255]);
      const alternate = new Uint8ClampedArray([255,0,0,128, 0,255,0,255]);
      separateInks(alternate, "turquoise", primary);
      expect([...alternate]).toEqual([0,212,203,128, ...data.slice(0,3),255]);
    }
  });
});
