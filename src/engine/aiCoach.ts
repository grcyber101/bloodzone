import { CORE_DECK_SIZE, coreCardDefinition, type CoreCard, type CorePlayerCard } from "./coreSet";
import { createTeamDraft, selectDraftCard, type DraftRules, type TeamDraftState } from "./teamDraft";

const playingStyles = ["Aggressive", "Defensive", "Tactical", "Balanced"] as const;
export type AIPlayingStyle = typeof playingStyles[number];

export type AICoachProfile = Readonly<{
  draftingIntelligence: number;
  tacticalIntelligence: number;
  playingStyle: AIPlayingStyle;
}>;

type Random = () => number;
type AICoachRandomness = { profile: Random; offers: Random; selections: Random };
type DraftCardId = CoreCard["id"];

export const aiIntelligenceBands = [
  { through: 3, min: 10, max: 40 },
  { through: 6, min: 30, max: 70 },
  { through: 9, min: 60, max: 100 },
] as const;

// The qualifying ladder is independent of professional matchmaking.
export const qualifyingBands = [
  { through: 3, min: 10, max: 24 },
  { through: 6, min: 20, max: 40 },
  { through: 9, min: 35, max: 62 },
] as const;

export function qualifyingProfile(victories: number, random: Random) {
  return createAICoachProfile(victories, random, qualifyingBands);
}

// Provisional drafting weights. These do not affect card rules or offer generation.
const valuation = {
  attributes: { attack: 0.75, movement: 0.45, range: 0.49, defence: 0.14 },
  playerCost: 1.35, supportCost: 0.65,
  ability: { shield: 2, cover: 0.9, enrage: 0.35, inspire: 0.7, rally: 0.65,
    ensnare: 0.4, counterPerDamage: 0.2, retreatPerTile: 0.2 },
  support: { arena: 4, heal: 0.65, shield: 4.1, freeze: 4.8, attackBoost: 3.8, defenceBoost: 1.25 },
  synergy: { ranged: 0.4, frontline: 0.3, pressure: 0.25, cap: 2, area: 0.15 },
  roster: { players: 5, cheapPlayers: 2, cheapCost: 2, playerBonus: 1.1, cheapBonus: 0.7, duplicatePenalty: 0.5 },
  roles: { pressureAttack: 4, anchorDefence: 12, fireSupportRange: 4, mobileMovement: 4, missingRoleBonus: 0.85 },
  style: {
    maxBonus: 0.8,
    scale: { attack: 8, defence: 24, movement: 5, range: 6 },
    rangeShare: 2 / 3,
    weights: {
      Aggressive: { pressure: 0.85, protection: 0, positioning: 0.15, coverage: 0 },
      Defensive: { pressure: 0, protection: 0.9, positioning: 0, coverage: 0.1 },
      Tactical: { pressure: 0, protection: 0, positioning: 0.9, coverage: 0.1 },
      Balanced: { pressure: 0.15, protection: 0.15, positioning: 0.15, coverage: 0.55 },
    },
  },
} as const;

function randomUnit(random: Random): number {
  const roll = random();
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) {
    throw new RangeError("AI Coach randomness must return a number in [0, 1).");
  }
  return roll;
}

export function createAICoachProfile(victories: number, random: Random, bands: typeof qualifyingBands | typeof aiIntelligenceBands = aiIntelligenceBands): AICoachProfile {
  const band = bands.find(({ through }) => victories <= through);
  if (!Number.isInteger(victories) || victories < 0 || !band) {
    throw new RangeError("Qualification victories must be an integer from 0 through 9.");
  }
  const intelligence = () => band.min + Math.floor(randomUnit(random) * (band.max - band.min + 1));
  return Object.freeze({
    draftingIntelligence: intelligence(),
    tacticalIntelligence: intelligence(),
    playingStyle: playingStyles[Math.floor(randomUnit(random) * playingStyles.length)],
  });
}

function rolesFor({ effect: { attributes, abilities } }: CorePlayerCard) {
  const { pressureAttack, anchorDefence, fireSupportRange, mobileMovement } = valuation.roles;
  return {
    pressure: attributes.attack >= pressureAttack,
    anchor: attributes.defence >= anchorDefence || abilities.some(({ kind }) => kind === "cover"),
    fireSupport: attributes.range >= fireSupportRange,
    mobile: attributes.movement >= mobileMovement,
  };
}

type Role = keyof ReturnType<typeof rolesFor>;
type Roster = ReturnType<typeof summarizeRoster>;
const isCheap = (card: CoreCard) => card.category === "Player" && card.cost <= valuation.roster.cheapCost;

function summarizeRoster(picks: TeamDraftState["picks"]) {
  const cards = picks.map((id) => coreCardDefinition(id)!);
  const players = cards.filter((card) => card.category === "Player");
  const roles: Record<Role, number> = { pressure: 0, anchor: 0, fireSupport: 0, mobile: 0 };
  for (const card of players) {
    const covered = rolesFor(card);
    for (const role of Object.keys(roles) as Role[]) roles[role] += Number(covered[role]);
  }
  return { cards, players: players.length, cheap: players.filter(isCheap).length, roles };
}

function abilityValue(card: CorePlayerCard, roster: Roster): number {
  const weights = valuation.ability;
  const { roles } = roster;
  const { cap, ranged, frontline, pressure } = valuation.synergy;
  return card.effect.abilities.reduce((score, ability) => {
    switch (ability.kind) {
      case "shield": return score + weights.shield;
      case "cover": return score + weights.cover + ranged * Math.min(roles.fireSupport, cap);
      case "counter": return score + ability.damage * weights.counterPerDamage;
      case "ensnare": return score + weights.ensnare;
      case "retreat": return score + ability.movement * weights.retreatPerTile;
      case "enrage": return score + (ability.modifier.type === "attribute" ? ability.modifier.amount * weights.enrage : 0);
      case "inspire": return score + weights.inspire + pressure * Math.min(roles.pressure, cap);
      case "rally": return score + weights.rally + (ability.effect.type === "heal"
        ? frontline * Math.min(roles.anchor, cap)
        : ranged * Math.min(roles.fireSupport, cap));
      default: return score;
    }
  }, 0);
}

function supportValue(card: Exclude<CoreCard, CorePlayerCard>, roster: Roster): number {
  const { support, synergy } = valuation;
  if (card.category === "Arena") {
    return support.arena + card.footprint.width * card.footprint.height * synergy.area +
      synergy.ranged * Math.min(roster.roles.fireSupport, synergy.cap);
  }
  const { effect } = card;
  if (effect.type === "status") return effect.status === "freeze" ? support.freeze : support.shield;
  if (effect.type === "heal") return effect.amount * support.heal + synergy.frontline * Math.min(roster.roles.anchor, synergy.cap);
  return effect.attribute === "attack"
    ? effect.amount * support.attackBoost + synergy.ranged * Math.min(roster.roles.fireSupport, synergy.cap)
    : effect.amount * support.defenceBoost;
}

function scoreCard(card: CoreCard, roster: Roster, style: AIPlayingStyle): number {
  const weights = valuation.style.weights[style];
  const copies = roster.cards.filter(({ id }) => id === card.id).length;
  if (card.category !== "Player") {
    return supportValue(card, roster) - card.cost * valuation.supportCost - copies * valuation.roster.duplicatePenalty;
  }

  const { attack, defence, movement, range } = card.effect.attributes;
  const stats = valuation.attributes;
  const { scale, rangeShare, maxBonus } = valuation.style;
  const roles = rolesFor(card);
  const missingRoles = (Object.keys(roles) as Role[]).filter((role) => roles[role] && roster.roles[role] === 0).length;
  const protection = Math.max(defence / scale.defence, Number(card.effect.abilities.some(({ kind }) => kind === "cover")));
  const styleBonus = maxBonus * (
    weights.pressure * Math.min(1, (attack / scale.attack * 3 + movement / scale.movement) / 4) +
    weights.protection * Math.min(1, protection) +
    weights.positioning * Math.min(1, movement / scale.movement * (1 - rangeShare) + range / scale.range * rangeShare) +
    weights.coverage * (missingRoles / Object.keys(roles).length)
  );
  // Value a firing pair over a hand full of slow anchors.
  const reach = range + movement >= 6 && range >= 5 ? .55 : 0;
  const endurance = defence >= 14 ? .4 : 0;
  const heavy = card.cost >= 4 && roster.cards.some(c => c.cost >= 4) ? 2 : 0;
  return reach + endurance - heavy + attack * stats.attack + defence * stats.defence + movement * stats.movement + range * stats.range +
    abilityValue(card, roster) - card.cost * valuation.playerCost +
    valuation.roles.missingRoleBonus * missingRoles + styleBonus +
    (roster.players < valuation.roster.players ? valuation.roster.playerBonus : 0) +
    (roster.cheap < valuation.roster.cheapPlayers && isCheap(card) ? valuation.roster.cheapBonus : 0) -
    copies * valuation.roster.duplicatePenalty;
}

/** Select from an active, engine-validated draft state using only the selection stream. */
export function chooseAIDraftCard(state: TeamDraftState, profile: AICoachProfile, random: Random): DraftCardId {
  const { offer, picks } = state;
  if (!offer?.length) throw new Error("AI drafting requires an active offer.");
  const considered = profile.draftingIntelligence / 100;
  const roll = randomUnit(random);
  if (roll >= considered) return offer[Math.floor((roll - considered) / (1 - considered) * offer.length)];

  const roster = summarizeRoster(picks);
  const remaining = CORE_DECK_SIZE - picks.length;
  const options = offer.map((id) => coreCardDefinition(id)!);
  const needsCheap = remaining <= valuation.roster.cheapPlayers - roster.cheap;
  const needsPlayer = remaining <= valuation.roster.players - roster.players;
  const priority = (card: CoreCard) => Number(needsPlayer && card.category === "Player") +
    Number(needsCheap && isCheap(card));
  let best = options[0];
  let bestPriority = priority(best);
  let bestScore = scoreCard(best, roster, profile.playingStyle);
  for (const card of options.slice(1)) {
    const cardPriority = priority(card);
    const score = scoreCard(card, roster, profile.playingStyle);
    if (cardPriority > bestPriority || (cardPriority === bestPriority && score > bestScore)) {
      best = card;
      bestPriority = cardPriority;
      bestScore = score;
    }
  }
  return best.id;
}

export function draftRoster(
  profile: AICoachProfile,
  random: Pick<AICoachRandomness, "offers" | "selections">,
  observePick?: (offer: readonly DraftCardId[], choice: DraftCardId) => void,
  rules: DraftRules = "foundations",
): readonly DraftCardId[] {
  let state = createTeamDraft(random.offers, rules);
  while (state.offer) {
    const choice = chooseAIDraftCard(state, profile, random.selections);
    const selection = selectDraftCard(state, choice, random.offers);
    if (!selection.accepted) throw new Error(`AI draft selection failed: ${selection.reason}`);
    observePick?.(state.offer, choice);
    state = selection.state;
  }
  return state.picks;
}

export function draftAICoach(victories: number, random: AICoachRandomness, rules: DraftRules = "foundations"): {
  profile: AICoachProfile;
  roster: readonly DraftCardId[];
} {
  const profile = (rules === "legacy" ? createAICoachProfile : qualifyingProfile)(victories, random.profile);
  return { profile, roster: draftRoster(profile, random, undefined, rules) };
}
