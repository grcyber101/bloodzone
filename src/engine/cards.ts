import { assertValidBattle, inBounds } from "./battle";
import { eligibleFighters, hasShield, validAbilityDefinition } from "./abilities";
import { activeAbilities } from "./auras";
import { ACTIONS, cardAllowedInPhase, cardDefinition } from "./cardDefinitions";
import { coordinate, otherTeam, same, teamName } from "./config";
import { finishCombat, resolveEffects, type EffectRequest, type Trigger } from "./effects";
import { canPlaceTerrain, footprintTiles, solidTiles } from "./terrain";
import type { Battle, CardPlay, Player, Position, Resolution, ResolutionEvent, Unit } from "./types";

export function isHomeRow(height: number, team: Player, tile: Position): boolean {
  return tile.y === (team === "blue" ? height - 1 : 0);
}

function playableDefinition(battle: Battle, team: Player, cardId: string) {
  if (battle.phase === "complete" || battle.winner || battle.activation) return;
  const { hand, actions } = battle.resources[team];
  const instance = hand.find((card) => card.id === cardId);
  if (!instance) return;
  const card = cardDefinition(instance);
  if (card.effect.type === "deploy" && card.effect.abilities?.some((ability) => !validAbilityDefinition(ability))) return;
  if (card.cost <= actions && cardAllowedInPhase(card, battle.phase)) return card;
}

function legalTarget(battle: Battle, team: Player, target: Position, effect: ReturnType<typeof cardDefinition>["effect"]): boolean {
  if (!inBounds(battle, target)) return false;
  const occupant = battle.units.find((unit) => same(unit, target));
  if (effect.type === "boost") return occupant?.player === team;
  if (effect.type === "friendly-effect") return occupant?.player === team &&
    (effect.payload.type === "heal" ? occupant.defence < occupant.maxDefence : !hasShield(occupant));
  if (effect.type === "hostile-status") return !!occupant && occupant.player !== team;
  if (effect.type === "terrain") return canPlaceTerrain(battle, team,
    footprintTiles(effect.definition.footprint, target), effect.definition.effect.type === "solid", 3);
  if (effect.type === "barricade") return canPlaceTerrain(battle, team, [target], true, 2);
  return !occupant && !solidTiles(battle).some((tile) => same(tile, target)) && isHomeRow(battle.height, team, target);
}

type CardPlan = Resolution & {
  message: string;
  unit?: Unit;
  ready: boolean;
  rallyTargets: Unit[];
  deferred: Trigger[];
};

function applyCard(battle: Battle, team: Player, play: CardPlay): CardPlan | undefined {
  const card = playableDefinition(battle, team, play.cardId);
  if (!card || !legalTarget(battle, team, play.target, card.effect)) return;
  const target = { ...play.target };
  const resources = battle.resources[team];
  let state: Battle = {
    ...battle,
    resources: {
      ...battle.resources,
      [team]: { actions: resources.actions - card.cost, hand: resources.hand.filter((entry) => entry.id !== play.cardId) },
    },
  };
  let unit: Unit | undefined;
  let message: string;
  let targetedEffect: EffectRequest | undefined;
  const effect = card.effect;

  switch (effect.type) {
    case "deploy":
      unit = {
        id: play.cardId, player: team, kind: effect.kind, ...effect.attributes, ...target,
        maxDefence: effect.attributes.defence,
        ...(effect.abilities && { abilities: effect.abilities.map((definition) => ({ definition, origin: "innate" as const })) }),
        ...(effect.abilities?.some(({ kind }) => kind === "shield") && { statuses: [{ kind: "shield" }] }),
        readyRound: battle.phase === "combat" ? battle.turn + 1 : undefined,
      };
      state = { ...state, units: [...state.units, unit] };
      message = `Deploy ${card.name} at ${coordinate(target)}`;
      if (battle.phase === "combat") message += " · ready next turn";
      break;
    case "barricade":
      state = { ...state, obstacles: [...state.obstacles, target] };
      message = `Place Barricade at ${coordinate(target)}`;
      break;
    case "terrain":
      state = { ...state, terrain: [...state.terrain ?? [], {
        id: play.cardId, definitionId: effect.definition.id, anchor: target,
        tiles: footprintTiles(effect.definition.footprint, target),
      }] };
      message = `Place ${card.name} at ${coordinate(target)}`;
      break;
    case "hostile-status":
    case "friendly-effect": {
      const recipient = state.units.find((candidate) => same(candidate, target))!;
      targetedEffect = {
        kind: "effect", source: { ...target, id: play.cardId, player: team }, targetId: recipient.id,
        payload: effect.type === "friendly-effect" ? effect.payload : { type: "status", status: effect.status },
      };
      message = `${card.name} at ${coordinate(target)}`;
      break;
    }
    case "boost": {
      const friendly = state.units.find((candidate) => same(candidate, target))!;
      unit = { ...friendly, [effect.attribute]: friendly[effect.attribute] + effect.amount };
      if (effect.attribute === "defence") unit.maxDefence += effect.amount;
      state = { ...state, units: state.units.map((candidate) => candidate.id === friendly.id ? unit! : candidate) };
      const attribute = effect.attribute === "defence" ? "Defence" : "Attack";
      message = `${coordinate(target)} ${attribute} ${friendly[effect.attribute]} → ${unit[effect.attribute]}`;
      break;
    }
  }
  const cardEvent: ResolutionEvent = {
    kind: "card", message, state, actions: [{ unitId: unit?.id ?? play.cardId, from: target, to: target }],
  };
  const rallies: Trigger[] = unit && effect.type === "deploy" ? activeAbilities(state, unit).flatMap((ability): Trigger[] =>
    ability.kind === "rally" ? [{
      trigger: "rally", source: unit!, targeting: ability.targeting, effect: ability.effect, selectedId: play.rallyTargetId,
    }] : [],
  ) : [];
  const deferred = battle.phase === "setup" ? rallies.filter(({ targeting }) =>
    targeting.mode === "automatic" && "eligible" in targeting && targeting.eligible === "enemy",
  ) : [];
  const manual = rallies.filter(({ targeting }) => targeting.mode === "manual");
  if (manual.length > 1) return { state: battle, unit, message, ready: false, rallyTargets: [], deferred: [], events: [],
    error: "This card defines more than one manual Rally." };
  const rallyTargets = manual.flatMap(({ targeting, source }) =>
    targeting.mode === "manual" ? eligibleFighters(state.units, source, targeting) : [],
  );
  const ready = play.rallyTargetId ? rallyTargets.some(({ id }) => id === play.rallyTargetId) : !rallyTargets.length;
  if (!ready) return { state, unit, message, ready, rallyTargets, deferred, events: [] };

  const resolved = resolveEffects(state, targetedEffect ? [targetedEffect] : rallies.filter((rally) => !deferred.includes(rally)));
  return {
    state: resolved.error ? battle : resolved.state, message, unit, rallyTargets, deferred,
    ready: !resolved.error, error: resolved.error, events: resolved.error ? [] : [cardEvent, ...resolved.events],
  };
}

// Opening plans apply only to a temporary copy until both players lock them.
function applyOpeningPlan(battle: Battle, team: Player, rallies?: ResolutionEvent["actions"], rejectedTerrain?: string[]) {
  let projected = battle;
  const deferred: Trigger[] = [];
  for (const play of battle.setup[team].plays) {
    const result = applyCard(projected, team, play);
    if (!result?.ready) {
      const instance = rejectedTerrain && projected.resources[team].hand.find(({ id }) => id === play.cardId);
      const card = instance && cardDefinition(instance);
      if (rejectedTerrain && card && (card.effect.type === "terrain" || card.effect.type === "barricade")) {
        rejectedTerrain.push(`${teamName(team)}’s ${card.name} at ${coordinate(play.target)} returned to hand because the combined placement is illegal.`);
        continue;
      }
      throw new Error("Invalid stored opening play");
    }
    projected = result.state;
    deferred.push(...result.deferred);
    if (rallies) for (const event of result.events) {
      if (event.trigger === "rally") rallies.push(...event.actions);
    }
  }
  return { state: projected, deferred };
}

export function openingView(battle: Battle, team: Player): Battle {
  if (battle.phase !== "setup") return battle;
  const { state: projected } = applyOpeningPlan(battle, team);
  const opponent = otherTeam(team);
  return {
    ...projected,
    setup: { ...projected.setup, [opponent]: { ...projected.setup[opponent], plays: [] } },
  };
}

function canPlan(battle: Battle): boolean {
  return battle.phase !== "complete" && !battle.winner && !battle.activation &&
    (battle.phase !== "setup" || !battle.setup[battle.activeTeam].committed);
}

export function cardTargets(battle: Battle, cardId: string): Position[] {
  if (!canPlan(battle)) return [];
  const team = battle.activeTeam;
  const projected = openingView(battle, team);
  const card = playableDefinition(projected, team, cardId);
  if (!card) return [];
  const tiles: Position[] = [];
  for (let y = 0; y < projected.height; y++)
    for (let x = 0; x < projected.width; x++)
      if (legalTarget(projected, team, { x, y }, card.effect)) tiles.push({ x, y });
  return tiles;
}

export function planCard(battle: Battle, play: CardPlay) {
  if (!canPlan(battle)) return;
  return applyCard(openingView(battle, battle.activeTeam), battle.activeTeam, play);
}

export function previewCard(battle: Battle, play: CardPlay) {
  const plan = planCard(battle, play);
  return plan?.ready ? plan : undefined;
}

export function playCard(battle: Battle, play: CardPlay): Resolution {
  const preview = planCard(battle, play);
  if (!preview?.ready) return { state: battle, events: [], error: preview?.error };
  if (battle.phase === "setup") {
    const team = battle.activeTeam;
    const plan = battle.setup[team];
    return {
      state: {
        ...battle,
        setup: { ...battle.setup, [team]: {
          ...plan, plays: [...plan.plays, { ...play, target: { ...play.target } }],
        } },
      },
      events: [],
    };
  }

  assertValidBattle(preview.state);
  return { state: preview.state, events: preview.events };
}

export function undoSetup(battle: Battle): Battle {
  const team = battle.activeTeam;
  const plan = battle.setup[team];
  if (battle.phase !== "setup" || plan.committed || !plan.plays.length) return battle;
  return { ...battle, setup: { ...battle.setup, [team]: { ...plan, plays: plan.plays.slice(0, -1) } } };
}

export function canCommitSetup(battle: Battle): boolean {
  return battle.phase === "setup" && !battle.setup[battle.activeTeam].committed &&
    openingView(battle, battle.activeTeam).units.some((unit) => unit.player === battle.activeTeam);
}

export function startTurn(battle: Battle, team: Player, turn: number): Battle {
  const resources = battle.resources[team];
  let income: number = ACTIONS.income;
  if (turn === 1) {
    const order = team === battle.firstTeam ? "first" : "second";
    const normalIncome = order === "first" ? ACTIONS.income : ACTIONS.secondTeamFirstTurn;
    income = battle.openingActionBonus ? ACTIONS.income + battle.openingActionBonus[order] : normalIncome;
  }
  return {
    ...battle,
    activeTeam: team,
    turn,
    teamTurns: { ...battle.teamTurns, [team]: battle.teamTurns[team] + 1 },
    completed: [],
    activation: null,
    units: battle.units.map((unit) =>
      unit.player === team && unit.readyRound !== undefined && unit.readyRound <= turn
        ? { ...unit, readyRound: undefined }
        : unit,
    ),
    resources: { ...battle.resources, [team]: { ...resources, actions: Math.min(ACTIONS.cap, resources.actions + income) } },
  };
}

export function commitSetup(battle: Battle, chooseFirst: () => Player): Resolution {
  if (!canCommitSetup(battle)) return { state: battle, events: [] };
  const team = battle.activeTeam;
  const opponent = otherTeam(team);
  const state: Battle = {
    ...battle,
    setup: { ...battle.setup, [team]: { ...battle.setup[team], committed: true } },
    activeTeam: opponent,
  };
  if (!state.setup[opponent].committed) return { state, events: [] };

  const openingRallies: ResolutionEvent["actions"] = [];
  const rejectedTerrain: string[] = [];
  const cyan = applyOpeningPlan(state, "blue", openingRallies);
  // The merged arena is checked only after both private plans are locked.
  const magenta = applyOpeningPlan({ ...state, obstacles: cyan.state.obstacles, terrain: cyan.state.terrain },
    "red", openingRallies, rejectedTerrain);
  const deployed: Battle = {
    ...state,
    units: [...cyan.state.units, ...magenta.state.units],
    obstacles: magenta.state.obstacles,
    ...(magenta.state.terrain && { terrain: magenta.state.terrain }),
    resources: { blue: cyan.state.resources.blue, red: magenta.state.resources.red },
    setup: { blue: { plays: [], committed: true }, red: { plays: [], committed: true } },
  };
  const revealed = resolveEffects(deployed, [...cyan.deferred, ...magenta.deferred]);
  if (revealed.error) return { state: battle, events: [], error: revealed.error };
  const firstTeam = chooseFirst();
  const started = finishCombat(startTurn({ ...revealed.state, phase: "combat", firstTeam }, firstTeam, 1));
  assertValidBattle(started);
  const revealMessage = ["Both openings revealed.", ...rejectedTerrain].join(" ");
  const openingTerrainReturns = rejectedTerrain.length ? rejectedTerrain : undefined;
  return {
    state: started,
    events: revealed.events.length ? [
      { kind: "setup", message: revealMessage, actions: [], state: deployed, openingRallies, openingTerrainReturns },
      ...revealed.events,
    ] : [{ kind: "setup", message: `${revealMessage} ${teamName(firstTeam)} takes the first combat turn.`, actions: [], state: started, openingRallies, openingTerrainReturns }],
  };
}
