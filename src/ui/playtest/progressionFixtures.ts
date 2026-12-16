import { acquireCards, emptyCollection } from "../../engine/cardCollection";
import { awardUnopenedPacks, drawPack, emptyPacks, openOwnedPack } from "../../engine/cardPacks";
import { beginSeriesDraft, DRAFT_SERIES_TARGET, prepareSeriesMatch, recordSeriesResult, selectSeriesCard } from "../../engine/draftSeries";
import { establishProfessionalTeam, type ProfessionalTeam, type TeamIdentity } from "../../engine/professionalTeam";
import { cardDefinition } from "../../engine/cardDefinitions";
import { commitSetup, playCard } from "../../engine/cards";
import { finishCombat } from "../../engine/effects";
import { createExhibitionMatch } from "../../engine/exhibition";
import { EXHIBITION_REWARD, applyExhibitionOutcome, emptyExhibitionRewards } from "../../engine/exhibitionRewards";
import { CORE_DECK_SIZE } from "../../engine/coreSet";
import { eliteOffer } from "../../engine/teamDraft";
import { emptySeriesSave, type SeriesSave } from "../draft/draftSeriesStorage";

type Recipe = {
  legacy?: boolean;
  signing?: boolean;
  label: string;
  picks?: number;
  wins?: number;
  losses?: number;
  teams?: number;
  registration?: boolean;
  unopenedPacks?: number;
  openedPack?: boolean;
  teamEditing?: boolean;
  exhibitionRewards?: "zero" | "near" | "pending" | "processed";
};

export const progressionFixtures = {
  fresh: { label: "Fresh Coach" },
  legacyDraft: { label: "Legacy draft · one pick", picks: 1, legacy: true },
  legacyQualified: { label: "Legacy qualification · original rewards", picks: 10, wins: 10, legacy: true },
  pendingSigning: { label: "Unclaimed Elite signing", teams: 1, signing: true },
  partial: { label: "Partial draft · 4 of 10 picks", picks: 4 },
  opening: { label: "Qualifying · 0 wins, 0 losses", picks: CORE_DECK_SIZE },
  lastChance: { label: "Qualifying · 0 wins, 2 losses", picks: CORE_DECK_SIZE, losses: 2 },
  midway: { label: "Qualifying · 5 wins, 1 loss", picks: CORE_DECK_SIZE, wins: 5, losses: 1 },
  matchPoint: { label: "Qualifying · 9 wins, 2 losses", picks: CORE_DECK_SIZE, wins: 9, losses: 2 },
  qualified: { label: "Qualified! · celebration preview", picks: CORE_DECK_SIZE, wins: DRAFT_SERIES_TARGET.victories, losses: 2 },
  registration: { label: "Qualified! · registration in progress", picks: CORE_DECK_SIZE, wins: DRAFT_SERIES_TARGET.victories, registration: true },
  oneTeam: { label: "One professional team", teams: 1 },
  singlePack: { label: "One unopened Core Pack", unopenedPacks: 1 },
  severalPacks: { label: "Multiple unopened Core Packs", unopenedPacks: 3 },
  teamsAndPacks: { label: "Professional teams + unopened Core Packs", teams: 2, unopenedPacks: 2 },
  pendingPackReceipt: { label: "Unacknowledged Core Pack", unopenedPacks: 2, openedPack: true },
  rewardZero: { label: "Match rewards · zero progress", teams: 1, exhibitionRewards: "zero" },
  rewardNear: { label: "Match rewards · one victory to go", teams: 1, exhibitionRewards: "near" },
  rewardPending: { label: "Match victory awaiting reward", teams: 1, exhibitionRewards: "pending" },
  rewardProcessed: { label: "Match victory with reward applied", teams: 1, exhibitionRewards: "processed" },
  teamEditing: { label: "Professional team editing", teams: 2, teamEditing: true },
  severalTeams: { label: "Multiple professional teams", teams: 2 },
  teamsAndSeries: { label: "My Teams + Qualifying · 0 wins, 2 losses", picks: CORE_DECK_SIZE, losses: 2, teams: 2 },
} satisfies Record<string, Recipe>;

export type ProgressionFixture = keyof typeof progressionFixtures;
const identities: readonly TeamIdentity[] = [
  { name: "Chrome Falcons", primary: "ice", secondary: "ivory", emblemId: "falcon" },
  { name: "Iron Saints", primary: "crimson", secondary: "brass", emblemId: "hammer" },
];
const epoch = Date.UTC(2026, 0, 1);

function fixtureRandom(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

function fixtureSeries(id: string, seed: number, picks: number, wins = 0, losses = 0, legacy = false) {
  const offers = fixtureRandom(seed);
  const profile = fixtureRandom(seed + 1);
  const selections = fixtureRandom(seed + 2);
  let series = beginSeriesDraft(null, id, epoch, offers, legacy ? "legacy" : "foundations")!;
  if (legacy) {
    const { picks, offer } = series.draft;
    series = { ...series, draft: { picks, offer } };
  }
  for (let pick = 0; pick < picks; pick++) {
    const offer = series.draft.offer!;
    series = selectSeriesCard(series, offer[Math.floor(selections() * offer.length)], epoch + pick + 1, offers)!;
  }
  for (let index = 0; index < losses + wins; index++) {
    const matchId = `${id}-match-${index + 1}`;
    const preparedAt = epoch + CORE_DECK_SIZE + 2 * index + 1;
    series = recordSeriesResult(prepareSeriesMatch(series, matchId, preparedAt, { profile, offers, selections })!,
      matchId, { phase: "complete", winner: index < losses ? "red" : "blue" }, preparedAt + 1)!;
  }
  return series;
}

export function buildProgressionFixture(id: ProgressionFixture): SeriesSave {
  const recipe: Recipe = progressionFixtures[id];
  const teams: ProfessionalTeam[] = [];
  for (let index = 0; index < (recipe.teams ?? 0); index++) {
    const founding = fixtureSeries(`playtest-founding-${index + 1}`, 420 + index, CORE_DECK_SIZE, DRAFT_SERIES_TARGET.victories, index, !recipe.signing);
    teams.push(establishProfessionalTeam(founding, identities[index], teams, `playtest-team-${index + 1}`, founding.updatedAt + 1)!);
  }
  const series = recipe.picks ? fixtureSeries(`playtest-${id}`, 1987, recipe.picks, recipe.wins, recipe.losses, recipe.legacy) : null;
  const earned = teams.flatMap(({ foundingRoster }) => foundingRoster);
  if (recipe.teamEditing) earned.push("core-001", "core-001", "core-002", "core-011", "core-011",
    "core-012", "core-016", "core-017", "core-028", "core-021", "core-023", "core-024");
  if (series?.status === "qualified") earned.push(...series.roster);
  const unopened = recipe.unopenedPacks ? awardUnopenedPacks(emptyPacks.unopened, "core-pack", recipe.unopenedPacks)! : emptyPacks.unopened;
  const inventory = { ...emptyPacks, unopened };
  const receipt = recipe.openedPack ? drawPack("core-pack", fixtureRandom(890)) : null;
  let packs = receipt ? openOwnedPack(inventory, receipt)! : inventory;
  if (receipt) earned.push(...receipt.cards);
  let rewards = emptyExhibitionRewards;
  if (recipe.exhibitionRewards && recipe.exhibitionRewards !== "zero") {
    for (let i = 1; i < EXHIBITION_REWARD.victoriesPerPack; i++) {
      const applied = applyExhibitionOutcome(rewards, packs.unopened, `playtest-earlier-victory-${i}`, { phase: "complete", winner: "blue" })!;
      rewards = applied.rewards;
      packs = { ...packs, unopened: applied.unopened };
    }
    if (recipe.exhibitionRewards === "processed") {
      const applied = applyExhibitionOutcome(rewards, packs.unopened, rewardFixtureMatchId, { phase: "complete", winner: "blue" })!;
      rewards = applied.rewards;
      packs = { ...packs, unopened: applied.unopened };
    }
  }
  return {
    ...emptySeriesSave, series, teams, packs, rewards,
    signings: recipe.signing ? [{ teamId: teams[0].id, offer: eliteOffer(fixtureRandom(777)) }] : [],
    collection: acquireCards(emptyCollection, earned),
    ...(id === "qualified" && { pendingCelebration: true }),
    resultId: series?.status === "qualified" ? series.history.at(-1)!.id : null,
    registration: recipe.registration && series
      ? { seriesId: series.id, identity: { name: "Night", primary: "violet", secondary: "ivory", emblemId: "bolt" } } : null,
  };
}

export const rewardFixtureMatchId = "playtest-exhibition-reward";

export function buildRewardExhibitionFixture(id: ProgressionFixture, save: SeriesSave) {
  const recipe: Recipe = progressionFixtures[id];
  if (!recipe.exhibitionRewards) return undefined;
  if (recipe.exhibitionRewards === "zero" || recipe.exhibitionRewards === "near") return null;
  const random = { profile: fixtureRandom(908), offers: fixtureRandom(909), selections: fixtureRandom(910) };
  const match = createExhibitionMatch(rewardFixtureMatchId, save.teams[0], "Normal", random);
  let battle = match.battle;
  for (const player of ["blue", "red"] as const) {
    const unit = battle.resources[player].hand.find((card) => cardDefinition(card).effect.type === "deploy")!;
    battle = playCard(battle, { cardId: unit.id, target: { x: 0, y: player === "blue" ? battle.height - 1 : 0 } }).state;
    battle = commitSetup(battle, () => "blue").state;
  }
  return { ...match, battle: finishCombat({ ...battle, units: battle.units.filter((unit) => unit.player === "blue") }) };
}
