import { describe, expect, it } from "vitest";
import { createDraftNightSession } from "../draft/draftNightSession";
import { createDraftSeriesStorage, emptySeriesSave } from "../draft/draftSeriesStorage";
import { buildProgressionFixture } from "../playtest/progressionFixtures";
import { eliteOffer } from "../../engine/teamDraft";

function harness() {
  const data = new Map<string,string>();
  const storage = createDraftSeriesStorage(() => ({
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key,value); },
    removeItem: key => { data.delete(key); },
  }));
  const open = () => createDraftNightSession(() => 0, storage);
  const seed = (value:unknown) => data.set("bloodzone.draft-series", JSON.stringify(value));
  return {storage,open,seed};
}

describe("professional team slots", () => {
  it("reserves just one slot, releases a partial draft and prevents fourth occupancy", () => {
    const {open,storage} = harness();
    const a=open();
    expect(a.getSnapshot().clubs).toHaveLength(0);
    a.start();
    const first = a.getSnapshot();
    expect(first.campaignSlot).toBe(1);
    a.start();
    expect(a.getSnapshot()).toBe(first);
    expect(open().getSnapshot().campaignSlot).toBe(1);
    expect(a.disband(first.series!)).toBe(true);
    const full=buildProgressionFixture("full");
    expect(storage.write({...full,series:first.series,campaignSlot:1},null).kind).toBe("invalid");
    expect(storage.write(full,null).kind).toBe("saved");
    const b=open();
    b.start();
    expect(b.getSnapshot().series).toBeNull();
    expect(b.disbandTeam(b.getSnapshot().teams[1])).toBe(true);
    b.start();
    expect(open().getSnapshot().campaignSlot).toBe(2);
    expect(open().getSnapshot().clubs.map(c=>c.slot)).toEqual([1,3]);
  });

  it("promotes the reserved entity only after trading and permits the same Elite on two teams", () => {
    const {open,storage}=harness();
    const initial=buildProgressionFixture("pendingSigning");
    const existing=buildProgressionFixture("oneTeam");
    const offer=initial.signing!;
    if (typeof offer !== "object" || !("cards" in offer)) throw Error();
    const team=existing.teams[0];
    const other={...team,roster:[offer.cards[0],...team.roster.slice(1)]};
    expect(storage.write({...initial,teams:[other],clubs:existing.clubs,campaignSlot:2},null).kind).toBe("saved");
    const a=open(), stale=open(), id=initial.series!.id;
    const shown=a.getSnapshot().signing as typeof offer;
    expect(a.registerTeam(id,buildProgressionFixture("registrationReady").registration!.identity)).toBeUndefined();
    expect(a.rejectPack(id,shown)).toBe(false);
    expect(a.confirmTrade(id,shown,{position:1,incoming:"core-001"})).toBe(false);
    expect(a.confirmTrade(id,shown,{position:1,incoming:shown.cards[0]})).toBe(true);
    expect(stale.confirmTrade(id,stale.getSnapshot().signing as typeof offer,{position:2,incoming:shown.cards[1]})).toBe(false);
    expect(open().registerTeam(id,team)).toBeUndefined(); // Legacy badges remain display-only.
    const registered=open().registerTeam(id,buildProgressionFixture("registrationReady").registration!.identity)!;
    expect(registered.id).toBe(id);
    expect(registered.roster[1]).toBe(other.roster[0]);
    expect(registered.foundingRoster).toEqual(initial.series!.roster);
    expect(open().getSnapshot().clubs.map(c=>c.slot)).toEqual([1,2]);
    expect(open().getSnapshot().signings).toEqual([]);
  });

  it("archives a v8 collection, receipt, packs and signing without allocating them or reissuing them", () => {
    const {seed,open}=harness();
    const {teams}=buildProgressionFixture("severalTeams");
    const legacy={collection:{"core-001":5},packs:{unopened:{"core-pack":3},receipt:{packId:"core-pack",cards:Array(5).fill("core-001")}},
      signings:[{teamId:teams[0].id,offer:eliteOffer(()=>0)}]};
    const old={version:8,...emptySeriesSave,...legacy,teams};
    for (const signings of [[...legacy.signings,...legacy.signings],[{...legacy.signings[0],teamId:"absent"}],
      [{...legacy.signings[0],offer:Array(4).fill("core-011")}]]){
      seed({...old,signings});
      expect(open().getSnapshot().notice).toBe("corrupt");
    }
    seed(old);
    const a=open();
    expect(a.getSnapshot().teams).toEqual(teams);
    a.start();
    expect(open().getSnapshot().clubs.every(c=>!c.offer&&!c.unopened["core-pack"])).toBe(true);
    expect(open().getSnapshot()).toMatchObject(legacy);
    const b=open();
    b.disbandTeam(b.getSnapshot().teams[0]);
    expect(open().getSnapshot()).toMatchObject(legacy);
  });

  it("migrates a partly named v8 qualifier and persists its four offers before editing resumes", () => {
    const { seed, open } = harness();
    const original = buildProgressionFixture("registration");
    seed({ ...original, version: 8 });
    const a = open();
    expect(a.getSnapshot().signing).toBe("pending");
    expect(a.beginSigning(a.getSnapshot().series!)).toBe(true);
    expect(open().getSnapshot().signing).toEqual(a.getSnapshot().signing);
    expect(open().getSnapshot().registration).toEqual(original.registration);
    expect(a.registerTeam(original.series!.id, original.registration!.identity)).toBeUndefined();
  });

  it("refuses duplicate slots and invalid active rosters on write and foreign offers on restore", () => {
    const {storage,seed,open} = harness();
    const initial = buildProgressionFixture("teamEditing");
    const [a,b] = initial.clubs;
    expect(storage.write({...initial, clubs:[a,{...b,slot:a.slot}]}, null).kind).toBe("invalid");
    expect(storage.write({...initial, teams:initial.teams.map(t=>({...t,roster:[]}))}, null).kind).toBe("invalid");
    expect(storage.write(initial,null).kind).toBe("saved");
    const saved = storage.read();
    if (saved.kind !== "ready") throw Error();
    seed({...JSON.parse(saved.raw!),clubs:[a,{...b,offer:a.offer}]});
    expect(open().getSnapshot().notice).toBe("corrupt");
  });

  it("restores pre-editor v5 rosters and keeps the full overflow original until explicit resolution", () => {
    const {seed,open}=harness();
    const {teams}=buildProgressionFixture("full");
    const old={version:5,...emptySeriesSave,teams:teams.map(t=>({...t,roster:t.foundingRoster,foundingRoster:undefined})),
      series:buildProgressionFixture("partial").series};
    seed(old);
    const a=open();
    expect(a.getSnapshot().teams[0].foundingRoster).toEqual(teams[0].foundingRoster);
    expect(a.resolveOverflow([teams[0].id])).toBe(false);
    expect(a.resolveOverflow([teams[0].id,teams[2].id])).toBe(true);
    expect(open().getSnapshot().archive).toBe(JSON.stringify(old));
    expect(open().getSnapshot().campaignSlot).toBe(3);
  });
});
