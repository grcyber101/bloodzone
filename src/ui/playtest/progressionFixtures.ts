import { reference } from "../../engine/emblem";
import { newClub, recruit, trade, type Club, type SigningStage } from "../../engine/teamProgress";
import { beginSeriesDraft, DRAFT_SERIES_TARGET, prepareSeriesMatch, recordSeriesResult, selectSeriesCard } from "../../engine/draftSeries";
import { establishProfessionalTeam, type ProfessionalTeam, type TeamIdentity } from "../../engine/professionalTeam";
import { cardDefinition } from "../../engine/cardDefinitions";
import { commitSetup, playCard } from "../../engine/cards";
import { finishCombat } from "../../engine/effects";
import { createExhibitionMatch } from "../../engine/exhibition";
import { EXHIBITION_REWARD, applyExhibitionOutcome, emptyExhibitionRewards } from "../../engine/exhibitionRewards";
import { CORE_DECK_SIZE } from "../../engine/coreSet";
import { playAISetup } from "../../engine/ai";
import { resolveAction } from "../../engine/resolve";
import { createDraftNightSession } from "../draft/draftNightSession";
import { createDraftSeriesStorage, emptySeriesSave, type SeriesSave } from "../draft/draftSeriesStorage";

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
  showcaseLocker: { label: "Locker room · fresh team", teams: 1 },
  showcaseSuspended: { label: "Locker room · suspended match", teams: 1 },
  showcase: { label: "My Teams · three franchises and Trade Packs", teams: 3 },
  showcaseGap: { label: "My Teams · vacant centre slot", teams: 2 },
  showcaseDraft: { label: "My Teams · draft in progress", teams: 1, picks: 4 },
  showcaseQualifying: { label: "My Teams · Qualifying", teams: 1, picks: 10, wins: 4 },
  showcaseRegistration: { label: "My Teams · registration", teams: 1, picks: 10, wins: 10, registration: true, signing: true },
  showcaseEmpty: { label: "My Teams · vacant" },
  showcaseLegacy: { label: "My Teams · legacy and international names", teams: 3 },
  fresh: { label: "Fresh Coach" },
  legacyDraft: { label: "Legacy draft · one pick", picks: 1, legacy: true },
  legacyQualified: { label: "Legacy qualification · two original Elites", picks: 10, wins: 10, legacy: true },
  tradeFailure: { label: "Elite trade · first confirmation fails", picks: 10, wins: 10, signing: true },
  tradeTable: { label: "Trade Table · duplicate roster positions", picks: 10, wins: 10, signing: true },
  partialIdentity: { label: "Identity · partially created", picks: 10, wins: 10, registration: true },
  registrationReady: { label: "Registration · ready to confirm", picks: 10, wins: 10, registration: true },
  registrationFailure: { label: "Registration · first save fails", picks: 10, wins: 10, registration: true },
  registrationSuccess: { label: "Team Registered! · celebration", teams: 1 },
  registeredTeam: { label: "My Teams · new professional team", teams: 1 },
  signed: { label: "Identity · immediately after signing", picks: 10, wins: 10, signing: true },
  pendingSigning: { label: "Mandatory Elite trade", picks: 10, wins: 10, signing: true },
  partial: { label: "Partial draft · 4 of 10 picks", picks: 4 },
  opening: { label: "Qualifying · 0 wins, 0 losses", picks: CORE_DECK_SIZE },
  lastChance: { label: "Qualifying · 0 wins, 2 losses", picks: CORE_DECK_SIZE, losses: 2 },
  midway: { label: "Qualifying · 5 wins, 1 loss", picks: CORE_DECK_SIZE, wins: 5, losses: 1 },
  matchPoint: { label: "Qualifying · 9 wins, 2 losses", picks: CORE_DECK_SIZE, wins: 9, losses: 2 },
  thirdDefeat: { label: "Third defeat · commit final arena result" },
  eliminated: { label: "Eliminated! · stadium and farewell", picks: 10, wins: 6, losses: 3 },
  interruptedElimination: { label: "Eliminated! · after the sting", picks: 10, wins: 8, losses: 3 },
  eliminatedWithTeams: { label: "Eliminated! · two professional teams", picks: 10, wins: 4, losses: 3, teams: 2 },
  farewell: { label: "Studio · elimination farewell" },
  qualified: { label: "Qualified! · celebration preview", picks: CORE_DECK_SIZE, wins: DRAFT_SERIES_TARGET.victories, losses: 2 },
  registration: { label: "Qualified! · registration in progress", picks: CORE_DECK_SIZE, wins: DRAFT_SERIES_TARGET.victories, registration: true },
  oneTeam: { label: "One professional team", teams: 1 },
  full: { label: "All three professional slots", teams: 3 },
  packFailure: { label: "Trade Pack · first opening write fails", teams: 1, unopenedPacks: 2 },
  packInterrupted: { label: "Trade Pack · interrupted reveal" },
  packAccepted: { label: "Trade Pack · successful exchange" },
  packDeclined: { label: "Trade Pack · declined exchange" },
  singlePack: { label: "One unopened Core Trade Pack", teams: 1, unopenedPacks: 1 },
  compete0: { label: "Compete · 0 unopened", teams: 1, unopenedPacks: 0 },
  compete1: { label: "Compete · 1 unopened", teams: 1, unopenedPacks: 1 },
  compete2: { label: "Compete · 2 unopened", teams: 1, unopenedPacks: 2 },
  compete3: { label: "Compete · 3 unopened", teams: 1, unopenedPacks: 3 },
  proReview: { label: "Professional playtest · three stocked teams", teams: 3 },
  competition: { label: "Competition · three teams, sponsor and wagers", teams: 3, unopenedPacks: 3 },
  severalPacks: { label: "Multiple unopened Core Trade Packs", teams: 1, unopenedPacks: 3 },
  teamsAndPacks: { label: "Professional teams + unopened Core Trade Packs", teams: 2, unopenedPacks: 2 },
  pendingPackReceipt: { label: "Resume Core Trade Pack offers", teams: 1, unopenedPacks: 2, openedPack: true },
  rewardZero: { label: "Legacy · zero wins", teams: 1, exhibitionRewards: "zero" },
  rewardNear: { label: "Legacy · two recorded wins", teams: 1, exhibitionRewards: "near" },
  rewardPending: { label: "Match victory awaiting reward", teams: 1, exhibitionRewards: "pending" },
  rewardProcessed: { label: "Match victory with reward applied", teams: 1, exhibitionRewards: "processed" },
  teamEditing: { label: "Two independent open packs", teams: 2, teamEditing: true },
  severalTeams: { label: "Multiple professional teams", teams: 2 },
  teamsAndSeries: { label: "My Teams + Qualifying · 0 wins, 2 losses", picks: CORE_DECK_SIZE, losses: 2, teams: 2 },
} satisfies Record<string, Recipe>;

export type ProgressionFixture = keyof typeof progressionFixtures;
const identities: readonly TeamIdentity[] = [
  { name: "Chrome Falcons", primary: "ice", secondary: "ivory", emblemId: "falcon" },
  { name: "Iron Saints", primary: "crimson", secondary: "brass", emblemId: "hammer" },
  { name: "Red Suns", primary: "brass", secondary: "jade", emblemId: "bolt" },
];
const posterTeams: TeamIdentity[] = [
  { ...reference, emblemId: "custom", name: "Void Reapers", primary: "crimson", secondary: "gold" },
  { ...reference, emblemId: "custom", name: "Iron Vipers", foundation: "kite", background: "chevrons",
    decoration: "none", insignia: "serpent", primary: "turquoise", secondary: "violet" },
  { ...reference, emblemId: "custom", name: "星雲 Midnight Raiders", foundation: "diamond", background: "cosmos",
    decoration: "orbits", insignia: "squid", primary: "pink", secondary: "glacier" },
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
      matchId, { phase: "complete", winner: (losses === DRAFT_SERIES_TARGET.defeats ? index >= wins : index < losses) ? "red" : "blue" }, preparedAt + 1)!;
  }
  return series;
}

// Exercise the same terminal checkpoint as the arena, in memory before fixture replacement.
// Only the final removal of the Coach's Players is staged, as in the arena regression tests.
function fixtureStorage() {
  const data = new Map<string, string>();
  return createDraftSeriesStorage(() => ({
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
    removeItem: key => { data.delete(key); },
  }), true);
}

function thirdDefeat(): SeriesSave {
  const storage = fixtureStorage();
  storage.write(buildProgressionFixture("lastChance"), null);
  const session = createDraftNightSession(fixtureRandom(100), storage, () => epoch + 100, () => "third-defeat");
  const { arena, profile } = session.openMatch({ profile: fixtureRandom(101), offers: fixtureRandom(102), selections: fixtureRandom(103) })!;
  const initial = arena.battle;
  const placed = resolveAction(initial, { type: "play-card", cardId: initial.resources.blue.hand[0].id,
    target: { x: 3, y: initial.height - 1 } }).state;
  const locked = resolveAction(placed, { type: "commit-setup" }).state;
  const revealed = playAISetup(locked, () => "blue", profile).state;
  const result = finishCombat({ ...revealed, units: revealed.units.filter(unit => unit.player === "red") });
  let previous = initial;
  for (const next of [placed, locked, revealed, result]) {
    if (!session.commitBattle(arena, previous, next)) throw Error("Invalid third defeat checkpoint");
    previous = next;
  }
  const restored = storage.read();
  if (restored.kind !== "ready" || !restored.save.pendingElimination) throw Error("Missing elimination receipt");
  return restored.save;
}

export function buildProgressionFixture(id: ProgressionFixture): SeriesSave {
  if (id === "thirdDefeat") return thirdDefeat();
  if (id === "packInterrupted" || id === "packAccepted" || id === "packDeclined") {
    const storage = fixtureStorage();
    storage.write(buildProgressionFixture("severalPacks"), null);
    const session = createDraftNightSession(fixtureRandom(479), storage);
    if (!session.openPack(session.getSnapshot().clubs[0])) throw Error("Fixture pack failed");
    const { teamId, offer } = session.getSnapshot().clubs[0];
    if (!offer) throw Error("Missing pack offer");
    if (id === "packAccepted") {
      const roster = session.getSnapshot().teams[0].roster;
      const incoming = offer.cards.find(card => card !== roster[3])!;
      if (!session.confirmTrade(teamId, offer, { position: 3, incoming })) throw Error("Fixture trade failed");
    }
    if (id === "packDeclined" && !session.rejectPack(teamId, offer)) throw Error("Fixture decline failed");
    const result = storage.read();
    if (result.kind !== "ready") throw Error("Missing pack checkpoint");
    return result.save;
  }
  const recipe: Recipe = progressionFixtures[id];
  const custom = { ...reference, emblemId: "custom", name: "Void Leopards", insignia: "cat", foundation: "hex",
    primary: "gold", secondary: "violet" } as const;
  const teams: ProfessionalTeam[] = [];
  const clubs: Club[] = [];
  for (let index = 0; index < (recipe.teams ?? 0); index++) {
    const founding = fixtureSeries(`playtest-founding-${index + 1}`, 420 + index, CORE_DECK_SIZE, DRAFT_SERIES_TARGET.victories, index);
    const modern = id === "registrationSuccess" || id === "registeredTeam";
    const poster = id === "proReview" || (id.startsWith("showcase") && id !== "showcaseLegacy");
    const identity = poster ? posterTeams[index] : id === "showcaseLegacy" && index === 1 ?
      { ...identities[index], name: "Worldwide War Machines" } : modern ? custom : identities[index];
    const team = establishProfessionalTeam(founding, identity, teams,
      modern ? founding.id : `playtest-team-${index + 1}`, founding.updatedAt + 1)!;
    const offer = recruit(founding.id, team.roster, "elite", fixtureRandom(index))!;
    const roster = trade(founding.id, team.roster, offer, { position: 0, incoming: offer.cards[0] })!;
    teams.push({ ...team, roster });
    if (id === "showcaseLocker") {
      clubs.push({ ...newClub(team.id, 1), record: { defeats: 0, draws: 0, last: null, partial: false } });
      continue;
    }
    if (poster) {
      const slot = id === "showcaseGap" && index === 1 ? 3 : index + 1;
      let { rewards, unopened } = newClub(team.id, slot);
      for (let i = 0; i < [8, 6, 2][index]; i++) {
        ({ rewards, unopened } = applyExhibitionOutcome(rewards, unopened, team.id + "-win-" + i,
          { phase: "complete", winner: "blue" }, true)!);
      }
      if (id === "proReview") {
        clubs.push({ ...newClub(team.id, slot), rewards, unopened: { "core-pack": 16 - index * 2 },
          record: { defeats: 2 + index, draws: index, partial: false, last: team.id + "-loss" } });
        continue;
      }
      clubs.unshift({ teamId: team.id, slot, rewards, unopened: index === 1 ? { "core-pack": 1 } : unopened,
        record: { defeats: 2 + index, draws: index, partial: false, last: team.id + "-loss" },
        offer: index === 1 ? recruit(team.id, roster, "core-pack", fixtureRandom(890))! : null });
      continue;
    }
    const unopened = id === "competition" && index === 1 ? 0 : (recipe.unopenedPacks ?? 0) - Number(!!recipe.openedPack);
    clubs.push({ ...newClub(team.id, index + 1), unopened: unopened ? { "core-pack": unopened } : {},
      offer: recipe.openedPack || recipe.teamEditing ? recruit(team.id, roster, "core-pack", fixtureRandom(index + 890))! : null });
  }
  const series = recipe.picks ? fixtureSeries(`playtest-${id}`, 1987, recipe.picks, recipe.wins, recipe.losses, recipe.legacy) : null;
  let signing: SigningStage | undefined;
  if (series?.status === "qualified") {
    const offer = recruit(series.id, series.roster, "elite", fixtureRandom(777));
    signing = recipe.legacy ? "legacy" : (recipe.registration || id === "signed") ? { position: 0, incoming: offer!.cards[0] } : offer;
  }
  let rewards = emptyExhibitionRewards;
  if (recipe.exhibitionRewards && recipe.exhibitionRewards !== "zero") {
    for (let i = 1; i < EXHIBITION_REWARD.victoriesPerPack; i++) {
      const applied = applyExhibitionOutcome(rewards, clubs[0].unopened, `playtest-earlier-victory-${i}`, { phase: "complete", winner: "blue" }, true)!;
      rewards = applied.rewards;
      clubs[0] = { ...clubs[0], rewards, unopened: applied.unopened };
    }
    if (recipe.exhibitionRewards === "processed") {
      const applied = applyExhibitionOutcome(rewards, clubs[0].unopened, rewardFixtureMatchId, { phase: "complete", winner: "blue" }, true)!;
      rewards = applied.rewards;
      clubs[0] = { ...clubs[0], rewards, unopened: applied.unopened };
    }
  }
  return {
    ...emptySeriesSave, series, teams, clubs, ...(signing && { signing }), ...(series && series.status !== "disbanded" && { campaignSlot: teams.length + 1 }),
    ...(series?.status === "disbanded" && id !== "interruptedElimination" && { pendingElimination: true }),
    ...(id === "qualified" && { pendingCelebration: true, registrationStep: "broadcast" }),
    ...(id === "signed" && { registrationStep: "review" }),
    resultId: series?.status === "disbanded" || (series?.status === "qualified" && !recipe.signing && !recipe.registration) ? series.history.at(-1)!.id : null,
    registration: recipe.registration && series
      ? { seriesId: series.id, identity: id !== "registration" ? { ...custom, name: id === "partialIdentity" ? "Void" : custom.name } : { name: "Night", primary: "violet", secondary: "ivory", emblemId: "bolt" } } : null,
  };
}

export const rewardFixtureMatchId = "playtest-exhibition-reward";

export function buildRewardExhibitionFixture(id: ProgressionFixture, save: SeriesSave) {
  const recipe: Recipe = progressionFixtures[id];
  if (!recipe.exhibitionRewards && id !== "showcaseSuspended") return null;
  if (recipe.exhibitionRewards === "zero" || recipe.exhibitionRewards === "near") return null;
  const random = { profile: fixtureRandom(908), offers: fixtureRandom(909), selections: fixtureRandom(910) };
  const match = createExhibitionMatch(rewardFixtureMatchId, save.teams[0], "Normal", random);
  if (id === "showcaseSuspended") return match;
  let battle = match.battle;
  for (const player of ["blue", "red"] as const) {
    const unit = battle.resources[player].hand.find((card) => cardDefinition(card).effect.type === "deploy")!;
    battle = playCard(battle, { cardId: unit.id, target: { x: 0, y: player === "blue" ? battle.height - 1 : 0 } }).state;
    battle = commitSetup(battle, () => "blue").state;
  }
  return { ...match, battle: finishCombat({ ...battle, units: battle.units.filter((unit) => unit.player === "blue") }) };
}
