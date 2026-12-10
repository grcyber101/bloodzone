import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CARD_PACKS, awardUnopenedPacks, drawPack, emptyPacks, isPackState, unopenedQuantity } from "../../engine/cardPacks";
import { collectionTotals } from "../../engine/cardCollection";
import { CORE_SET } from "../../engine/coreSet";
import { createDraftNightSession } from "../draft/draftNightSession";
import { createDraftSeriesStorage, emptySeriesSave } from "../draft/draftSeriesStorage";
import { buildProgressionFixture } from "../playtest/progressionFixtures";
import { CardPacks } from "./CardPacks";

const packId = "core-pack";
const coachKey = "bloodzone.draft-series";
const elite = CORE_SET.findIndex(({ id }) => id === "core-011");
const eliteRoll = (elite + .5) / CORE_SET.length;
const zero = () => 0;

function harness() {
  const saves = new Map([["bloodzone.exhibition", "existing exhibition"]]);
  let blocked = false;
  const accessor = () => ({
    getItem: (key: string) => saves.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (blocked) throw new Error("quota");
      saves.set(key, value);
    },
    removeItem: (key: string) => { saves.delete(key); },
  });
  const storage = createDraftSeriesStorage(accessor);
  const random = vi.fn(() => eliteRoll);
  return {
    saves, storage, random, block: (value: boolean) => { blocked = value; },
    session: (dev = false) => createDraftNightSession(zero, createDraftSeriesStorage(accessor, dev), () => 42, () => "test-draft", random),
  };
}

describe("Core Pack rules", () => {
  it("draws five times independently from the entire active catalogue, with replacement", () => {
    expect(CARD_PACKS[0].pool).toEqual(CORE_SET.map(({ id }) => id));
    const rolls = [0, .9999, eliteRoll, eliteRoll, .6];
    let count = 0;
    const draw = drawPack(packId, () => rolls[count++]);
    expect(count).toBe(5);
    expect(draw.cards).toEqual(rolls.map((roll) => CORE_SET[Math.floor(roll * CORE_SET.length)].id));
    expect(draw.cards.filter((id) => id === "core-011")).toHaveLength(2);
    expect(() => drawPack(packId, () => 1)).toThrow(RangeError);
  });

  it("validates pack IDs, quantities and receipt contents", () => {
    expect(awardUnopenedPacks({}, "unknown")).toBeUndefined();
    for (const invalid of [0, -.5, 1.5, Infinity]) expect(awardUnopenedPacks({}, packId, invalid)).toBeUndefined();
    expect(awardUnopenedPacks({ [packId]: Number.MAX_SAFE_INTEGER }, packId)).toBeUndefined();
    expect(isPackState({ unopened: { extra: 1 }, receipt: null })).toBe(false);
    expect(isPackState({ unopened: { [packId]: -1 }, receipt: null })).toBe(false);
    expect(isPackState({ unopened: {}, receipt: { packId, cards: ["core-001"] } })).toBe(false);
    expect(isPackState({ unopened: {}, receipt: { packId, cards: Array(5).fill("core-999") } })).toBe(false);
    expect(isPackState({ unopened: { [packId]: 2 }, receipt: drawPack(packId, zero) })).toBe(true);
  });
});

describe("Coach pack opening transaction", () => {
  it("starts empty and migrates a v4 collection without adding packs", () => {
    const { session, saves } = harness();
    expect(session().getSnapshot().packs).toEqual(emptyPacks);
    const { packs: _packs, ...original } = buildProgressionFixture("teamsAndSeries");
    saves.set(coachKey, JSON.stringify({ version: 4, ...original }));
    expect(session().getSnapshot()).toMatchObject({ ...original, packs: emptyPacks });
    expect(saves.get("bloodzone.exhibition")).toBe("existing exhibition");
  });

  it("awards batches, restores pack-only saves and rejects openings without inventory or repeated inputs", () => {
    const { session, random } = harness();
    const coach = session();
    const initial = coach.getSnapshot().packs;
    expect(coach.openPack(initial, packId)).toBe(false);
    expect(random).not.toHaveBeenCalled();
    expect(coach.awardPacks(initial, packId, 2)).toBe(true);
    expect(coach.awardPacks(initial, packId, 2)).toBe(false);
    const restored = session();
    const shown = restored.getSnapshot().packs;
    expect(unopenedQuantity(shown.unopened, packId)).toBe(2);
    expect(restored.openPack(shown, packId)).toBe(true);
    expect(restored.openPack(shown, packId)).toBe(false);
    const next = restored.getSnapshot();
    expect(next.packs).toEqual({ unopened: { [packId]: 1 }, receipt: { packId, cards: Array(5).fill("core-011") } });
    expect(next.collection).toEqual({ "core-011": 5 });
    expect(restored.openPack(next.packs, packId)).toBe(false);
    expect(random).toHaveBeenCalledTimes(5);
    expect(session().getSnapshot()).toEqual(next);
  });

  it("keeps the original draw private through a failed save and retries without rerolling", () => {
    const saved = harness();
    const coach = saved.session();
    expect(coach.awardPacks(coach.getSnapshot().packs, packId)).toBe(true);
    const original = saved.saves.get(coachKey);
    const shown = coach.getSnapshot().packs;
    saved.block(true);
    expect(coach.openPack(shown, packId)).toBe(false);
    expect(coach.getSnapshot()).toMatchObject({ packs: shown, collection: {}, notice: "unavailable" });
    expect(saved.saves.get(coachKey)).toBe(original);
    expect(saved.random).toHaveBeenCalledTimes(5);
    saved.random.mockReturnValue(.999);
    coach.open();
    saved.block(false);
    expect(coach.openPack(coach.getSnapshot().packs, packId)).toBe(true);
    expect(coach.getSnapshot().collection).toEqual({ "core-011": 5 });
    expect(saved.random).toHaveBeenCalledTimes(5);
  });

  it("requires acknowledgement, opens another atomically and never credits an acknowledged draw", () => {
    const saved = harness();
    const coach = saved.session();
    expect(coach.awardPacks(coach.getSnapshot().packs, packId, 2)).toBe(true);
    expect(coach.openPack(coach.getSnapshot().packs, packId)).toBe(true);
    const shown = coach.getSnapshot().packs;
    expect(coach.openPack(shown, packId, shown.receipt)).toBe(true);
    expect(coach.acknowledgePack(shown)).toBe(false);
    expect(coach.openPack(shown, packId, shown.receipt)).toBe(false);
    const restored = saved.session();
    expect(restored.acknowledgePack(restored.getSnapshot().packs)).toBe(true);
    const after = saved.session().getSnapshot();
    expect(after.packs).toEqual(emptyPacks);
    expect(after.collection).toEqual({ "core-011": 10 });
  });

  it("rejects a stale tab and keeps the newer inventory and receipt intact", () => {
    const saved = harness();
    const coach = saved.session();
    expect(coach.awardPacks(coach.getSnapshot().packs, packId)).toBe(true);
    const stale = saved.session();
    const shown = stale.getSnapshot().packs;
    expect(coach.openPack(coach.getSnapshot().packs, packId)).toBe(true);
    expect(stale.openPack(shown, packId)).toBe(false);
    expect(stale.getSnapshot().notice).toBe("changed");
    expect(stale.getSnapshot().packs).toEqual(coach.getSnapshot().packs);
    expect(collectionTotals(saved.session().getSnapshot().collection).total).toBe(5);
  });

  it("keeps professional teams, qualification and registration independent of dev pack awards", () => {
    const saved = harness();
    const original = buildProgressionFixture("registration");
    expect(saved.storage.write(original, null).kind).toBe("saved");
    const dev = saved.session(true);
    expect(dev.awardPacks(dev.getSnapshot().packs, packId)).toBe(true);
    expect(dev.openPack(dev.getSnapshot().packs, packId)).toBe(true);
    expect(saved.session().getSnapshot()).toMatchObject(original);
    const coach = saved.session();
    expect(coach.awardPacks(coach.getSnapshot().packs, packId, 2)).toBe(true);
    const team = coach.registerTeam(original.series!.id, { ...original.registration!.identity, name: "Chrome Night" });
    expect(team).toBeDefined();
    coach.start();
    expect(coach.getSnapshot().packs.unopened).toEqual({ [packId]: 2 });
    expect(coach.openPack(coach.getSnapshot().packs, packId)).toBe(true);
    expect(saved.session().getSnapshot()).toMatchObject({ series: { status: "drafting" }, teams: [team] });
    expect(saved.saves.get("bloodzone.exhibition")).toBe("existing exhibition");
  });

  it("renders a restored receipt without exposing any award control in production", () => {
    const saved = harness();
    expect(saved.storage.write(buildProgressionFixture("pendingPackReceipt"), null).kind).toBe("saved");
    const coach = saved.session();
    const page = renderToStaticMarkup(<CardPacks packs={coach.getSnapshot().packs} session={coach} onMenu={() => {}} onCollection={() => {}} />);
    expect(page.match(/Inspect received card \d,/g)).toHaveLength(5);
    expect(page).toContain("Open Another Pack");
    expect(page).not.toContain("Add Test Pack");
    expect(isPackState(emptySeriesSave.packs)).toBe(true);
  });
});
