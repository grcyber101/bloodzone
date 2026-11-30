import { assertValidBattle, inBounds } from "./battle";
import {
  coordinate,
  movementDistance,
  key,
  RULES,
  same,
  teamName,
  UNIT_DEFINITIONS as D,
} from "./config";
import { findPath, legalOrder } from "./movement";
import type {
  Action,
  Battle,
  Order,
  Orders,
  Position,
  Resolution,
  ResolutionEvent,
  Unit,
} from "./types";

export function resolveTurn(
  initial: Battle,
  orders: Orders,
  options: { immediate?: boolean } = {},
): Resolution {
  assertValidBattle(initial);
  const b = structuredClone(initial);
  // Canonical spatial ordering makes array insertion order irrelevant, including snapshots.
  b.units.sort((a, c) => a.y - c.y || a.x - c.x);
  const events: ResolutionEvent[] = [];
  if (b.winner) return { state: b, events };
  const emit = (
    kind: ResolutionEvent["kind"],
    message: string,
    actions: Action[] = [],
  ) => {
    assertValidBattle(b);
    events.push({ kind, message, actions, state: structuredClone(b) });
  };
  const paths = new Map<string, Position[]>();
  const attacks = new Map<string, Position>();
  for (const u of b.units) {
    const o = orders[u.id];
    if (!o || !legalOrder(initial, u, o, options.immediate)) continue;
    if (o.type === "move")
      paths.set(u.id, findPath(initial, u, o.target, options.immediate)!);
    else attacks.set(u.id, { ...o.target });
  }
  const halted = new Set<string>();
  const exchanges = new Map<string, number>();
  const contacts: [string, string][] = [...b.contacts];
  const unit = (id: string) => b.units.find((u) => u.id === id);
  const pairKey = (a: Unit, c: Unit) => [a.id, c.id].sort().join("|");
  const spatial = (u: Unit) => u.y * b.width + u.x;
  // Select disjoint exchanges by the physical endpoints, never army or ID order.
  const combat = (pairs: [Unit, Unit][]) => {
    const unique = [
      ...new Map(
        pairs.map(([a, c]) => [pairKey(a, c), [a, c] as [Unit, Unit]]),
      ).values(),
    ];
    unique.sort(
      ([a, c], [d, e]) =>
        Math.min(spatial(a), spatial(c)) - Math.min(spatial(d), spatial(e)) ||
        Math.max(spatial(a), spatial(c)) - Math.max(spatial(d), spatial(e)),
    );
    const damage = new Map<string, number>();
    const actions: Action[] = [];
    for (const [a, c] of unique) {
      if (D[a.kind].category === "ranged" && D[c.kind].category === "ranged")
        continue;
      if (
        (exchanges.get(a.id) ?? 0) >= RULES.maxMeleeExchanges ||
        (exchanges.get(c.id) ?? 0) >= RULES.maxMeleeExchanges
      )
        continue;
      exchanges.set(a.id, (exchanges.get(a.id) ?? 0) + 1);
      exchanges.set(c.id, (exchanges.get(c.id) ?? 0) + 1);
      contacts.push([a.id, c.id]);
      for (const [attacker, defender] of [
        [a, c],
        [c, a],
      ]) {
        const amount =
          D[attacker.kind].category === "melee" || RULES.rangedRetaliation
            ? D[attacker.kind].attack
            : 0;
        if (amount) {
          damage.set(defender.id, (damage.get(defender.id) ?? 0) + amount);
          actions.push({
            unitId: attacker.id,
            from: { x: attacker.x, y: attacker.y },
            to: { x: defender.x, y: defender.y },
            targetId: defender.id,
            amount,
          });
        }
      }
    }
    if (!actions.length) return;
    emit("engage", "Melee clash. Melee damage is simultaneous.", actions);
    applyDamage(damage, actions);
  };
  const applyDamage = (damage: Map<string, number>, actions: Action[]) => {
    const casualties = b.units.filter(
      (u) => u.defence <= (damage.get(u.id) ?? 0),
    );
    for (const u of b.units) u.defence -= damage.get(u.id) ?? 0;
    b.units = b.units.filter((u) => u.defence > 0);
    emit("damage", "Combat reduces remaining Defence.", actions);
    if (casualties.length)
      emit(
        "knockout",
        `${casualties.length} character${casualties.length === 1 ? "" : "s"} knocked out.`,
        casualties.map((u) => ({
          unitId: u.id,
          from: { x: u.x, y: u.y },
          to: { x: u.x, y: u.y },
        })),
      );
  };
  const maxSteps = Math.max(0, ...[...paths.values()].map((p) => p.length));
  for (let step = 0; step < maxSteps; step++) {
    const proposals = new Map<string, Position>();
    for (const u of b.units) {
      const next = paths.get(u.id)?.[step];
      if (next && !halted.has(u.id)) proposals.set(u.id, next);
    }
    if (!proposals.size) break;
    const blocked: Action[] = [];
    const stop = (id: string) => {
      const u = unit(id),
        to = proposals.get(id);
      if (u && to) blocked.push({ unitId: id, from: { x: u.x, y: u.y }, to });
      halted.add(id);
      proposals.delete(id);
    };
    // All friendly contenders stop, including three-way mixed-army collisions.
    const groups = new Map<string, string[]>();
    for (const [id, p] of proposals) {
      const k = `${unit(id)!.player}:${key(p)}`;
      groups.set(k, [...(groups.get(k) ?? []), id]);
    }
    for (const ids of groups.values())
      if (ids.length > 1) for (const id of ids) stop(id);
    const encounters: [Unit, Unit][] = [];
    const engaged = new Set<string>();
    for (const [id, to] of proposals) {
      const a = unit(id)!;
      const occupant = b.units.find(
        (c) => c.player !== a.player && same(c, to),
      );
      if (occupant) {
        encounters.push([a, occupant]);
        engaged.add(id);
        engaged.add(occupant.id);
      }
      for (const [otherId, otherTo] of proposals) {
        const c = unit(otherId)!;
        // Opposing diagonal paths crossing the same square also collide.
        const crossing =
          a.x !== to.x &&
          a.y !== to.y &&
          c.x !== otherTo.x &&
          c.y !== otherTo.y &&
          a.x + to.x === c.x + otherTo.x &&
          a.y + to.y === c.y + otherTo.y;
        if (c.player !== a.player && (same(to, otherTo) || crossing)) {
          encounters.push([a, c]);
          engaged.add(id);
          engaged.add(otherId);
        }
      }
    }
    combat(encounters);
    // Contact ends movement for this turn, but a survivor can take its now-empty next tile.
    const candidates = new Map(proposals);
    for (const id of engaged) {
      halted.add(id);
      const target = proposals.get(id);
      if (!unit(id) || !target || b.units.some((u) => same(u, target)))
        candidates.delete(id);
      // Contested empty cell: a surviving opponent still prevents advance.
      if (
        encounters.some(
          ([a, c]) =>
            (a.id === id && unit(c.id)) || (c.id === id && unit(a.id)),
        )
      )
        candidates.delete(id);
    }
    for (const id of candidates.keys()) if (!unit(id)) candidates.delete(id);
    // Defensive guard: multiple survivors can never be admitted to the same cell.
    const destinations = new Map<string, string[]>();
    for (const [id, p] of candidates)
      destinations.set(key(p), [...(destinations.get(key(p)) ?? []), id]);
    for (const ids of destinations.values())
      if (ids.length > 1)
        for (const id of ids) {
          candidates.delete(id);
          stop(id);
        }
    // Greatest fixed point permits friendly vacating chains and cycles, blocks chains into holders.
    let changed = true;
    while (changed) {
      changed = false;
      for (const [id, to] of candidates) {
        const a = unit(id)!;
        const occupant = b.units.find((c) => same(c, to));
        if (
          occupant &&
          (occupant.player !== a.player || !candidates.has(occupant.id))
        ) {
          candidates.delete(id);
          stop(id);
          changed = true;
        }
      }
    }
    const moves: Action[] = [];
    for (const [id, to] of candidates) {
      const u = unit(id)!;
      moves.push({ unitId: id, from: { x: u.x, y: u.y }, to: { ...to } });
    }
    b.units = b.units.map((u) => {
      const action = moves.find((a) => a.unitId === u.id);
      return action ? { ...u, ...action.to } : u;
    });
    if (blocked.length)
      emit(
        "blocked",
        "Movement blocked by a character or a contested team destination.",
        blocked,
      );
    if (moves.length) emit("move", `Movement step ${step + 1}.`, moves);
  }
  // Established adjacent engagements continue if neither character has disengaged.
  if (!options.immediate)
    combat(
      contacts.flatMap(([a, c]) => {
        const u = unit(a),
          v = unit(c);
        return u && v && movementDistance(u, v) === 1
          ? [[u, v] as [Unit, Unit]]
          : [];
      }),
    );
  const shots: Action[] = [];
  const rangedDamage = new Map<string, number>();
  for (const [id, target] of attacks) {
    const u = unit(id);
    if (!u || !inBounds(b, target)) continue;
    const victim = b.units.find(
      (v) => same(v, target) && (RULES.friendlyFire || v.player !== u.player),
    );
    shots.push({
      unitId: id,
      from: { x: u.x, y: u.y },
      to: target,
      targetId: victim?.id,
      amount: victim ? D[u.kind].attack : 0,
    });
    if (victim)
      rangedDamage.set(
        victim.id,
        (rangedDamage.get(victim.id) ?? 0) + D[u.kind].attack,
      );
  }
  if (shots.length) {
    emit(
      "shot",
      options.immediate
        ? "Shot fired at the targeted tile."
        : "Gunners fire after movement.",
      shots,
    );
    if (rangedDamage.size) applyDamage(rangedDamage, shots);
  }
  b.contacts = options.immediate
    ? []
    : [
        ...new Map(
          contacts
            .filter(([a, c]) => {
              const u = unit(a),
                v = unit(c);
              return u && v && movementDistance(u, v) === 1;
            })
            .map((p) => [
              p.slice().sort().join("|"),
              p.slice().sort() as [string, string],
            ]),
        ).values(),
      ].sort((a, c) => a.join().localeCompare(c.join()));
  const blue = b.units.some((u) => u.player === "blue"),
    red = b.units.some((u) => u.player === "red");
  b.winner = !blue && !red ? "draw" : !blue ? "red" : !red ? "blue" : null;
  if (!options.immediate) b.turn++;
  b.units.sort((a, c) => a.y - c.y || a.x - c.x);
  if (!options.immediate || b.winner)
    emit(
      "turn-end",
      b.winner
        ? b.winner === "draw"
          ? "Double knockout. Match drawn."
          : `${teamName(b.winner)} wins the match.`
        : `Turn ${initial.turn} resolved. Plan your next orders.`,
    );
  return { state: b, events };
}

export function resolveAction(
  battle: Battle,
  unitId: string,
  order: Order,
): Resolution {
  return resolveTurn(battle, { [unitId]: order }, { immediate: true });
}

export function describeAction(event: ResolutionEvent, a: Action): string {
  const from = coordinate(a.from);
  const to = coordinate(a.to);
  if (event.kind === "move") return `${from} → ${to}`;
  if (event.kind === "damage")
    return `${coordinate(a.to)}: −${a.amount ?? 0} Defence`;
  if (event.kind === "shot")
    return `${from} fires at ${coordinate(a.to)}${a.targetId ? "" : " · no character hit"}`;
  if (event.kind === "knockout")
    return `${coordinate(a.to)}: character knocked out`;
  return `${from} / ${to}`;
}
