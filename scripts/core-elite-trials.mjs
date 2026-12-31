// Run from the repo root: node scripts/core-elite-trials.mjs [anchor|light|both]
import assert from "node:assert/strict";
import { createServer } from "vite";

const [selection = "both"] = process.argv.slice(2);
assert(["anchor", "light", "both"].includes(selection));
const seed = 297503;
const styles = ["Balanced", "Aggressive", "Defensive", "Tactical"];
const signings = [
  ["viper", "core-011"], ["viperDef5", "core-011", { defence: 5 }],
  ["widowmaker", "core-013"], ["widowmakerDef7", "core-013", { defence: 7 }],
  ["showtime", "core-012"], ["deadlock", "core-014"], ["overkill", "core-015"],
];
const comparisons = [
  ["runner", "core-001"], ["viperRange1", "core-011", { range: 1 }],
  ["sniper", "core-005"], ["widowmakerRange5", "core-013", { range: 5 }],
];

// Separate streams keep a rejected draft from changing the opposition.
function stream(key) {
  let state = seed;
  for (const letter of key) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32;
  };
}

const server = await createServer({
  configFile: false, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
});

try {
  const load = name => server.ssrLoadModule("/src/" + name + ".ts");
  const { coreCardDefinition, isCoreRoster } = await load("engine/coreSet");
  const { profiles } = await load("ui/playtest/playerStudy");
  for (const [, id, patch] of signings) if (patch) assert.deepEqual(patch, profiles[id].stats);
  const { draftRoster, createAICoachProfile, aiIntelligenceBands } = await load("engine/aiCoach");
  const { franchises } = await load("engine/franchises");
  const { matchRoster, franchiseRosters } = await load("engine/franchiseRosters");
  const { simulateMatch } = await load("simulation/match");
  const ai = await load("engine/ai");

  // Keep both sides of every pairing fixed except the tenth card under test.
  const opponents = franchises.filter(f => !franchiseRosters[f.id].some(id => id === "core-011" || id === "core-013"));
  assert.equal(opponents.length, 8);
  function draftNine(profile, block, cohort) {
    // Avoid a second copy of the Standard controls, or exclude all other heavy Players.
    const exclude = cohort === "anchor" ? ["core-001", "core-005"] : ["core-006", "core-010"];
    for (let i = 0; i < 200; i++) {
      const key = `test/${block}/${i}`;
      const nine = draftRoster(profile, { offers: stream(key + "o"), selections: stream(key + "s") }).slice(0, 9);
      if (!nine.some(id => exclude.includes(id))) return nine;
    }
    throw new Error("No matching draft for " + profile.playingStyle);
  }

  function run(cohort) {
    const variants = cohort === "anchor" ? [...signings, ...comparisons] : signings;
    const totals = Object.fromEntries(variants.map(([label]) => [label, {
      wins: 0, draws: 0, timeouts: 0, opened: 0, played: 0, damage: 0, knockouts: 0,
    }]));
    for (const [block, playingStyle] of styles.entries()) {
      const profile = { draftingIntelligence: 55, tacticalIntelligence: 55, playingStyle };
      const nine = draftNine(profile, block, cohort);
      for (const { id, initialTier } of opponents) {
        const random = stream(`opponent/${block}/${id}`);
        const b = { profile: createAICoachProfile(aiIntelligenceBands[initialTier - 1].through, random),
          roster: matchRoster(id, random) };
        for (const [label, card, patch] of variants) {
          const stats = totals[label];
          const a = { profile, roster: [...nine, card] };
          assert(isCoreRoster(a.roster));
          // In-memory catalogue only. Restore before the next comparison.
          const attrs = coreCardDefinition(card).effect.attributes;
          const original = { ...attrs };
          Object.assign(attrs, patch);
          for (const blue of ["a", "b"]) for (const first of ["blue", "red"]) {
            const side = blue === "a" ? "blue" : "red";
            const controller = { ...ai, playAIMatchTurn(...args) {
              const outcome = ai.playAIMatchTurn(...args);
              for (const e of outcome.events) {
                const hit = e.kind === "damage" && e.damage;
                if (hit?.actual && hit.source?.player === side && hit.source.kind === card) {
                  stats.damage += hit.actual;
                  stats.knockouts += Number(!!hit.knockout);
                }
              }
              return outcome;
            }};
            const m = simulateMatch({ group: id, block, coaches: { a, b }, blue, first, maxTurns: 60 },
              () => 0, { a: controller, b: controller });
            stats.wins += Number(m.result === side);
            stats.draws += Number(m.result === "draw");
            stats.timeouts += Number(m.result === "timeout");
            stats.opened += Number(m.teams[side].openingUsed.includes(card));
            stats.played += Number(m.teams[side].used.includes(card));
          }
          Object.assign(attrs, original);
        }
      }
    }
    return totals;
  }

  const cohorts = selection === "both" ? ["anchor", "light"] : [selection];
  console.log(JSON.stringify({ seed, gamesPerVariant: styles.length * opponents.length * 4,
    results: Object.fromEntries(cohorts.map(c => [c, run(c)])) }, null, 2));
} finally {
  await server.close();
}
