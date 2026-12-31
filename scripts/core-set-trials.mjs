// Run one isolated experiment per Node process. Example: node scripts/core-set-trials.mjs single skills 128
import assert from "node:assert/strict";
import { createServer } from "vite";
import { scenarios, shapes } from "./core-draft-odds.mjs";

const [mix = "single", roster = "skills", count = "128"] = process.argv.slice(2);
const individual = { pin: "core-003", counter: "core-004", retreat: "core-026" };
assert(Object.hasOwn(scenarios, mix) && ["original", "stats", ...Object.keys(individual), "skills", "rook", "feedback", "drummer", "heavy", "duet"].includes(roster));
const matches = Number(count);
assert(Number.isSafeInteger(matches) && matches > 0 && matches % 4 === 0, "Supply matches per skill level in blocks of four");

// Expose the two private registries only on this disposable Vite module graph.
// Load and configure them before the engine derives any lookups or draft pools.
const server = await createServer({
  configFile: false, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  plugins: [{
    name: "isolated-core-study",
    transform(code, id) {
      if (id.endsWith("/src/engine/coreSet.ts")) return code + "\nexport { catalogue };";
      if (id.endsWith("/src/engine/teamDraft.ts")) return code + "\nexport { mixed };";
    },
  }],
});

try {
  const load = name => server.ssrLoadModule("/src/" + name + ".ts");
  const { CORE_SET, RESERVED_ARENA_CARDS, catalogue } = await load("engine/coreSet");
  const { rehearsalEffect } = await load("ui/playtest/coreHistory");
  const { profiles } = await load("ui/playtest/playerStudy");
  assert.equal(CORE_SET.length, 25);
  if (roster !== "skills") {
    for (const card of CORE_SET) {
      if (card.category !== "Player") continue;
      const previous = rehearsalEffect(card.id, false);
      const statsOnly = roster === "stats" || (Object.hasOwn(individual, roster) && card.id !== individual[roster]);
      if (roster === "original") card.effect = previous;
      else if (statsOnly) card.effect = { ...card.effect, abilities: previous.abilities };
    }
    // Use exactly the Player Lab prints for the two shortlisted changes.
    for (const [study, id] of [["rook", "core-008"], ["heavy", "core-009"]]) {
      if (roster !== study && roster !== "duet") continue;
      const player = catalogue.get(id);
      player.cost = profiles[id].cost ?? player.cost;
      Object.assign(player.effect.attributes, profiles[id].stats);
    }
    if (roster === "drummer") catalogue.get("core-009").effect.attributes.movement = 4;
    if (roster === "feedback") {
      const player = catalogue.get("core-009");
      player.cost = 2;
      Object.assign(player.effect.attributes, { attack: 3, defence: 14 });
    }
  }
  if (mix === "station") {
    const station = RESERVED_ARENA_CARDS.find(c => c.number === "019");
    catalogue.set(station.id, station);
    CORE_SET.push(station);
  }
  const { mixed } = await load("engine/teamDraft");
  assert.deepEqual(mixed.map(c => [c.standard, c.arena, c.special]), shapes);
  let cumulative = 0;
  for (const [i, option] of mixed.entries()) {
    assert.equal(option.below, (cumulative += scenarios.single.weights[i]) / 100);
    option.below = scenarios[mix].weights.slice(0, i + 1).reduce((a, b) => a + b) / 100;
  }
  const { scheduledMatches } = await load("simulation/experiments");
  const { simulateMatch } = await load("simulation/match");
  const ai = await load("engine/ai");
  const cards = Object.fromEntries(CORE_SET.map(c => [c.number, { offers: 0, picks: 0, played: 0, opened: 0 }]));
  const turns = [];
  const zero = () => 0;
  for (const [level, seed] of [[20, 6547], [50, 34019], [75, 79559], [95, 120233]]) {
    const profile = { draftingIntelligence: level, tacticalIntelligence: level };
    const plans = scheduledMatches({ experiment: "core", seed, first: "random", mirrored: true, matches,
      profileA: profile, profileB: profile }, zero);
    for (const [i, plan] of plans.entries()) {
      // Each pair drafts once and plays all four combinations of seat and initiative.
      if (i % 4 === 0) for (const coach of Object.values(plan.coaches)) {
        for (const { offer, choice } of coach.draft.picks) {
          for (const id of offer) cards[id.slice(5)].offers++;
          cards[choice.slice(5)].picks++;
        }
      }
      const seen = new Set();
      const controller = { ...ai, playAIMatchTurn(...args) {
        const result = ai.playAIMatchTurn(...args);
        for (const event of result.events) {
          if (event.trigger) seen.add(event.trigger);
          if (event.movement === "retreat") seen.add("retreat");
        }
        return result;
      }};
      const m = simulateMatch({ ...plan, maxTurns: 60 }, zero, { a: controller, b: controller });
      for (const team of Object.values(m.teams)) {
        for (const id of team.used) cards[id.slice(5)].played++;
        for (const id of team.openingUsed) cards[id.slice(5)].opened++;
      }
      turns.push({ level, first: m.result === m.first, ko: m.firstElimination?.turn === 1,
        turns: m.turns, result: m.result, events: [...seen] });
    }
  }
  for (const c of Object.values(cards)) assert(c.opened <= c.played && c.played <= 4 * c.picks);
  const total = f => turns.filter(f).length;
  console.log(JSON.stringify({ mix, roster, matches: turns.length,
    firstWins: total(t => t.first), firstKO: total(t => t.ko), draws: total(t => t.result === "draw"),
    timeouts: total(t => t.result === "timeout"), meanTurns: turns.reduce((n,t) => n+t.turns, 0) / turns.length,
    triggers: Object.fromEntries(["counter", "ensnare", "retreat"].map(k => [k, total(t => t.events.includes(k))])),
    cards }, null, 2));
} finally {
  await server.close();
}
