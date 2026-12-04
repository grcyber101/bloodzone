import { assertValidBattle, inBounds } from "./battle";
import { ACTIONS, CARDS } from "./cardDefinitions";
import { coordinate, otherTeam, same, teamName } from "./config";
import type { Battle, CardPlay, Player, Position, Resolution, Unit } from "./types";

export function isHomeRow(height: number, team: Player, tile: Position): boolean {
  return tile.y === (team === "blue" ? height - 1 : 0);
}

function playableDefinition(battle: Battle, team: Player, cardId: string) {
  if (battle.phase === "complete" || battle.winner || battle.activation) return;
  const { hand, actions } = battle.resources[team];
  const instance = hand.find((card) => card.id === cardId);
  if (!instance) return;
  const card = CARDS[instance.definitionId];
  if (card.cost <= actions) return card;
}

function legalTarget(battle: Battle, team: Player, target: Position, effect: (typeof CARDS)[keyof typeof CARDS]["effect"]): boolean {
  if (!inBounds(battle, target)) return false;
  const occupant = battle.units.find((unit) => same(unit, target));
  if (effect.type === "boost") return occupant?.player === team;
  if (occupant || battle.obstacles.some((tile) => same(tile, target))) return false;
  if (effect.type === "deploy") return isHomeRow(battle.height, team, target);
  return battle.phase === "combat" || (team === "blue" ? target.y >= battle.height - 2 : target.y < 2);
}

function applyCard(battle: Battle, team: Player, play: CardPlay): { state: Battle; message: string; unit?: Unit } | undefined {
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
  const effect = card.effect;

  switch (effect.type) {
    case "deploy":
      unit = {
        id: play.cardId, player: team, kind: effect.kind, ...effect.attributes, ...target,
        maxDefence: effect.attributes.defence,
        ...(effect.abilities && { abilities: effect.abilities.map((definition) => ({ definition, origin: "innate" as const })) }),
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
  return { state, message, unit };
}

// Opening plans apply only to a temporary copy until both players lock them.
function applyOpeningPlan(battle: Battle, team: Player): Battle {
  let projected = battle;
  for (const play of battle.setup[team].plays) {
    const result = applyCard(projected, team, play);
    if (!result) throw new Error("Invalid stored opening play");
    projected = result.state;
  }
  return projected;
}

export function openingView(battle: Battle, team: Player): Battle {
  if (battle.phase !== "setup") return battle;
  const projected = applyOpeningPlan(battle, team);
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

export function previewCard(battle: Battle, play: CardPlay) {
  if (!canPlan(battle)) return;
  return applyCard(openingView(battle, battle.activeTeam), battle.activeTeam, play);
}

export function playCard(battle: Battle, play: CardPlay): Resolution {
  const preview = previewCard(battle, play);
  if (!preview) return { state: battle, events: [] };
  if (battle.phase === "setup") {
    const team = battle.activeTeam;
    const plan = battle.setup[team];
    return {
      state: {
        ...battle,
        setup: { ...battle.setup, [team]: { ...plan, plays: [...plan.plays, { cardId: play.cardId, target: { ...play.target } }] } },
      },
      events: [],
    };
  }

  assertValidBattle(preview.state);
  const action = { unitId: preview.unit?.id ?? play.cardId, from: play.target, to: play.target };
  return { state: preview.state, events: [{ kind: "card", message: preview.message, actions: [action], state: preview.state }] };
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
  const income = turn === 1 && team !== battle.firstTeam ? ACTIONS.secondTeamFirstTurn : ACTIONS.income;
  return {
    ...battle,
    activeTeam: team,
    turn,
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

  const deployed = applyOpeningPlan(applyOpeningPlan(state, "blue"), "red");
  const firstTeam = chooseFirst();
  const started = startTurn({
    ...deployed, phase: "combat", firstTeam,
    setup: { blue: { plays: [], committed: true }, red: { plays: [], committed: true } },
  }, firstTeam, 1);
  assertValidBattle(started);
  return {
    state: started,
    events: [{ kind: "setup", message: `Both openings revealed. ${teamName(firstTeam)} takes the first combat turn.`, actions: [], state: started }],
  };
}
