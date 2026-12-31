import { advanceContest, calendarDay, commitContest, sponsorship, type Stake } from "../../engine/competition";
import { newClub, professionalRoster, recruit, reserved, trade, vacant, type Club, type Opportunity, type SigningStage, type Trade } from "../../engine/teamProgress";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { beginSeriesDraft, createSeriesBattle, disbandSeries, prepareSeriesMatch, recordSeriesResult, selectSeriesCard, type DraftSeries } from "../../engine/draftSeries";
import { applyExhibitionOutcome, rewardForMatch } from "../../engine/exhibitionRewards";
import { establishProfessionalTeam, isRegistrationDraft, immutableProfessionalTeam, type ProfessionalTeam, type RegistrationDraft, type TeamIdentity } from "../../engine/professionalTeam";
import { isCurrentFixture, isSeriesBattle, type SeriesFixture } from "../../engine/seriesBattle";
import { type TeamDraftState } from "../../engine/teamDraft";
import type { Battle } from "../../engine/types";
import { emptySeriesSave, type DraftSeriesStorage, type SeriesSave } from "./draftSeriesStorage";

export type DraftCardId = CoreCard["id"];

export function draftedRoster(draft: TeamDraftState) {
  return draft.picks.map((id, index) => ({ card: coreCardDefinition(id)!, position: index + 1 }));
}

type Notice = "unavailable" | "corrupt" | "incompatible" | "changed";
type Snapshot = SeriesSave & { notice?: Notice; arenaIssue?: true };

function seriesId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join("");
}

export function createDraftNightSession(random: () => number, storage?: DraftSeriesStorage, now = Date.now, id = seriesId, packRandom = random) {
  let snapshot: Snapshot = emptySeriesSave;
  let saved: string | null = null;
  let unsaved = false;
  const pending = new Map<string, Opportunity>();
  const listeners = new Set<() => void>();

  function publish(next: Snapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  function restore(changed = false) {
    const loaded = storage?.read();
    if (!loaded) return;
    if (loaded.kind === "unavailable") {
      if (snapshot.notice !== "corrupt" && snapshot.notice !== "incompatible")
        publish({ ...snapshot, notice: "unavailable" });
      return;
    }
    if (loaded.raw !== saved) pending.clear();
    saved = loaded.raw;
    unsaved = false;
    if (loaded.kind === "ready") publish({ ...loaded.save, arenaIssue: loaded.arenaIssue, notice: changed ? "changed" : undefined });
    else publish({ ...emptySeriesSave, notice: loaded.kind });
  }

  function save(value: Snapshot, requireDurability = false) {
    const { notice: _notice, arenaIssue: _issue, ...next } = value;
    const result = storage?.write(next, saved);
    if (result?.kind === "invalid") return false;
    if (result?.kind === "conflict") {
      restore(true);
      return false;
    }
    if (requireDurability && result?.kind === "unavailable") {
      publish({ ...snapshot, notice: "unavailable" });
      return false;
    }
    if (result?.kind === "saved") saved = result.raw;
    unsaved = result?.kind === "unavailable";
    publish({ ...next, notice: unsaved ? "unavailable" : undefined });
    return true;
  }

  function betweenMatches(teamId: string) {
    const current = storage?.match();
    return snapshot.competition?.teamId !== teamId && !!current && !current.notice && current.match?.teamId !== teamId && !snapshot.arenaIssue;
  }

  function updateClub(club: Club, teams = snapshot.teams) {
    const clubs = snapshot.clubs.map(item => item.teamId === club.teamId ? Object.freeze(club) : item);
    return save({ ...snapshot, clubs, teams }, true);
  }

  function receipt(state: SeriesSave, matchId: string) {
    return rewardForMatch(state.rewards, matchId) ??
      state.clubs.flatMap(c => c.rewards.processed).find(r => r.matchId === matchId);
  }

  function offers(owner: string, roster: readonly DraftCardId[], source: Opportunity["source"]) {
    const cached = pending.get(owner);
    if (cached?.source === source) return cached;
    const offer = recruit(owner, roster, source, packRandom);
    if (offer) pending.set(owner, offer);
    return offer;
  }

  restore();

  return {
    getSnapshot: () => snapshot,
    getDraft: () => snapshot.series?.status === "disbanded" ? null : snapshot.series?.draft ?? null,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    open() {
      if (unsaved) save(snapshot);
      else restore();
    },
    start() {
      if (snapshot.notice === "corrupt" || snapshot.notice === "incompatible" ||
          (snapshot.series && snapshot.series.status !== "disbanded")) return;
      const campaignSlot = vacant(snapshot.clubs);
      if (!campaignSlot) return;
      const series = beginSeriesDraft(snapshot.series, id(), now(), random);
      if (series && !snapshot.teams.some((team) => team.foundingSeriesId === series.id || team.id === series.id))
        save({ ...snapshot, series, campaignSlot, arena: null, resultId: null, pendingElimination: undefined });
    },
    pick(shown: TeamDraftState, cardId: DraftCardId) {
      const { series } = snapshot;
      if (!series || series.draft !== shown) return;
      const next = selectSeriesCard(series, cardId, now(), random);
      if (next && save({ ...snapshot, series: next, pendingReview: next.status === "active" ? true : undefined }))
        return next.draft;
    },
    enterRoad(shown: DraftSeries) {
      if (!snapshot.pendingReview || snapshot.series !== shown) return false;
      return save({ ...snapshot, pendingReview: undefined }, true);
    },
    disband(shown: DraftSeries) {
      if (shown !== snapshot.series) return false;
      if (shown.status === "qualified" || shown.status === "drafting") {
        return save({ ...snapshot, series: null, arena: null, resultId: null, registration: null,
          campaignSlot: undefined, signing: undefined, registrationStep: undefined, pendingCelebration: undefined }, true);
      }
      const next = disbandSeries(shown, now());
      return !!next && save({ ...snapshot, series: next, arena: null, resultId: null, campaignSlot: undefined, pendingReview: undefined }, true);
    },
    openMatch(random: Parameters<typeof prepareSeriesMatch>[3]) {
      const { series, arena, arenaIssue, resultId } = snapshot;
      if (snapshot.pendingReview || series?.status !== "active" || arenaIssue || resultId) return;
      if (arena && series.currentMatch) return { arena, profile: series.currentMatch.opponent.profile, resumed: true };
      const prepared = series.currentMatch ? series : prepareSeriesMatch(series, id(), now(), random);
      if (prepared?.status !== "active" || !prepared.currentMatch) return;
      const { id: matchId, opponent } = prepared.currentMatch;
      const fresh = createSeriesBattle(prepared, matchId)!;
      const checkpoint = { seriesId: prepared.id, matchId, battle: fresh };
      if (save({ ...snapshot, series: prepared, arena: checkpoint }, true))
        return { arena: checkpoint, profile: opponent.profile, resumed: !!series.currentMatch };
    },
    commitBattle(fixture: SeriesFixture, previous: Battle, battle: Battle) {
      const { series, arena } = snapshot;
      if (!series || !arena || arena.battle !== previous || !isCurrentFixture(series, fixture) ||
          !isSeriesBattle(series, fixture, battle, previous)) return false;
      if (battle.phase !== "complete") return save({
        ...snapshot, series: { ...series, updatedAt: Math.max(now(), series.updatedAt) }, arena: { ...fixture, battle },
      }, true);
      const next = recordSeriesResult(series, fixture.matchId, battle, now());
      if (!next) return false;
      const signing = next.status !== "qualified" ? undefined : next.draft.rules !== "foundations" ? "legacy" :
        offers(next.id, next.roster, "elite");
      const committed = save({ ...snapshot, series: next, arena: null, resultId: fixture.matchId, signing,
        registrationStep: typeof signing === "object" ? "broadcast" : undefined,
        campaignSlot: reserved(next) ? snapshot.campaignSlot : undefined,
        pendingElimination: next.status === "disbanded" ? true : undefined,
        pendingCelebration: next.status === "qualified" ? true : undefined }, true);
      if (committed) pending.delete(next.id);
      return committed;
    },
    presentQualification(shown: DraftSeries) {
      return shown === snapshot.series && shown.status === "qualified" && !!snapshot.pendingCelebration &&
        save({ ...snapshot, pendingCelebration: undefined }, true);
    },
    presentElimination(shown: DraftSeries) {
      return shown === snapshot.series && shown.status === "disbanded" && shown.reason === "defeats" &&
        !!snapshot.resultId && !!snapshot.pendingElimination && save({ ...snapshot, pendingElimination: undefined }, true);
    },
    acknowledgeResult(resultId: string) {
      if (snapshot.series?.status === "disbanded")
        return snapshot.resultId === resultId && save({ ...snapshot, series: null, resultId: null, pendingElimination: undefined }, true);
      return snapshot.resultId === resultId && save({ ...snapshot, resultId: null, pendingCelebration: undefined }, true);
    },
    beginSigning(shown: DraftSeries) {
      if (!storage || shown !== snapshot.series || shown.status !== "qualified" || snapshot.resultId) return false;
      if (snapshot.signing !== "pending") return !!snapshot.signing;
      const signing = offers(shown.id, shown.roster, "elite");
      if (!signing || !save({ ...snapshot, signing, registrationStep: "broadcast" }, true)) return false;
      pending.delete(shown.id);
      return true;
    },
    advanceRegistration(shown: SigningStage, step: "broadcast" | "review") {
      return !!storage && snapshot.registrationStep === step && snapshot.signing === shown &&
        !snapshot.resultId && save({ ...snapshot, registrationStep: undefined }, true);
    },
    saveRegistration(registration: RegistrationDraft) {
      return !!storage && snapshot.notice !== "changed" && !!snapshot.series && !!professionalRoster(snapshot.series, snapshot.signing) &&
        isRegistrationDraft(registration, snapshot.series) && save({ ...snapshot, registration, pendingCelebration: undefined }, true);
    },
    registerTeam(seriesId: string, identity: TeamIdentity) {
      const { series, campaignSlot, teams, signing } = snapshot;
      if (!storage || snapshot.notice === "changed" || identity.emblemId !== "custom" || series?.id !== seriesId || !campaignSlot || teams.length >= 3) return;
      const roster = professionalRoster(series, signing);
      const founder = establishProfessionalTeam(series, identity, teams, seriesId, now());
      if (!founder || !roster) return;
      const team = immutableProfessionalTeam({ ...founder, roster });
      if (save({ ...snapshot, series: null, resultId: null, registration: null, pendingCelebration: undefined,
        campaignSlot: undefined, signing: undefined, registrationStep: undefined, teams: Object.freeze([...teams, team]),
        clubs: [...snapshot.clubs, Object.freeze({ ...sponsorship(newClub(team.id, campaignSlot), calendarDay(now())),
          record: Object.freeze({ defeats: 0, draws: 0, last: null, partial: false }) })] }, true)) return team;
    },
    sponsor() {
      if (!storage || snapshot.notice || snapshot.arenaIssue || unsaved || snapshot.clubs.length > 3) return false;
      const day = calendarDay(now());
      const clubs = snapshot.clubs.map(c => sponsorship(c, day, snapshot.competition));
      return clubs.every((c, i) => c === snapshot.clubs[i]) || save({ ...snapshot, clubs }, true);
    },
    startContest(teamId: string, stake: Stake, replay?: string, roll = random()) {
      const prior = snapshot.competition;
      if (!storage || unsaved || snapshot.notice || snapshot.arenaIssue ||
          (prior ? prior.id !== replay || prior.teamId !== teamId || prior.settlement !== "settled" : !!replay)) return;
      const old = storage.match();
      if (old.notice || old.match) return;
      const team = snapshot.teams.find(t => t.id === teamId);
      const owner = snapshot.clubs.find(c => c.teamId === teamId);
      const matchId = id();
      if (!team || !owner || matchId === prior?.id || receipt(snapshot, matchId) ||
          snapshot.clubs.some(c => c.record?.last === matchId)) return;
      const entry = commitContest(team, owner, matchId, stake, roll, random);
      if (entry && save({ ...snapshot, competition: entry.match,
        clubs: snapshot.clubs.map(c => c === owner ? entry.club : c) }, true)) return entry.match;
    },
    checkpointContest(matchId: string, previous: Battle, next: Battle | "abandon") {
      const current = snapshot.competition;
      if (!current || current.id !== matchId || current.battle !== previous || snapshot.arenaIssue || unsaved) return false;
      const owner = snapshot.clubs.find(c => c.teamId === current.teamId);
      const change = owner && advanceContest(current, owner, next);
      return !!change && save({ ...snapshot, competition: change.match,
        clubs: snapshot.clubs.map(c => c === owner ? change.club : c) }, true);
    },
    dismissContest(matchId: string) {
      const current = snapshot.competition;
      return !!current && current.id === matchId && current.settlement === "settled" && !snapshot.arenaIssue &&
        save({ ...snapshot, competition: undefined }, true);
    },
    durableExhibitionReward(matchId: string) {
      const current = storage?.read();
      if (current?.kind === "ready") return receipt(current.save, matchId);
    },
    missingRewardOwner(teamId: string, matchId: string, verify = false) {
      // A missing or stale snapshot is never evidence that a team has gone.
      if (!storage || unsaved || snapshot.notice || snapshot.arenaIssue || snapshot.competition ||
          snapshot.teams.some(t => t.id === teamId) || receipt(snapshot, matchId)) return false;
      if (!verify) return true;
      const current = storage.read();
      return current.kind === "ready" && current.raw === saved;
    },
    recordNonVictory(matchId: string) {
      // The one live match must still own this result. Retry before replacing it.
      const checkpoint = storage?.match();
      const match = checkpoint?.match;
      if (!match || match.id !== matchId || match.battle.phase !== "complete" ||
          (match.battle.winner !== "red" && match.battle.winner !== "draw")) return false;
      const current = storage?.read();
      if (current?.kind !== "ready" || current.arenaIssue) return false;
      if (current.raw !== saved) restore(true);
      if (saved !== current.raw) return false;
      const club = snapshot.clubs.find(c => c.teamId === match.teamId);
      if (!club || club.record?.last === matchId) return true;
      const prior = club.record ?? { defeats: 0, draws: 0, partial: true };
      const key = match.battle.winner === "red" ? "defeats" : "draws";
      return updateClub({ ...club, record: Object.freeze({ ...prior, [key]: prior[key] + 1, last: matchId }) });
    },
    recordExhibitionReward(matchId: string, outcome: Pick<Battle, "phase" | "winner">) {
      const current = storage?.read();
      const checkpoint = storage?.match();
      const match = checkpoint?.match;
      if (current?.kind !== "ready" || current.arenaIssue || !checkpoint?.rewardEligible || match?.id !== matchId ||
          outcome.phase !== "complete" || outcome.winner !== "blue") return false;
      if (current.raw !== saved) restore(true);
      if (current.raw !== saved || snapshot.arenaIssue) return false;
      const club = snapshot.clubs.find(c => c.teamId === match.teamId);
      if (!club) return false;
      if (receipt(snapshot, matchId)) return true;
      const result = applyExhibitionOutcome(club.rewards, club.unopened, matchId, match.battle, checkpoint.historical === true);
      return !!result && updateClub({ ...club, rewards: result.rewards, unopened: result.unopened });
    },
    openPack(shown: Club) {
      if (!snapshot.clubs.includes(shown) || shown.offer || !betweenMatches(shown.teamId)) return false;
      const count = shown.unopened["core-pack"];
      const team = snapshot.teams.find(t => t.id === shown.teamId);
      if (!team || !count) return false;
      const offer = offers(team.id, team.roster, "core-pack");
      if (!offer) return false;
      const unopened = { ...shown.unopened };
      if (count === 1) delete unopened["core-pack"];
      else unopened["core-pack"] = count - 1;
      if (!updateClub({ ...shown, offer, unopened: Object.freeze(unopened) })) return false;
      pending.delete(team.id);
      return true;
    },
    confirmTrade(owner: string, shown: Opportunity, choice: Trade) {
      const { series, teams, clubs } = snapshot;
      if (!storage || snapshot.arenaIssue || !shown || shown.owner !== owner) return false;
      if (shown.source === "elite") {
        if (series?.status !== "qualified" || series.id !== owner || snapshot.signing !== shown || snapshot.registrationStep || snapshot.resultId ||
            !trade(owner, series.roster, shown, choice)) return false;
        return save({ ...snapshot, registrationStep: "review", signing: Object.freeze({ position: choice.position, incoming: choice.incoming }) }, true);
      }
      const team = teams.find(t => t.id === owner);
      const club = clubs.find(c => c.teamId === owner);
      if (!team || club?.offer !== shown || !betweenMatches(owner)) return false;
      const roster = trade(owner, team.roster, shown, choice);
      return !!roster && updateClub({ ...club, offer: null }, teams.map(t => t === team ? immutableProfessionalTeam({ ...team, roster }) : t));
    },
    rejectPack(owner: string, shown: Opportunity) {
      const club = snapshot.clubs.find(c => c.teamId === owner);
      return !!club && club.offer === shown && betweenMatches(owner) && updateClub({ ...club, offer: null });
    },
    disbandTeam(shown: ProfessionalTeam) {
      if (!snapshot.teams.includes(shown) || !betweenMatches(shown.id)) return false;
      return save({ ...snapshot, teams: snapshot.teams.filter(t => t !== shown),
        clubs: snapshot.clubs.filter(c => c.teamId !== shown.id) }, true);
    },
    resolveOverflow(keep: readonly string[]) {
      const { teams, series } = snapshot;
      const capacity = reserved(series) ? 2 : 3;
      const selected = teams.filter(t => keep.includes(t.id));
      const current = storage?.match();
      if (!saved || !current || current.notice || snapshot.arenaIssue || teams.length <= capacity ||
          selected.length !== capacity || current.match && !keep.includes(current.match.teamId)) return false;
      return save({ ...snapshot, archive: saved, teams: selected, clubs: selected.map((t, i) => newClub(t.id, i + 1)),
        campaignSlot: reserved(series) ? 3 : undefined }, true);
    },
    corruptSave() {
      return snapshot.notice === "corrupt" ? saved : null;
    },
    resetCorruptSave(expected: string) {
      if (snapshot.notice !== "corrupt" || saved !== expected || !storage?.replaceCorrupt(expected)) return false;
      restore();
      return true;
    },
  };
}

export type DraftNightSession = ReturnType<typeof createDraftNightSession>;
