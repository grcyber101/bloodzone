// node scripts/core-draft-odds.mjs
// Foundations First only. All probabilities describe offers, not Coach decisions.
import assert from "node:assert/strict";

// Standard, Arena, Special in teamDraft.ts cumulative draw order.
export const shapes = [[2, 1, 1], [3, 1, 0], [3, 0, 1], [1, 1, 2], [1, 2, 1]];
export const scenarios = {
  original:{ weights: [50, 15, 15, 10, 10], arenas: 3 },
  single:  { weights: [50, 15, 15, 20, 0], arenas: 3 },
  lighter: { weights: [50, 5, 25, 20, 0], arenas: 3 },
  station: { weights: [50, 15, 15, 10, 10], arenas: 4 },
};

const standards = 12, blockers = 3, specials = 5, elites = 5;
const early = 3, mixed = 7;
const sum = values => values.reduce((a, b) => a + b, 0);

function choose(n, k) {
  if (k < 0 || k > n) return 0;
  let ways = 1;
  for (let i = 1; i <= k; i++) ways = ways * (n - i + 1) / i;
  return ways;
}

// Targets are distinct cards, identified by pool index. For each exact subset
// offered, all other slots must be filled by non-targets from their own pool.
function offerProbabilities(pools, draws, targets) {
  const masks = pools.map((_, i) => targets.map((pool, j) => pool === i ? 1 << j : 0).filter(Boolean));
  const chances = Array.from({ length: 1 << targets.length }, (_, offer) => {
    const probability = sum(draws.map(({ shape, weight }) => pools.reduce((p, size, i) => {
      const included = masks[i].filter(bit => offer & bit).length;
      return p * choose(size - masks[i].length, shape[i] - included) / choose(size, shape[i]);
    }, weight)));
    return { offer, probability };
  });
  assert(Math.abs(sum(chances.map(c => c.probability)) - 1) < 1e-12);
  return chances.filter(c => c.probability > 0);
}

// One draft may admit many different pick paths. Group it by the set of all
// reachable target subsets, so even a draft admitting several paths counts once.
// Bit h denotes that hand h is achievable. Hand 0 starts empty.
function attainable(pools, draws, targets) {
  assert(targets.length <= 3);
  const full = (1 << targets.length) - 1;
  const first = offerProbabilities(pools, [{ shape: [4, 0, 0], weight: 1 }], targets);
  const rest = offerProbabilities(pools, draws, targets);
  let states = new Map([[1, 1]]);
  for (let pick = 0; pick < early + mixed; pick++) {
    const next = new Map();
    for (const [hands, mass] of states) {
      for (const { offer, probability } of pick < early ? first : rest) {
        let after = hands;
        for (let h = 0; h < full; h++) {
          if (!(hands & (1 << h))) continue;
          for (let bit = 1; bit <= full; bit *= 2) {
            if (offer & bit) after |= 1 << (h | bit); // Add at most one card from this offer.
          }
        }
        next.set(after, (next.get(after) ?? 0) + mass * probability);
      }
    }
    states = next;
  }
  assert(Math.abs(sum([...states.values()]) - 1) < 1e-12);
  return sum([...states].map(([hands, mass]) => hands & (1 << full) ? mass : 0));
}

export function draftOdds({ weights, arenas }) {
  assert([3, 4].includes(arenas), "Three blockers, optionally plus Power Station");
  assert(Array.isArray(weights) && weights.length === shapes.length &&
    shapes.every((_, i) => Number.isInteger(weights[i]) && weights[i] >= 0) &&
    sum(weights) === 100, "Supply one nonnegative integer percentage per shape, totalling 100");
  const pools = [standards, arenas, specials];
  const draws = shapes.map((shape, i) => ({ shape, weight: weights[i] / 100 }));
  const [s, a, p] = pools.map((_, i) => sum(draws.map(d => d.weight * d.shape[i])));
  // Each round samples without replacement, then resets all pools.
  const standard = 1 - (1 - 4 / standards) ** early * (1 - s / standards) ** mixed;
  const arena = 1 - (1 - a / arenas) ** mixed;
  const special = 1 - (1 - p / specials) ** mixed;
  const solidFaces = mixed * a * blockers / arenas;
  const distinct = standards * standard + arenas * arena + specials * special;
  const doubleArena = sum(draws.filter(d => d.shape[1] === 2).map(d => d.weight));
  const doubleBlocker = doubleArena * choose(blockers, 2) / choose(arenas, 2);
  const nonElites = sum(pools);
  return {
    faces: { standard: early * 4 + mixed * s, arena: mixed * a, special: mixed * p,
      solid: solidFaces, repeatedSolid: solidFaces - blockers * arena, distinct },
    seen: { standard, arena, special,
      atLeastOneDoubleArenaOffer: 1 - (1 - doubleArena) ** mixed,
      atLeastOneDoubleBlockerOffer: 1 - (1 - doubleBlocker) ** mixed },
    attainable: {
      irisAndVelvet: attainable(pools, draws, [0, 0]),
      gillBrontLuma: attainable(pools, draws, [0, 0, 0]),
      brontAndEnergyShield: attainable(pools, draws, [0, 2]),
      gillVelvetFirepower: attainable(pools, draws, [0, 0, 2]),
      playerAndSpecificArena: attainable(pools, draws, [0, 1]),
    },
    newEliteInPackHoldingOne: 1 - choose(nonElites, 4) / choose(nonElites + elites - 1, 4),
  };
}

if (import.meta.main) {
  const results = Object.fromEntries(Object.entries(scenarios).map(([key, scenario]) =>
    [key, { ...scenario, ...draftOdds(scenario) }]));
  console.log(JSON.stringify(results, (_, v) => typeof v === "number" ? Number(v.toFixed(10)) : v, 2));
}
