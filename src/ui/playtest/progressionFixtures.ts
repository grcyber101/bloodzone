import { acquireCards, emptyCollection } from "../../engine/cardCollection";
import { awardUnopenedPacks, drawPack, emptyPacks, openOwnedPack } from "../../engine/cardPacks";
import { beginSeriesDraft, DRAFT_SERIES_TARGET, prepareSeriesMatch, recordSeriesResult, selectSeriesCard } from "../../engine/draftSeries";
import { establishProfessionalTeam, type ProfessionalTeam, type TeamIdentity } from "../../engine/professionalTeam";
import { CORE_DECK_SIZE } from "../../engine/coreSet";
import { emptySeriesSave, type SeriesSave } from "../draft/draftSeriesStorage";

type Recipe = {
  label: string;
  picks?: number;
  wins?: number;
  losses?: number;
  teams?: number;
  registration?: boolean;
  unopenedPacks?: number;
  openedPack?: boolean;
  teamEditing?: boolean;
};

export const progressionFixtures = {
  fresh: { label: "Fresh Coach" },
  partial: { label: "Partial draft · 4 of 10 picks", picks: 4 },
  opening: { label: "Active series · 0 wins, 0 losses", picks: CORE_DECK_SIZE },
  lastChance: { label: "Active series · 0 wins, 2 losses", picks: CORE_DECK_SIZE, losses: 2 },
  midway: { label: "Active series · 5 wins, 1 loss", picks: CORE_DECK_SIZE, wins: 5, losses: 1 },
  matchPoint: { label: "Active series · 9 wins, 2 losses", picks: CORE_DECK_SIZE, wins: 9, losses: 2 },
  qualified: { label: "Qualified · awaiting registration", picks: CORE_DECK_SIZE, wins: DRAFT_SERIES_TARGET.victories, losses: 2 },
  registration: { label: "Qualified · registration in progress", picks: CORE_DECK_SIZE, wins: DRAFT_SERIES_TARGET.victories, registration: true },
  oneTeam: { label: "One professional team", teams: 1 },
  singlePack: { label: "One unopened Core Pack", unopenedPacks: 1 },
  severalPacks: { label: "Multiple unopened Core Packs", unopenedPacks: 3 },
  teamsAndPacks: { label: "Professional teams + unopened Core Packs", teams: 2, unopenedPacks: 2 },
  pendingPackReceipt: { label: "Unacknowledged Core Pack", unopenedPacks: 2, openedPack: true },
  teamEditing: { label: "Professional team editing", teams: 2, teamEditing: true },
  severalTeams: { label: "Multiple professional teams", teams: 2 },
  teamsAndSeries: { label: "Professional teams + active series · 0 wins, 2 losses", picks: CORE_DECK_SIZE, losses: 2, teams: 2 },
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

function fixtureSeries(id: string, seed: number, picks: number, wins = 0, losses = 0) {
  const offers = fixtureRandom(seed);
  const profile = fixtureRandom(seed + 1);
  const selections = fixtureRandom(seed + 2);
  let series = beginSeriesDraft(null, id, epoch, offers)!;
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
    const founding = fixtureSeries(`playtest-founding-${index + 1}`, 420 + index, CORE_DECK_SIZE, DRAFT_SERIES_TARGET.victories, index);
    teams.push(establishProfessionalTeam(founding, identities[index], teams, `playtest-team-${index + 1}`, founding.updatedAt + 1)!);
  }
  const series = recipe.picks ? fixtureSeries(`playtest-${id}`, 1987, recipe.picks, recipe.wins, recipe.losses) : null;
  const earned = teams.flatMap(({ foundingRoster }) => foundingRoster);
  if (recipe.teamEditing) earned.push("core-001", "core-001", "core-002", "core-011", "core-011",
    "core-012", "core-016", "core-017", "core-028", "core-021", "core-023", "core-024");
  if (series?.status === "qualified") earned.push(...series.roster);
  const unopened = recipe.unopenedPacks ? awardUnopenedPacks(emptyPacks.unopened, "core-pack", recipe.unopenedPacks)! : emptyPacks.unopened;
  const inventory = { ...emptyPacks, unopened };
  const receipt = recipe.openedPack ? drawPack("core-pack", fixtureRandom(890)) : null;
  const packs = receipt ? openOwnedPack(inventory, receipt)! : inventory;
  if (receipt) earned.push(...receipt.cards);
  return {
    ...emptySeriesSave, series, teams, packs, collection: acquireCards(emptyCollection, earned),
    resultId: series?.status === "qualified" ? series.history.at(-1)!.id : null,
    registration: recipe.registration && series
      ? { seriesId: series.id, identity: { name: "Night", primary: "violet", secondary: "ivory", emblemId: "bolt" } } : null,
  };
}
