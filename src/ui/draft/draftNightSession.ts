import { acquireCards } from "../../engine/cardCollection";
import { awardUnopenedPacks, drawPack, openOwnedPack, unopenedQuantity, type PackId, type PackReceipt, type PackState } from "../../engine/cardPacks";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { beginSeriesDraft, createSeriesBattle, disbandSeries, prepareSeriesMatch, recordSeriesResult, selectSeriesCard, type DraftSeries } from "../../engine/draftSeries";
import { applyExhibitionOutcome, rewardForMatch } from "../../engine/exhibitionRewards";
import { establishProfessionalTeam, isRegistrationDraft, unownedProfessionalRosters, updateProfessionalRoster, type ProfessionalTeam, type RegistrationDraft, type TeamIdentity } from "../../engine/professionalTeam";
import { isCurrentFixture, isSeriesBattle, type SeriesFixture } from "../../engine/seriesBattle";
import { eliteOffer, type TeamDraftState } from "../../engine/teamDraft";
import type { Battle } from "../../engine/types";
import { emptySeriesSave, type DraftSeriesStorage, type SeriesSave, type Signing } from "./draftSeriesStorage";

export type DraftCardId = CoreCard["id"];

export function draftedRoster(draft: TeamDraftState) {
  return draft.picks.map((id, index) => ({ card: coreCardDefinition(id)!, position: index + 1 }));
}

type Notice = "unavailable" | "corrupt" | "incompatible" | "changed";
type Snapshot = SeriesSave & { notice?: Notice; arenaIssue?: true; rosterIssues?: readonly string[] };

function seriesId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join("");
}

export function createDraftNightSession(random: () => number, storage?: DraftSeriesStorage, now = Date.now, id = seriesId, packRandom = random) {
  let snapshot: Snapshot = emptySeriesSave;
  let saved: string | null = null;
  let unsaved = false;
  let pendingOpening: PackReceipt | undefined;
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
    if (loaded.raw !== saved) pendingOpening = undefined;
    saved = loaded.raw;
    unsaved = false;
    if (loaded.kind === "ready") publish({ ...loaded.save, arenaIssue: loaded.arenaIssue, rosterIssues: loaded.rosterIssues, notice: changed ? "changed" : undefined });
    else publish({ ...emptySeriesSave, notice: loaded.kind });
  }

  function save({ series, arena, resultId, teams, registration, collection, packs, rewards, signings, pendingReview, pendingCelebration }: SeriesSave, requireDurability = false) {
    const next = { series, arena, resultId, teams, registration, collection, packs, rewards, signings, pendingReview, pendingCelebration };
    const result = storage?.write(next, saved);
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
    const issues = unownedProfessionalRosters(next.teams, next.collection);
    publish({ ...next, rosterIssues: issues.length ? issues : undefined, notice: unsaved ? "unavailable" : undefined });
    return true;
  }

  function canWritePacks(shown: PackState) {
    return !!storage && shown === snapshot.packs && !snapshot.arenaIssue &&
      snapshot.notice !== "corrupt" && snapshot.notice !== "incompatible";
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
      const series = beginSeriesDraft(snapshot.series, id(), now(), random);
      if (series && !snapshot.teams.some((team) => team.foundingSeriesId === series.id))
        save({ ...emptySeriesSave, signings: snapshot.signings, teams: snapshot.teams, collection: snapshot.collection, packs: snapshot.packs, rewards: snapshot.rewards, series });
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
      if (snapshot.pendingReview || shown !== snapshot.series) return false;
      // Retire the completed campaign without undoing its earned collection award.
      if (shown.status === "qualified") {
        return save({ ...snapshot, series: null, arena: null, resultId: null, registration: null,
          pendingCelebration: undefined }, true);
      }
      const next = disbandSeries(shown, now());
      return !!next && save({ ...snapshot, series: next, arena: null, resultId: null }, !!snapshot.arena || !!snapshot.arenaIssue);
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
      const collection = next.status === "qualified" ? acquireCards(snapshot.collection, next.roster) : snapshot.collection;
      return save({ ...snapshot, series: next, arena: null, resultId: fixture.matchId, collection,
        pendingCelebration: next.status === "qualified" ? true : undefined }, true);
    },
    presentQualification(shown: DraftSeries) {
      return shown === snapshot.series && shown.status === "qualified" && !!snapshot.pendingCelebration &&
        save({ ...snapshot, pendingCelebration: undefined }, true);
    },
    acknowledgeResult(resultId: string) {
      return snapshot.resultId === resultId && save({ ...snapshot, resultId: null, pendingCelebration: undefined }, true);
    },
    saveRegistration(registration: RegistrationDraft) {
      return !!storage && isRegistrationDraft(registration, snapshot.series) && save({ ...snapshot, registration, pendingCelebration: undefined }, true);
    },
    registerTeam(seriesId: string, identity: TeamIdentity) {
      if (!storage || snapshot.series?.id !== seriesId) return;
      const team = establishProfessionalTeam(snapshot.series, identity, snapshot.teams, id(), now());
      if (!team) return;
      // A qualified Foundations draft is the durable entitlement until this write.
      const signings = snapshot.series.draft.rules === "foundations"
        ? Object.freeze([...snapshot.signings, Object.freeze({ teamId: team.id, offer: eliteOffer(random) })])
        : snapshot.signings;
      if (save({ ...emptySeriesSave, signings, teams: Object.freeze([...snapshot.teams, team]), collection: snapshot.collection, packs: snapshot.packs, rewards: snapshot.rewards }, true)) return team;
    },
    claimSigning(shown: Signing, choice: DraftCardId) {
      if (!storage || snapshot.arenaIssue || !snapshot.signings.includes(shown) || !shown.offer.includes(choice)) return false;
      const collection = acquireCards(snapshot.collection, [choice]);
      return save({ ...snapshot, collection, signings: snapshot.signings.filter(entry => entry !== shown) }, true);
    },
    durableExhibitionReward(matchId: string) {
      const current = storage?.read();
      if (current?.kind === "ready") return rewardForMatch(current.save.rewards, matchId);
    },
    recordExhibitionReward(matchId: string, outcome: Pick<Battle, "phase" | "winner">) {
      if (!storage) return false;
      // Use the latest Coach record and leave a damaged arena untouched.
      const current = storage.read();
      if (current.kind !== "ready" || current.arenaIssue) return false;
      if (current.raw !== saved) restore(true);
      if (current.raw !== saved || snapshot.arenaIssue) return false;
      const result = applyExhibitionOutcome(snapshot.rewards, snapshot.packs.unopened, matchId, outcome);
      if (!result) return false;
      if (result.rewards === snapshot.rewards) return true;
      return save({ ...snapshot, rewards: result.rewards, packs: { ...snapshot.packs, unopened: result.unopened } }, true);
    },
    updateTeamRoster(shown: ProfessionalTeam, roster: readonly string[]) {
      if (!storage || snapshot.arenaIssue || !snapshot.teams.includes(shown)) return false;
      const updated = updateProfessionalRoster(shown, roster, snapshot.collection);
      return !!updated && save({ ...snapshot, teams: Object.freeze(snapshot.teams.map((team) => team === shown ? updated : team)) }, true);
    },
    awardPacks(shown: PackState, packId: PackId, quantity = 1) {
      if (!canWritePacks(shown)) return false;
      const unopened = awardUnopenedPacks(shown.unopened, packId, quantity);
      return !!unopened && save({ ...snapshot, packs: { ...shown, unopened } }, true);
    },
    openPack(shown: PackState, packId: PackId, acknowledged: PackReceipt | null = null) {
      if (!canWritePacks(shown) || shown.receipt !== acknowledged || !unopenedQuantity(shown.unopened, packId)) return false;
      if (pendingOpening && pendingOpening.packId !== packId) return false;
      const draw = pendingOpening ?? drawPack(packId, packRandom);
      pendingOpening = draw;
      const packs = openOwnedPack(shown, draw, acknowledged)!;
      const collection = acquireCards(snapshot.collection, draw.cards);
      if (!save({ ...snapshot, packs, collection }, true)) return false;
      pendingOpening = undefined;
      return true;
    },
    acknowledgePack(shown: PackState) {
      return canWritePacks(shown) && !!shown.receipt && save({ ...snapshot, packs: { ...shown, receipt: null } }, true);
    },
    resetCorruptSave() {
      return snapshot.notice === "corrupt" && save(emptySeriesSave);
    },
  };
}

export type DraftNightSession = ReturnType<typeof createDraftNightSession>;
