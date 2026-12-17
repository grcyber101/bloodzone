import { describe, expect, it } from "vitest";
import { awardUnopenedPacks, isPackState } from "../../engine/cardPacks";
import { isCoreRoster, type CoreCard } from "../../engine/coreSet";
import { recruit, trade, validOffer } from "../../engine/teamProgress";
import { buildProgressionFixture } from "../playtest/progressionFixtures";
import { createDraftSeriesStorage } from "../draft/draftSeriesStorage";
import { createDraftNightSession } from "../draft/draftNightSession";
import { createExhibitionSession } from "../exhibition/exhibitionSession";

function harness() {
  const data = new Map<string,string>();
  let blocked = false;
  const storage = () => ({
    getItem: (k:string) => data.get(k) ?? null,
    setItem(k:string, v:string) { if (blocked) throw Error(); data.set(k,v); },
    removeItem(k:string) { data.delete(k); },
  });
  const adapter = createDraftSeriesStorage(storage);
  expect(adapter.write(buildProgressionFixture("teamsAndPacks"), null).kind).toBe("saved");
  let rolls = 0;
  return { open: () => createDraftNightSession(() => 0, adapter, Date.now, undefined, () => { rolls++; return 0; }),
    block(value:boolean) { blocked = value; }, rolls: () => rolls, match: createExhibitionSession(storage) };
}

describe("team recruitment", () => {
  it("keeps pack quantities and historical five-card receipts validated separately", () => {
    for (const n of [-1,0,.5,NaN,Infinity]) expect(awardUnopenedPacks({}, "core-pack", n)).toBeUndefined();
    expect(awardUnopenedPacks({}, "bad")).toBeUndefined();
    expect(isPackState({unopened:{},receipt:{packId:"core-pack",cards:Array(5).fill("core-001")}})).toBe(true);
    expect(isPackState({unopened:{},receipt:{packId:"core-pack",cards:Array(5).fill("bad")}})).toBe(false);
  });

  it("offers four distinct cards, excluding roster Elites, and refuses an undersized pool", () => {
    const roster = buildProgressionFixture("oneTeam").teams[0].roster;
    const offer = recruit("A", roster, "elite", () => 0)!;
    expect(new Set(offer.cards).size).toBe(4);
    expect(offer.cards).not.toContain(roster[0]);
    expect(recruit("A", [offer.cards[0], ...roster.slice(0,9)], "elite", () => 0)).toBeUndefined();
    for (let i=0; i<25; i++) {
      const pack = recruit("A", roster, "core-pack", () => i/25)!;
      expect(pack.cards).not.toContain(roster[0]);
      expect(validOffer(pack,"A",roster,"core-pack")).toBe(true);
      expect(validOffer({...pack,cards:[roster[0], ...pack.cards.slice(1)]},"A",roster,"core-pack")).toBe(false);
    }
  });

  it("distinguishes duplicates, enforces the last Player and preserves other positions", () => {
    const roster: CoreCard["id"][] = ["core-001", ...Array(5).fill("core-016"), ...Array(4).fill("core-021")];
    expect(isCoreRoster(roster)).toBe(true);
    const offer = {owner:"team", source:"core-pack", cards:["core-016","core-021","core-001","core-002"]} as const;
    for (const position of [-1,0,1.5,10]) expect(trade("team",roster,offer,{position,incoming:"core-021"})).toBeUndefined();
    expect(trade("team", roster,offer,{position:2,incoming:"core-003"})).toBeUndefined();
    expect(trade("other", roster,offer,{position:2,incoming:"core-001"})).toBeUndefined();
    expect(trade("team", roster,offer,{position:2,incoming:"core-001"})).toEqual(roster.map((id,i)=>i===2?"core-001":id));
  });

  it("holds a failed draw private, prevents rerolls and preserves independent offers on reload", () => {
    const h = harness(), a=h.open(), stale=h.open();
    const [one,two] = a.getSnapshot().clubs;
    h.block(true);
    expect(a.openPack(one)).toBe(false);
    expect(h.open().getSnapshot().clubs[0]).toEqual(one);
    h.block(false);
    expect(a.openPack(one)).toBe(true);
    expect(h.rolls()).toBe(4);
    expect(a.openPack(one)).toBe(false);
    expect(a.openPack(a.getSnapshot().clubs[0])).toBe(false);
    expect(a.openPack(two)).toBe(true);
    expect(stale.openPack(stale.getSnapshot().clubs[0])).toBe(false);
    const b=h.open();
    expect(b.getSnapshot().clubs).toEqual(a.getSnapshot().clubs);
    const [x,y]=b.getSnapshot().clubs;
    expect(x.unopened["core-pack"]).toBe(1);
    expect(b.rejectPack(y.teamId,x.offer!)).toBe(false);
    expect(b.rejectPack(x.teamId,x.offer!)).toBe(true);
    expect(b.rejectPack(x.teamId,x.offer!)).toBe(false);
    expect(h.open().getSnapshot().clubs[0]).toMatchObject({unopened:{"core-pack":1},offer:null});
    expect(h.open().getSnapshot().clubs[1]).toEqual(y);
  });

  it("does not carry a disbanded team's offers, inventory or wins to the next occupant", () => {
    const h = harness(), a = h.open();
    const [first, other] = a.getSnapshot().clubs;
    expect(a.openPack(first)).toBe(true);
    const lost = a.getSnapshot().clubs[0].offer!;
    expect(a.disbandTeam(a.getSnapshot().teams[0])).toBe(true);
    a.start();
    const after = h.open();
    expect(after.getSnapshot().campaignSlot).toBe(first.slot);
    expect(after.getSnapshot().clubs).toEqual([other]);
    expect(after.confirmTrade(first.teamId, lost, { position:0, incoming:lost.cards[0] })).toBe(false);
  });

  it("blocks a suspended team's trade and disband, then allows one durable confirmation between matches", () => {
    const h=harness(), a=h.open();
    a.openPack(a.getSnapshot().clubs[0]);
    const team=a.getSnapshot().teams[0], offer=a.getSnapshot().clubs[0].offer!;
    const choice={incoming:offer.cards[0],position:2};
    const match=h.match.start(team,"Easy")!;
    expect(a.confirmTrade(team.id,offer,choice)).toBe(false);
    expect(a.disbandTeam(team)).toBe(false);
    expect(a.openPack(a.getSnapshot().clubs[1])).toBe(true);
    expect(h.match.close(match.id,false)).toBe(true);
    const stale=h.open();
    h.block(true);
    expect(a.confirmTrade(team.id,offer,choice)).toBe(false);
    expect(h.open().getSnapshot().clubs[0].offer).toEqual(offer);
    h.block(false);
    expect(a.confirmTrade(team.id,offer,choice)).toBe(true);
    expect(a.confirmTrade(team.id,offer,choice)).toBe(false);
    expect(stale.confirmTrade(team.id,stale.getSnapshot().clubs[0].offer!,choice)).toBe(false);
    const updated=h.open().getSnapshot().teams[0];
    expect(updated).toEqual({...team, roster:team.roster.map((id,i)=>i===2?choice.incoming:id)});
    expect(h.match.start(updated,"Easy")?.roster).toEqual(updated.roster);
  });
});
