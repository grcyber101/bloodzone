import { describe, expect, it } from "vitest";
import { playAIMatchTurn, playAISetup } from "../engine/ai";
import { createBattle } from "../engine/battle";
import { validateCoreDeck } from "../engine/coreSet";
import { runExperiment, scheduledMatches, type SimulationConfig } from "./experiments";
import { otherSlot, simulateMatch } from "./match";
import { summarize, teamOutcome } from "./metrics";

const config: SimulationConfig = { seed: 991, matches: 4, maxTurns: 12, experiment: "baseline", mirrored: true, first: "random" };
const noClock = () => 0;

describe("competitive simulation", () => {
  it("reproduces procedural rosters, exposures and outcomes with the same seed", () => {
    const input = { ...config, experiment: "core" as const, rosterA: "draft" as const };
    const first = runExperiment(input, noClock);
    expect(runExperiment(input, noClock)).toEqual(first);
    expect(first.records[0].coaches.a.draft?.picks).toHaveLength(10);
    expect(first.summary.drafts).toBe(2);
    expect(Object.values(first.summary.cards).reduce((sum, card) => sum + card.offers, 0)).toBe(80);
    expect(Object.values(first.summary.cards).reduce((sum, card) => sum + card.selected, 0)).toBe(20);
    expect(scheduledMatches({ ...input, seed: input.seed + 1 })[0].coaches).not.toEqual(first.records[0].coaches);
  });

  it("mirrors both colours and initiative without redrafting either roster", () => {
    const plans = scheduledMatches({ ...config, experiment: "drafting", first: "blue" });
    expect(new Set(plans.map(({ blue, first }) => `${blue}/${first}`)).size).toBe(4);
    expect(plans[0].first).toBe("blue");
    for (const plan of plans) {
      expect(plan.coaches).toBe(plans[0].coaches);
      for (const { roster } of Object.values(plan.coaches)) expect(validateCoreDeck(roster).valid).toBe(true);
    }
    expect(() => scheduledMatches({ ...config, matches: 3 })).toThrow(/divisible by four/);
  });

  it("isolates tactical skill and the two types of style effect in controlled presets", () => {
    const tactical = scheduledMatches({ ...config, experiment: "tactical" })[0].coaches;
    expect(tactical.a.roster).toBe(tactical.b.roster);
    expect(tactical.a.profile.tacticalIntelligence).not.toBe(tactical.b.profile.tacticalIntelligence);
    expect(tactical.a.profile.draftingIntelligence).toBe(tactical.b.profile.draftingIntelligence);
    const stylePlans = scheduledMatches({ ...config, experiment: "styles", matches: 48 });
    const tacticalPair = stylePlans[0].coaches;
    const draftPair = stylePlans[24].coaches;
    expect(tacticalPair.a.roster).toBe(tacticalPair.b.roster);
    expect(tacticalPair.a.profile.playingStyle).not.toBe(tacticalPair.b.profile.playingStyle);
    expect(draftPair.a.profile.playingStyle).toBe("Balanced");
    expect(draftPair.b.profile.playingStyle).toBe("Balanced");
    expect(draftPair.a.draft?.profile.playingStyle).not.toBe(draftPair.b.draft?.profile.playingStyle);
    expect(new Set(stylePlans.map(({ group }) => group)).size).toBe(12);
  });

  it("keeps mirrored rosters, profiles, seats and formations fixed across opening bonuses", () => {
    const input = { ...config, experiment: "core" as const, maxTurns: 2 };
    const baseline = runExperiment(input, noClock).records;
    const bonuses = [{ first: 0, second: 2 }, { first: 0, second: 1 }, { first: 0, second: 0 }, { first: 1, second: 0 }];
    for (const openingActionBonus of bonuses) {
      const records = runExperiment({ ...input, openingActionBonus }, noClock).records;
      for (const [index, { openingActionBonus: bonus, ...record }] of records.entries()) {
        const control = baseline[index];
        expect(bonus).toEqual(openingActionBonus);
        expect(record).toMatchObject({ blue: control.blue, first: control.first, coaches: control.coaches,
          openingFormation: control.openingFormation });
        for (const team of ["blue", "red"] as const) {
          expect(record.teams[team].openingSpent).toBe(control.teams[team].openingSpent);
          const turn = record.firstRound.find((turn) => turn.team === team);
          const role = team === record.first ? "first" : "second";
          expect(turn?.available).toBe(6 - record.teams[team].openingSpent + openingActionBonus[role]);
          expect(turn?.spent).toBe(turn!.available - record.teams[team].unspentActions[0]);
        }
        if (openingActionBonus.first === 0 && openingActionBonus.second === 1) {
          expect(record).toEqual({ ...control, openingActionBonus: undefined });
        }
      }
    }
  });

  it("tracks a separate controller by roster slot and reconciles expensive opening deployments", () => {
    const roster = ["core-015", ...Array(9).fill("core-024")];
    const input = { ...config, rosterA: roster, maxTurns: 1, traceResources: true,
      openingActionBonus: { first: 1, second: 0 } };
    const openingSides: string[] = [];
    const inspected = runExperiment(input, noClock, { b: {
      playAIMatchTurn,
      playAISetup(state, chooseFirst, profile) {
        openingSides.push(state.activeTeam);
        return playAISetup(state, chooseFirst, profile);
      },
    } });
    expect(openingSides.filter((side) => side === "blue")).toHaveLength(2);
    for (const record of inspected.records) for (const team of ["blue", "red"] as const) {
      const [entry] = Object.values(record.recruitment![team]);
      expect(entry).toMatchObject({ definitionId: "core-015", deploymentTurn: 0, affordableTurns: 0, legalTurns: 0 });
    }
  });

  it("matches engine setup and the first legal team turn without manufacturing a result", () => {
    const plan = { ...scheduledMatches(config)[0], maxTurns: 1 };
    const kits = { blue: plan.coaches[plan.blue], red: plan.coaches[otherSlot(plan.blue)] };
    const initial = createBattle(undefined, undefined, { core: { blue: kits.blue.roster, red: kits.red.roster } });
    const blue = playAISetup(initial, () => plan.first, kits.blue.profile).state;
    const open = playAISetup(blue, () => plan.first, kits.red.profile).state;
    const played = playAIMatchTurn(open, kits[plan.first].profile);
    const record = simulateMatch(plan, noClock);
    expect(record.result).toBe(played.state.winner ?? "timeout");
    expect(record.turns).toBe(1);
    for (const team of ["blue", "red"] as const) {
      expect(record.teams[team].unused).toEqual(played.state.resources[team].hand.map(({ definitionId }) => definitionId));
      expect(record.teams[team].finalActions).toBe(played.state.resources[team].actions);
      expect(record.teams[team].openingUsed.length + open.resources[team].hand.length).toBe(10);
    }
    expect(record.teams[plan.first].unspentActions).toEqual([played.state.resources[plan.first].actions]);
    expect(record.decisions.map(({ stage }) => stage)).toEqual(["setup", "setup", "turn"]);
    const capped = simulateMatch({ ...plan, maxTurns: 0 }, noClock);
    expect(capped).toMatchObject({ turns: 0, result: "timeout", shots: 0, lastDamageTurn: null });
  });

  it("completes a mirrored reference block with one win and one loss per decisive match", () => {
    const result = runExperiment({ ...config, seed: 7781, maxTurns: 60 }, noClock);
    const total = result.summary.totals;
    expect(total.blueWins + total.redWins).toBe(4);
    expect(total.draws + total.timeouts).toBe(0);
    expect(result.summary.by["style/Balanced"]).toMatchObject({ entries: 8, wins: 4, losses: 4 });
    expect(result.summary.decisionMs.turn.n).toBe(result.records.reduce((sum, record) => sum + record.turns, 0));
  });

  it("records genuine wins, losses and draws separately from timeouts and counts card copies once per outcome", () => {
    const plan = { ...scheduledMatches(config)[0], maxTurns: 0 };
    const record = simulateMatch(plan, noClock);
    const cards = ["core-001", "core-001"];
    const fixture = {
      ...record,
      coaches: { a: { ...record.coaches.a, roster: [...cards, ...Array(8).fill("core-024")] },
        b: { ...record.coaches.b, roster: [...cards, ...Array(8).fill("core-024")] } },
      teams: { blue: { ...record.teams.blue, used: cards, openingUsed: cards, unused: Array(8).fill("core-024") },
        red: { ...record.teams.red, used: [], openingUsed: [], unused: [...cards, ...Array(8).fill("core-024")] } },
    };
    const summary = summarize([{ ...fixture, result: "blue" }, { ...fixture, result: "draw" }, fixture], [{
      group: "qualification-test", block: 0, wins: 10, losses: 2, draws: 0, timeouts: 0, status: "qualified",
    }, {
      group: "qualification-test", block: 1, wins: 0, losses: 0, draws: 1, timeouts: 2, status: "incomplete",
    }]);
    expect(summary.totals).toEqual({ blueWins: 1, redWins: 0, draws: 1, timeouts: 1 });
    expect(teamOutcome("blue", "red")).toBe("losses");
    expect(summary.by["seat/blue"]).toMatchObject({ wins: 1, losses: 0, draws: 1, timeouts: 1 });
    expect(summary.cards["core-001"]).toMatchObject({ copies: 12, plays: 6, openingPlays: 6, inclusionRate: 1,
      deploymentPerCopy: 0.5, used: { entries: 3, wins: 1, draws: 1, timeouts: 1 } });
    expect(summary.resources.unused.mean).toBe(9);
    expect(summary.qualification["qualification-test"]).toMatchObject({ started: 2, completed: 1, qualified: 1,
      incomplete: 1, qualificationRate: 1 });
  });

  it("keeps a series subject fixed and never counts timeouts as losses or victories", () => {
    const series = runExperiment({ ...config, experiment: "series", mirrored: false, maxTurns: 0 }, noClock);
    expect(series.series).toEqual([{ group: "series/25", block: 0, wins: 0, losses: 0, draws: 0, timeouts: 4, status: "incomplete" }]);
    expect(series.summary.qualification["series/25"].qualificationRate).toBeNull();
    const subject = series.records[0].coaches.a;
    for (const { coaches } of series.records) {
      expect(coaches.a).toBe(subject);
      expect(coaches.b.profile.tacticalIntelligence).toBeGreaterThanOrEqual(10);
      expect(coaches.b.profile.tacticalIntelligence).toBeLessThanOrEqual(40);
    }
    expect(series.summary.drafts).toBe(5);
  });
});
