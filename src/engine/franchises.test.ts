import { describe, expect, it } from "vitest";
import { validEmblem } from "./emblem";
import { franchises } from "./franchises";
import { tiers } from "./competition";

describe("founding franchise register", () => {
  it("retains the twelve approved pairings and ordered colours in tier order", () => {
    expect(franchises.map(f => [f.name, f.coach, f.logo.primary, f.logo.secondary].join(" / "))).toEqual([
      "Bad Company / Rex Black / crimson / navy",
      "Meat Market / Benny Butcher / pink / lime",
      "Orion Comets / Johnny Nova / cobalt / gold",
      "Public Enemy / Zero / crimson / glacier",
      "Cinder City Kings / Cassian Gold / crimson / gold",
      "Heavy Industry / Director K-9 / orange / navy",
      "Neon Saints / Lux Valentine / turquoise / pink",
      "Iron Borough / Marta Forge / navy / orange",
      "Dead Air / The Operator / violet / glacier",
      "Vesper Vipers / Silas Venom / lime / violet",
      "The Congregation / Father Malachi / navy / gold",
      "The Last Colony / Commander Vale / glacier / navy",
    ]);
    expect(franchises.map(f => f.initialTier)).toEqual(tiers.flatMap(t => [t,t,t,t]));
  });

  it("uses stable IDs and distinct, Coach-legal structures without roster dependencies", () => {
    expect(new Set(franchises.map(f => f.id)).size).toBe(12);
    expect(new Set(franchises.map(({ logo: l }) =>
      [l.foundation, l.background, l.decoration, l.insignia].join("/"))).size).toBe(12);
    for (const f of franchises) {
      expect(f.id).toBe(f.name.toLowerCase().replaceAll(" ", "-"));
      expect(validEmblem(f.logo)).toBe(true);
      expect(f).not.toHaveProperty("roster");
    }
  });
});
