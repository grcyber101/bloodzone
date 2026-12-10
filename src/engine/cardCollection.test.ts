import { describe, expect, it } from "vitest";
import { acquireCards, collectionTotals, emptyCollection, isCardCollection, ownedQuantity, ownsLegalRoster } from "./cardCollection";

describe("owned cards", () => {
  it("counts duplicate cards, including Elites, without mutating the input", () => {
    const first = acquireCards(emptyCollection, ["core-011", "core-001", "core-001"]);
    const second = acquireCards(first, ["core-011"]);
    expect(ownedQuantity(first, "core-011")).toBe(1);
    expect(ownedQuantity(second, "core-011")).toBe(2);
    expect(ownedQuantity(second, "core-001")).toBe(2);
    expect(collectionTotals(second)).toEqual({ total: 4, unique: 2 });
    expect(collectionTotals(emptyCollection)).toEqual({ total: 0, unique: 0 });
  });

  it.each([{ runner: 1 }, { "core-001": 0 }, { "core-001": -1 }, { "core-001": 1.5 },
    { "core-001": "2" }, { "core-001": Number.MAX_SAFE_INTEGER, "core-002": 1 }, [], null])("rejects invalid ownership %j", (value) => {
      expect(isCardCollection(value)).toBe(false);
  });

  it("checks sufficient copies in one legal roster without consuming them across teams", () => {
    const roster = ["core-011", ...Array<string>(9).fill("core-001")];
    const enough = acquireCards(emptyCollection, [...roster, "core-011"]);
    expect(ownsLegalRoster(enough, roster)).toBe(true);
    expect(ownsLegalRoster(enough, roster)).toBe(true);
    expect(ownsLegalRoster(acquireCards(emptyCollection, roster.slice(1)), roster)).toBe(false);
    expect(ownsLegalRoster(enough, ["core-011", ...roster.slice(0, -1)])).toBe(false);
    expect(ownsLegalRoster(enough, roster.slice(0, -1))).toBe(false);
    expect(ownsLegalRoster(enough, ["retired-id", ...roster.slice(1)])).toBe(false);
    expect(ownsLegalRoster(acquireCards(emptyCollection, Array<string>(10).fill("core-021")), Array<string>(10).fill("core-021"))).toBe(false);
  });
});
