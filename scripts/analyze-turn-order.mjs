import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";

const [output, ...files] = process.argv.slice(2);
if (!output || ![3, 4].includes(files.length)) throw new Error("Usage: node scripts/analyze-turn-order.mjs OUTPUT [A.json] B.json C.json D.json");
const inputs = await Promise.all(files.map(async (path) => JSON.parse(await readFile(path, "utf8"))));
const labels = files.length === 4 ? ["A", "B", "C", "D"] : ["B", "C", "D"];
const bonuses = { A: [0, 2], B: [0, 1], C: [0, 0], D: [1, 0] };
const roles = ["first", "second"];
const opposite = (team) => team === "blue" ? "red" : "blue";
const coachData = ({ profile, roster }) => ({ profile, roster });
const coachesOf = ({ coaches }) => Object.fromEntries(Object.entries(coaches).map(([slot, coach]) => [slot, coachData(coach)]));
const condition = ({ block, blue, first, openingFormation, teams }) => ({
  block, blue, first, openingFormation, openingSpent: [teams.blue.openingSpent, teams.red.openingSpent],
});
const withoutBonus = ({ openingActionBonus, ...config }) => config;

const base = inputs[labels.indexOf("B")];
const control = base.records;
const blocks = [...new Set(control.map(({ block }) => block))];
const blockIndices = blocks.map((block) => control.flatMap((match, index) => match.block === block ? [index] : []));
for (const indices of blockIndices) {
  assert.equal(indices.length, 4);
  assert.equal(new Set(indices.map((index) => `${control[index].blue}/${control[index].first}`)).size, 4);
  for (const index of indices) assert.deepEqual(coachesOf(control[index]), coachesOf(control[indices[0]]));
}
for (const [arm, { config, records }] of inputs.entries()) {
  const [first, second] = bonuses[labels[arm]];
  assert.deepEqual(config.openingActionBonus, { first, second });
  assert.deepEqual(withoutBonus(config), withoutBonus(base.config));
  assert.equal(config.mirrored, true);
  assert.equal(records.length, control.length);
  assert.equal(records.length, config.matches);
  for (const [index, record] of records.entries()) {
    assert.deepEqual(condition(record), condition(control[index]));
    assert.deepEqual(coachesOf(record), coachesOf(control[index]));
  }
}

function matchMetrics(match) {
  const { first, result, firstRound, teams } = match;
  const second = opposite(first);
  const values = {
    firstWin: Number(result === first), secondWin: Number(result === second),
    blueWin: Number(result === "blue"), redWin: Number(result === "red"),
    blueWinsWhenFirst: first === "blue" ? Number(result === "blue") : null,
    blueWinsWhenSecond: first === "red" ? Number(result === "blue") : null,
    blueMinusRed: Number(result === "blue") - Number(result === "red"),
    draw: Number(result === "draw"), timeout: Number(result === "timeout"), duration: match.turns,
  };
  for (const [role, team] of [["first", first], ["second", second]]) {
    const turn = firstRound.find((entry) => entry.team === team);
    const { unspentActions, finalActions, openingSpent } = teams[team];
    values[`${role}OpeningSpend`] = openingSpent;
    values[`${role}FirstTurnPlayed`] = Number(!!turn);
    values[`${role}FirstTurnAvailable`] = turn?.available ?? null;
    values[`${role}FirstTurnSpend`] = turn?.spent ?? null;
    values[`${role}FirstTurnReinforced`] = turn ? Number(turn.reinforcements.length > 0) : null;
    values[`${role}FirstDamage`] = Number(match.firstDamage?.sourceTeam === team);
    values[`${role}FirstElimination`] = Number(match.firstElimination?.sourceTeam === team);
    values[`${role}RoundOneDamage`] = firstRound.reduce((sum, entry) => sum + entry.damageInflicted[team], 0);
    values[`${role}OpeningTurnDamage`] = turn?.damageInflicted[team] ?? null;
    values[`${role}OwnTurnDamageTaken`] = turn?.damageTaken[team] ?? null;
    values[`${role}FinalUnspent`] = finalActions;
    values[`${role}TurnMeanUnspent`] = unspentActions.length
      ? unspentActions.reduce((sum, actions) => sum + actions, 0) / unspentActions.length : null;
  }
  return values;
}

const bootstrapSeed = 7782;
const replicates = 10000;
let state = bootstrapSeed;
const samples = Array.from({ length: replicates }, () => blocks.map(() => {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return Math.floor(state / 2 ** 32 * blocks.length);
}));

function estimate(values) {
  const byBlock = blockIndices.map((indices) => {
    const valuesInBlock = indices.map((index) => values[index]).filter((value) => value !== null);
    return { sum: valuesInBlock.reduce((sum, value) => sum + value, 0), n: valuesInBlock.length };
  });
  const sum = byBlock.reduce((total, block) => total + block.sum, 0);
  const n = byBlock.reduce((total, block) => total + block.n, 0);
  const distribution = [];
  for (const sample of samples) {
    let numerator = 0;
    let denominator = 0;
    for (const index of sample) {
      numerator += byBlock[index].sum;
      denominator += byBlock[index].n;
    }
    if (denominator) distribution.push(numerator / denominator);
  }
  distribution.sort((a, b) => a - b);
  const percentile = (p) => distribution[Math.floor(p * (distribution.length - 1))] ?? null;
  return { sum, n, mean: n ? sum / n : null, interval95: [percentile(0.025), percentile(0.975)] };
}

const observations = inputs.map(({ records }) => records.map(matchMetrics));
const arms = Object.fromEntries(inputs.map(({ config, records }, index) => {
  const metrics = Object.fromEntries(Object.keys(observations[index][0]).map((metric) => [metric,
    estimate(observations[index].map((values) => values[metric]))]));
  const durations = records.map(({ turns }) => turns).sort((a, b) => a - b);
  return [labels[index], { config, metrics, medianTurns: (durations[Math.floor((durations.length - 1) / 2)] +
    durations[Math.floor(durations.length / 2)]) / 2, p95Turns: durations[Math.ceil(0.95 * durations.length) - 1],
    maxTurnsObserved: durations.at(-1) }];
}));

const paired = Object.fromEntries([["B", "A"], ["C", "B"], ["C", "A"], ["D", "C"], ["D", "B"]]
  .filter(([, from]) => labels.includes(from)).map(([to, from]) => {
  const after = observations[labels.indexOf(to)];
  const before = observations[labels.indexOf(from)];
  const metrics = ["firstWin", "secondWin", "firstRoundOneDamage", "secondRoundOneDamage",
    ...roles.map((role) => `${role}FirstTurnReinforced`)];
  return [`${to}-${from}`, Object.fromEntries(metrics.map((metric) => [metric, estimate(after.map((values, index) =>
    values[metric] === null || before[index][metric] === null ? null : values[metric] - before[index][metric]))]))];
}));

const rosterBlocks = blockIndices.map(([index]) => ({ block: control[index].block, coaches: coachesOf(control[index]) }));
const matches = inputs.flatMap(({ records }, index) => records.map(({
  block, blue, first, result, turns, teams, firstDamage, firstElimination, firstRound,
}) => ({ arm: labels[index], block, blue, first, result, turns, teams, firstDamage, firstElimination,
  firstRound: firstRound.map(({ events, ...turn }) => turn),
})));
const summary = { version: 1, blocks: blocks.length, bootstrapSeed, replicates, arms, paired };
// Keep one compact line per match while leaving the summaries readable.
const json = JSON.stringify(summary, null, 2).slice(0, -2) +
  `,\n  "rosterBlocks": [\n    ${rosterBlocks.map((row) => JSON.stringify(row)).join(",\n    ")}\n  ],` +
  `\n  "matches": [\n    ${matches.map((row) => JSON.stringify(row)).join(",\n    ")}\n  ]\n}\n`;
await writeFile(output, json, { flag: "wx" });
