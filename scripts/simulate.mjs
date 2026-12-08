import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { createServer } from "vite";

const usage = `Usage: npm run simulate -- [options]
  --experiment baseline|drafting|tactical|styles|core|series  (default: baseline)
  --seed N                      Unsigned 32-bit seed (default: 7781)
  --matches N                   Match budget (default: 48)
  --max-turns N                 Maximum combat team turns per match (default: 60)
  --first blue|red|random       First seat, or base condition for mirroring (default: random)
  --mirror yes|no               Four seat/initiative combinations per block (default: yes except series)
  --opening-bonus FIRST,SECOND  Extra Actions on each Coach's first combat turn (default: 0,1)
  --draft-a N / --draft-b N     Drafting intelligence, 0–100
  --tactical-a N / --tactical-b N  Tactical intelligence, 0–100
  --style-a NAME / --style-b NAME  Aggressive, Defensive, Tactical or Balanced
  --roster-a CHOICE / --roster-b CHOICE  draft, reference or ten comma-separated Core Set IDs
  --output FILE                 Write JSON, including individual matches and draft offers
  --resource-trace              Include Action opportunities for Players costing at least four
  --reference-root DIR          Compare against the AI in another BLOODZONE checkout
  --reference-side a|b|both     Slots using the reference AI (default: b)
  --summary-only                Omit individual matches and series from output
  --help                        Show these options`;

function member(value, allowed, name) {
  if (!allowed.includes(value)) throw new Error(`Invalid ${name}: ${value}.`);
  return value;
}

function integer(raw, min, max, name) {
  const value = /^[0-9]+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid ${name}: ${raw}.`);
  return value;
}

async function main() {
  const strings = ["experiment", "seed", "matches", "max-turns", "first", "mirror", "opening-bonus", "output",
    "draft-a", "draft-b", "tactical-a", "tactical-b", "style-a", "style-b", "roster-a", "roster-b",
    "reference-root", "reference-side"];
  const { values } = parseArgs({ options: {
    ...Object.fromEntries(strings.map((key) => [key, { type: "string" }])),
    help: { type: "boolean" }, "summary-only": { type: "boolean" }, "resource-trace": { type: "boolean" },
  } });
  if (values.help) {
    process.stdout.write(`${usage}\n`);
    return;
  }
  const headless = { configFile: false, optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, watch: null, ws: false } };
  const server = await createServer(headless);
  let referenceServer;
  try {
    const { experiments, styles, runExperiment } = await server.ssrLoadModule("/src/simulation/experiments.ts");
    const experiment = member(values.experiment ?? "baseline", experiments, "experiment");
    const profile = (slot) => {
      const fields = Object.fromEntries([
        [`draft-${slot}`, "draftingIntelligence"], [`tactical-${slot}`, "tacticalIntelligence"],
      ].filter(([key]) => values[key] !== undefined).map(([key, field]) => [field, integer(values[key], 0, 100, key)]));
      if (values[`style-${slot}`]) fields.playingStyle = member(values[`style-${slot}`], styles, `style-${slot}`);
      return Object.keys(fields).length ? fields : undefined;
    };
    const roster = (slot) => {
      const value = values[`roster-${slot}`];
      return !value || value === "draft" || value === "reference" ? value : value.split(",").map((id) => id.trim());
    };
    const rawBonus = values["opening-bonus"];
    let openingActionBonus;
    if (rawBonus !== undefined) {
      const parts = rawBonus.split(",");
      if (parts.length !== 2) throw new Error("Expected --opening-bonus FIRST,SECOND.");
      const [first, second] = parts.map((part) => integer(part, 0, Number.MAX_SAFE_INTEGER, "opening-bonus"));
      openingActionBonus = { first, second };
    }
    const config = {
      experiment, seed: integer(values.seed ?? "7781", 0, 0xffffffff, "seed"),
      matches: integer(values.matches ?? "48", 1, Number.MAX_SAFE_INTEGER, "matches"),
      maxTurns: integer(values["max-turns"] ?? "60", 0, Number.MAX_SAFE_INTEGER, "max-turns"),
      first: member(values.first ?? "random", ["blue", "red", "random"], "first"),
      mirrored: member(values.mirror ?? (experiment === "series" ? "no" : "yes"), ["yes", "no"], "mirror") === "yes",
      openingActionBonus, ...(values["resource-trace"] && { traceResources: true }),
      profileA: profile("a"), profileB: profile("b"), rosterA: roster("a"), rosterB: roster("b"),
    };
    const controllers = {};
    let reference;
    const referenceRoot = values["reference-root"];
    if (referenceRoot) {
      if (!openingActionBonus) throw new Error("Supply an explicit --opening-bonus for a cross-revision comparison.");
      const side = member(values["reference-side"] ?? "b", ["a", "b", "both"], "reference-side");
      const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: referenceRoot, encoding: "utf8" }).trim();
      reference = { commit, side };
      referenceServer = await createServer({ ...headless, root: referenceRoot });
      const ai = await referenceServer.ssrLoadModule("/src/engine/ai.ts");
      if (side !== "b") controllers.a = ai;
      if (side !== "a") controllers.b = ai;
    } else if (values["reference-side"]) {
      throw new Error("--reference-side requires --reference-root.");
    }
    const start = performance.now();
    const result = runExperiment(config, undefined, controllers);
    const elapsedMs = performance.now() - start;
    const payload = { version: result.version, config, ...(reference && { reference }), elapsedMs, summary: result.summary,
      ...(!values["summary-only"] && values.output && { records: result.records, series: result.series }) };
    const json = `${JSON.stringify(payload, null, 2)}\n`;
    if (values.output) {
      await writeFile(values.output, json, { flag: "wx" });
      process.stdout.write(`${experiment}: ${result.summary.matches} matches in ${(elapsedMs / 1000).toFixed(2)} s, wrote ${values.output}\n`);
    } else {
      process.stdout.write(json);
    }
  } finally {
    await referenceServer?.close();
    await server.close();
  }
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
