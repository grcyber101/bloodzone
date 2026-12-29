import { fighterTraits } from "../../engine/auras";
import type { FighterStatus } from "../../engine/statuses";
import type { Battle, Unit } from "../../engine/types";

type Kind = FighterStatus["kind"];
const order = { shield: 0, freeze: 1, ensnared: 2 } satisfies Record<Kind, number>;

export function rail(before?: Unit, after = before) {
  const current = new Set(before?.statuses?.map(s => s.kind));
  const next = new Set(after?.statuses?.map(s => s.kind));
  return [...new Set([...current, ...next])].sort((a,b) => order[a]-order[b]).map(kind => ({
    kind, change: !current.has(kind) ? "add" : !next.has(kind) ? "remove" : "keep",
  } as const));
}

export type Projection = {
  attack: number;
  defence: number;
  attackChanged: boolean;
  defenceChanged: boolean;
  eliminated: boolean;
  conditions: ReturnType<typeof rail>;
};

// The engine already resolved the editable draft / card plan. Compare by identity,
// including survivors whose effective Attack changed when a different unit moved.
export function predictions(before: Battle, after?: Battle) {
  const result = new Map<string,Projection>();
  if (!after || before === after) return result;
  const next = new Map(after.units.map(u => [u.id,u]));
  for (const unit of before.units) {
    const future = next.get(unit.id);
    const attack = fighterTraits(before,unit).attributes.attack;
    const predicted = future ? fighterTraits(after,future).attributes.attack : attack;
    result.set(unit.id, {
      attack: predicted, defence: future?.defence ?? 0,
      attackChanged: attack !== predicted, defenceChanged: unit.defence !== future?.defence,
      eliminated: !future, conditions: rail(unit,future),
    });
    next.delete(unit.id);
  }
  for (const unit of next.values()) {
    result.set(unit.id, { attack:fighterTraits(after,unit).attributes.attack, defence:unit.defence,
      attackChanged:false, defenceChanged:false, eliminated:false, conditions:rail(undefined,unit) });
  }
  return result;
}

export function describeProjection(preview?: Projection) {
  if(!preview) return "";
  const changes=[
    preview.attackChanged && "Attack "+preview.attack,
    preview.eliminated ? "knockout" : preview.defenceChanged && "Defence "+preview.defence,
    ...preview.conditions.filter(c=>c.change!=="keep").map(c=>c.change+" "+c.kind),
  ].filter(Boolean);
  return changes.length ? ", proposed "+changes.join(", ") : "";
}
