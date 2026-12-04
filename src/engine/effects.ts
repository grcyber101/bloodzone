import type { Battle, MatchWinner, Unit } from "./types";

export type DamageEffect = {
  kind: "direct-attack" | "ability";
  source: Readonly<Unit>;
  targetId: string;
  amount: number;
};

export type DamageResult = {
  kind: DamageEffect["kind"];
  source: Readonly<Unit>;
  targetId: string;
  attempted: number;
  actual: number;
  absorbed: number;
  knockout: boolean;
  targetBefore: Readonly<Unit>;
};

type DamageWave = {
  snapshot: Readonly<Battle>;
  damage: readonly DamageResult[];
  state: Battle;
};

function resolveDamageWave(snapshot: Battle, effects: readonly DamageEffect[]): DamageWave {
  const working = new Map(snapshot.units.map((unit) => [unit.id, unit]));
  const damage: DamageResult[] = [];

  for (const effect of effects) {
    if (!Number.isInteger(effect.amount) || effect.amount < 0) throw new Error("Invalid damage amount");
    const target = working.get(effect.targetId);
    if (!target || target.defence === 0) continue;
    const actual = Math.min(effect.amount, target.defence);
    const defence = target.defence - actual;
    working.set(target.id, { ...target, defence });
    damage.push({
      kind: effect.kind,
      source: { ...effect.source },
      targetId: target.id,
      attempted: effect.amount,
      actual,
      absorbed: 0,
      knockout: defence === 0,
      targetBefore: { ...target },
    });
  }

  const units = [...working.values()].filter((unit) => unit.defence > 0);
  const activation = units.some((unit) => unit.id === snapshot.activation?.unitId) ? snapshot.activation : null;
  return { snapshot, damage, state: { ...snapshot, units, activation } };
}

function finishCombat(battle: Battle): Battle {
  const cyan = battle.units.some((unit) => unit.player === "blue");
  const magenta = battle.units.some((unit) => unit.player === "red");
  if (cyan && magenta) return battle;
  const winner: MatchWinner = cyan ? "blue" : magenta ? "red" : "draw";
  return { ...battle, phase: "complete", winner, activation: null };
}

// Callers resolve targets against one snapshot before handing a wave to the executor.
export function resolveDamageTransaction(
  initial: Battle,
  initiatingEffects: readonly DamageEffect[],
  nextWave?: (resolved: DamageWave) => readonly DamageEffect[],
): { state: Battle; waves: DamageWave[] } {
  const waves: DamageWave[] = [];
  if (initial.phase !== "combat" || !initiatingEffects.length) return { state: initial, waves };

  let state = initial;
  let queued = initiatingEffects;
  while (queued.length) {
    const wave = resolveDamageWave(state, queued);
    waves.push(wave);
    state = wave.state;
    queued = nextWave?.(wave) ?? [];
  }
  return { state: finishCombat(state), waves };
}
