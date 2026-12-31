import { contestLine } from "./pixi/contestLine";
import { matchEntry } from "./exhibition/matchEntry";
import { CollisionBoundary, LiveCollision, type Introduction } from "./broadcast/LiveCollision";
import { armCollision, type CollisionAudio } from "./broadcast/collision";
import { deadline } from "./assetPool";
import { FeedBoundary, SceneGate, Standby } from "./SceneReady";
import { prepareScene } from "./sceneAssets";
import { lazy, Suspense, useCallback, useRef, useEffect, useState, useSyncExternalStore } from "react";
import { createDraftNightSession } from "./draft/draftNightSession";
import { createDraftSeriesStorage, draftSeriesStorageKey } from "./draft/draftSeriesStorage";
import type { ManagedArenaContext } from "./App";
import { ChannelTitle, Stadium, useChannelAudio } from "./broadcast/Channel";
import { createExhibitionSession, exhibitionStorageKey } from "./exhibition/exhibitionSession";
import { progressionStorageKey } from "./progressionStorageKey";
import { professionalRoster } from "../engine/teamProgress";
import { Performance } from "./broadcast/Performance";
import { farewell } from "./broadcast/farewell";
import { bigLeagues } from "./broadcast/bigLeagues";
import { MenuTeams } from "./teams/MenuTeams";
import { ArchivedProgress } from "./teams/ArchivedProgress";
import { homeContext } from "./menuContext";
import type { ExhibitionMatch } from "../engine/exhibition";
import "./mainMenu.css";
import "./interface.css";

const InterfaceProof = lazy(() => deadline(import("./playtest/InterfaceProof")));

const Recruitment = lazy(() => deadline(import("./teams/Recruitment").then(({ Recruitment }) => ({ default: Recruitment }))));
const ResolveSlots = lazy(() => deadline(import("./teams/ResolveSlots")));
const Exhibition = lazy(() => deadline(import("./exhibition/Exhibition").then(({ Exhibition }) => ({ default: Exhibition }))));
const Arena = lazy(() => deadline(import("./App")));
const ArenaLab = lazy(() => deadline(import("./playtest/ArenaLab")));
const CardLab = lazy(() => deadline(import("./playtest/CardLab")));
const PlayerLab = lazy(() => deadline(import("./playtest/PlayerLab")));
const MatchupLab = lazy(() => deadline(import("./playtest/MatchupLab")));
const FranchiseLab = lazy(() => deadline(import("./playtest/FranchiseLab")));
const EmblemLab = lazy(() => deadline(import("./emblems/EmblemLab")));
const PerformanceReplay = lazy(() => deadline(import("./playtest/PerformanceReplay")));
const GameSupport = lazy(() => deadline(import("./GameSupport").then(({ GameSupport }) => ({ default: GameSupport }))));
const loadDraft = () => import("./draft/DraftNight").then(({ DraftNight }) => ({ default: DraftNight }));
const DraftNight = lazy(() => deadline(loadDraft()));
const LockerRoom = lazy(() => deadline(import("./teams/TeamGallery").then(({ TeamGallery }) => ({ default: TeamGallery }))));
const Showcase = lazy(() => deadline(import("./teams/Showcase")));
const ProgressionLab = lazy(() => deadline(import("./playtest/ProgressionLab").then(({ ProgressionLab }) => ({ default: ProgressionLab }))));

function GameModes({ openFixtures, blockRewardWrites = false, preview }: { preview?: string; openFixtures?: () => void; blockRewardWrites?: boolean }) {
  const previewCompetition = !!openFixtures && preview?.startsWith("compete");
  const [screen, setScreen] = useState<"main-menu" | "farewell" | "team-draft" | "registration" | "showcase" | "locker" | "exhibition" | "help" | "settings">(
    previewCompetition ? "exhibition" :
    openFixtures && preview === "registrationSuccess" ? "registration" :
    openFixtures && preview?.startsWith("showcase") ? "showcase" :
    openFixtures && preview === "farewell" ? "farewell" :
    openFixtures && (preview === "thirdDefeat" || preview === "eliminated" || preview === "interruptedElimination" || preview === "eliminatedWithTeams") ? "team-draft" : "main-menu");
  const playtest = !!openFixtures;
  const studioKey = progressionStorageKey("bloodzone.studio-broadcasts", playtest);
  const [studio, setStudio] = useState(() => {
    try { return localStorage.getItem(studioKey) !== "off"; } catch { return true; }
  });
  const firstScene = studio ? "welcome" : "recruitment";
  const [draft] = useState(() => {
    const storage = createDraftSeriesStorage(() => globalThis.localStorage, playtest);
    if (playtest && (preview === "tradeFailure" || preview === "registrationFailure" || preview === "packFailure")) {
      const write = storage.write;
      storage.write = (save, expected) => {
        const fail = preview === "packFailure" ? !!save.clubs[0]?.offer
          : preview === "tradeFailure" ? save.registrationStep === "review" : save.series === null;
        if (!fail) return write(save, expected);
        storage.write = write;
        return { kind: "unavailable" };
      };
    }
    return createDraftNightSession(Math.random, storage);
  });
  const [exhibition] = useState(() => createExhibitionSession(() => globalThis.localStorage, playtest, undefined, undefined, {
    nonVictory: id => draft.recordNonVictory(id),
    record: (id, outcome) => !(playtest && blockRewardWrites) && draft.recordExhibitionReward(id, outcome),
    recorded: (id) => !!draft.durableExhibitionReward(id),
  }, draft, playtest ? new URLSearchParams(location.search).get("opponent") ?? undefined : undefined));
  const exhibitionSave = useSyncExternalStore(exhibition.subscribe, exhibition.getSnapshot, exhibition.getSnapshot);
  const coachSave = useSyncExternalStore(draft.subscribe, draft.getSnapshot, draft.getSnapshot);
  const { series, teams, registration, signing, clubs } = coachSave;
  const context = homeContext(coachSave, exhibitionSave);
  const [preferredTeam, setPreferredTeam] = useState<string | undefined>(previewCompetition ? teams[0]?.id : undefined);
  const [welcome, setWelcome] = useState(false);
  const matchOwner = exhibitionSave.match?.teamId ?? preferredTeam;
  const [registeredId, setRegisteredId] = useState<string | undefined>(playtest && preview === "registrationSuccess" ? teams.at(-1)?.id : undefined);
  const [returnFocus, setReturnFocus] = useState<"campaign" | "help" | "settings" | { teamId: string }>();
  const [fixture, setFixture] = useState<ManagedArenaContext>();
  const [intro, setIntro] = useState<Introduction>();
  const bus = useRef<CollisionAudio | undefined>(undefined);
  const closeBus = useCallback(() => {
    const context = bus.current?.context;
    bus.current = undefined;
    if (context && context.state !== "closed") void context.close().catch(() => {});
  }, []);
  useEffect(() => closeBus, [closeBus]);
  const finishIntro = useCallback(() => {
    if (bus.current === undefined) return; // null is an active, muted take.
    closeBus();
    setIntro(undefined);
  }, [closeBus]);

  // Arm the broadcast bus on the arena result gesture before the stadium mounts.
  const stadiumCue = !!coachSave.pendingCelebration || !!coachSave.pendingElimination;
  const clubScene = screen === "locker" || screen === "showcase";
  const cue = useChannelAudio(screen === "farewell" || screen === "registration" || clubScene ||
    screen === "main-menu" || (screen === "team-draft" && (!fixture || stadiumCue)), playtest,
    fixture || stadiumCue || coachSave.resultId ? undefined :
    screen==="main-menu" ? "menu" : clubScene ? "club" :
    screen==="team-draft" && !welcome && !coachSave.pendingReview ?
      series?.status==="drafting" ? "bay" : series?.status==="active" ? "road" : undefined : undefined);

  const selecting = screen === "exhibition" && !fixture && !exhibitionSave.match && !exhibitionSave.notice;
  useEffect(() => {
    if (screen !== "main-menu" && !selecting) return;
    const refresh = () => {
      if (document.hidden) return;
      draft.open();
      if (!selecting && (!playtest || preview === "competition" || new URLSearchParams(location.search).has("sponsor"))) draft.sponsor();
      exhibition.refresh();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === progressionStorageKey(draftSeriesStorageKey, playtest)
        || event.key === progressionStorageKey(exhibitionStorageKey, playtest)) refresh();
    };
    if (!selecting) refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [draft, exhibition, playtest, preview, screen, selecting]);

  function showExhibition(teamId?: string) {
    exhibition.open();
    // An outstanding match takes priority even when opened from another locker.
    setPreferredTeam(exhibition.getSnapshot().match?.teamId ?? teamId);
    setScreen("exhibition");
  }

  function openCampaign() {
    cue("switch");
    if (!series) void prepareScene(firstScene).catch(() => {});
    draft.open();
    const current = draft.getSnapshot();
    if (!current.series || current.series.status === "disbanded" && !current.resultId) {
      draft.start();
      setWelcome(studio && draft.getSnapshot().series?.status === "drafting");
    }
    if (current.series?.status === "qualified" && !current.resultId && current.signing !== "pending") enterRegistration();
    else setScreen("team-draft");
  }

  function openLocker(teamId: string | undefined) {
    // A slot can be vacated and reused by another tab. Follow the chosen team only.
    if (!teamId || !draft.getSnapshot().teams.some(team => team.id === teamId)) return returnToMenu();
    setPreferredTeam(teamId);
    setScreen("locker");
  }

  function chooseTeam(teamId: string) {
    draft.open();
    exhibition.refresh();
    openLocker(teamId);
  }

  function enterExhibition(match: ExhibitionMatch, entry: "new" | "resume") {
    const presentation = matchEntry(match, exhibition.getSnapshot().contest, draft.getSnapshot().teams, entry);
    if (presentation.intro) {
      // Unlock audio on the successful commit gesture, before asynchronous logo decoding.
      bus.current = armCollision(playtest);
      setIntro({ ...presentation.intro, audio: bus.current });
    }
    setFixture({
      home: presentation.home, away: presentation.away, competition: presentation.competition,
      matchId: match.id, initial: match.battle, profile: match.opponent.profile, playtest,
      checkpoint: (previous, next) => exhibition.checkpoint(match.id, previous, next),
      receipt: () => {
        const contest = exhibition.getSnapshot().contest;
        return contest?.id === match.id ? contestLine(contest) : undefined;
      },
      onExit: returnToMenu, resultLabel: "Match Result", onResult: () => setFixture(undefined),
    });
  }

  function enterRegistration() {
    const current = draft.getSnapshot();
    if (!studio && current.registrationStep === "broadcast" && current.signing &&
        !draft.advanceRegistration(current.signing, "broadcast")) {
      // Keep the stadium's recovery controls available if the checkpoint failed.
      setScreen("team-draft");
      return;
    }
    setScreen("registration");
  }

  function returnToMenu() {
    setFixture(undefined);
    setPreferredTeam(undefined);
    setRegisteredId(undefined);
    setWelcome(false);
    const teamId = registeredId ?? preferredTeam;
    setReturnFocus(screen === "help" || screen === "settings" ? screen :
      teamId && draft.getSnapshot().teams.some(t => t.id === teamId) ? { teamId } : "campaign");
    setScreen("main-menu");
  }
  if (fixture) return <>
    <Suspense fallback={intro ? null : <Standby />}>
      <Arena key={fixture.matchId} managed={fixture} preparing={!!intro} />
    </Suspense>
    {intro && <CollisionBoundary finish={finishIntro}>
      <LiveCollision intro={intro} finish={finishIntro} />
    </CollisionBoundary>}
  </>;
  if (screen === "farewell") return <SceneGate name="welcome" onExit={returnToMenu}>
    <main className="channel studio-replay">
      <Performance {...farewell} cue={cue} onExit={returnToMenu} onComplete={returnToMenu} />
    </main>
  </SceneGate>;
  if (screen === "help" || screen === "settings") return <GameSupport screen={screen} playtest={playtest} onMenu={returnToMenu}
    onTrain={initial => setFixture({
      matchId: "training", competition: "Training", playtest, initial, coaching: true,
      profile: { playingStyle: "Balanced", draftingIntelligence: 10, tacticalIntelligence: 10 },
      home: { role: "You" }, away: { role: "AI Coach" },
      // A disposable match. There is no campaign, opponent draw, stake or receipt.
      checkpoint: () => true, receipt: () => "Training complete",
      onExit: returnToMenu, resultLabel: "How to Play", onResult: () => setFixture(undefined),
    })} />;
  if (teams.length + Number(!!coachSave.campaignSlot) > 3 && screen !== "exhibition")
    return <ResolveSlots session={draft} locked={exhibitionSave.match?.teamId} recover={exhibitionSave.notice || exhibitionSave.match ? () => showExhibition() : undefined} openFixtures={openFixtures} />;
  if (screen === "exhibition") return <Exhibition onBack={() => openLocker(matchOwner)} packs={clubs.find(c => c.teamId === matchOwner)?.unopened["core-pack"] ?? 0} session={exhibition} match={exhibitionSave.match} notice={exhibitionSave.notice} teams={teams}
    rewards={exhibitionSave.match && coachSave.rewards.processed.some(r => r.matchId === exhibitionSave.match?.id)
      ? coachSave.rewards : clubs.find(c => c.teamId === matchOwner)?.rewards} preferredTeamId={preferredTeam} rewardEligible={exhibitionSave.rewardEligible}
    getPlayableTeam={(id) => {
      draft.open();
      const current = draft.getSnapshot();
      return current.notice ? undefined : current.teams.find((team) => team.id === id);
    }} onEnter={enterExhibition} onMenu={returnToMenu} />;
  if (screen === "locker") return <LockerRoom key={preferredTeam} preferredTeamId={preferredTeam}
    cue={cue} session={draft} matchTeam={exhibitionSave.match?.teamId} onMenu={returnToMenu} onExhibition={showExhibition} />;
  // Keep the original poster carousel accessible only from dedicated visual fixtures.
  if (screen === "showcase") {
    const slot = Number(new URLSearchParams(location.search).get("locker"));
    return <Showcase previewSlot={clubs.some(c => c.slot === slot) ? slot : undefined} cue={cue} session={draft}
      matchTeam={exhibitionSave.match?.teamId} onMenu={returnToMenu} onExhibition={showExhibition}
      onDraft={openCampaign} draftLabel={context.draftLabel} />;
  }
  const established = teams.find(team => team.id === registeredId);
  const registered = (team: { id: string }) => setRegisteredId(team.id);
  if (screen === "registration" && established?.emblemId === "custom") {
    return <Recruitment key={established.id} cue={cue} session={draft} roster={established.roster}
      onMenu={returnToMenu} onBack={returnToMenu} registration={{ seriesId: established.id,
        saved: null, established, onContinue: returnToMenu, onRegistered: registered }} />;
  }
  if (screen === "registration" && series?.status === "qualified" && signing && signing !== "pending" && !coachSave.resultId) {
    const step = coachSave.registrationStep;
    if (step === "broadcast") return <SceneGate name="welcome" next="recruitment" onExit={returnToMenu}>
      <main className="channel studio-replay">
        <Performance {...bigLeagues} cue={cue} onExit={returnToMenu} onComplete={() => draft.advanceRegistration(signing, "broadcast")} />
      </main>
    </SceneGate>;
    const offer = typeof signing === "object" && "cards" in signing ? signing : undefined;
    return <Recruitment key={series.id} offer={offer} cue={cue}
      roster={professionalRoster(series, signing) ?? series.roster} session={draft} onMenu={returnToMenu}
      initialTable={playtest && preview === "tradeTable"} onBack={() => setScreen("team-draft")}
      registration={{ seriesId: series.id, saved: registration, onRegistered: registered }} />;
  }
  if (screen === "team-draft" || screen === "registration") {
    return <>
      <DraftNight welcome={welcome} onIntroduced={() => setWelcome(false)} onCue={cue} session={draft} onExit={returnToMenu}
        onFarewell={studio ? () => setScreen("farewell") : returnToMenu}
        onRegister={() => { if (series && draft.beginSigning(series)) { cue("arm"); setWelcome(false); enterRegistration(); } }}
        onNextMatch={() => {
          const match = draft.openMatch({ profile: Math.random, offers: Math.random, selections: Math.random });
          if (!match) return;
          const { arena, profile, resumed } = match;
          if (!resumed) cue("switch");
          setFixture((current) => current ?? {
            coaching: series?.history.length===0,
            competition: "Qualifying • Match " + String((series?.history.length ?? 0) + 1).padStart(2, "0"),
            matchId: arena.matchId, initial: arena.battle, profile, playtest,
            checkpoint: (previous, next) => draft.commitBattle(arena, previous, next),
            receipt: () => {
              const current = draft.getSnapshot();
              const record = current.series;
              if (record && current.resultId === arena.matchId)
                return "Qualifying   •   "+record.victories+" / 10 wins   •   "+record.defeats+" / 3 losses";
            },
            onExit: returnToMenu, resultLabel: "Qualifying Result",
            onResult: () => {
              if (draft.getSnapshot().pendingCelebration || draft.getSnapshot().pendingElimination) cue("arm");
              setFixture(undefined);
            },
          });
        }} />
    </>;
  }

  return <SceneGate name="menu" next={!context.full && (!series || (series.status === "disbanded" && series.reason === "voluntary")) ? firstScene : undefined}>
    <main className="main-menu channel bz-ui" aria-label="BLOODZONE main menu">
      <Stadium menu />
      <ChannelTitle />
      <ArchivedProgress save={coachSave} />
      <nav className="main-menu-modes bz-poster-rail" aria-label="Game modes">
        <button type="button" className="arcade primary bz-control" disabled={context.full} autoFocus={returnFocus === "campaign" && !context.full} aria-describedby={context.draft ? "draft-context" : undefined} onClick={openCampaign}><span className={context.draftLabel.length > 16 ? "qualifying-label" : undefined}>{context.draftLabel}</span></button>
        {context.draft && <small id="draft-context" hidden>{context.draft}</small>}
        {context.registered.length > 0 && <MenuTeams entries={context.registered} onChoose={chooseTeam}
          focusId={typeof returnFocus === "object" ? returnFocus.teamId :
            returnFocus === "campaign" && context.full ? context.registered[0].team.id : undefined}
          matchTeam={exhibitionSave.match?.teamId} status={context.exhibition} />}
        {context.recovery && <button type="button" className="arcade secondary bz-control menu-recovery"
          onClick={() => showExhibition()}><span>Match Recovery</span></button>}
        <div className="main-menu-support">
          <button type="button" className="studio-switch bz-control bz-nav" role="switch" aria-checked={studio} onClick={() => {
            setStudio(!studio);
            try { localStorage.setItem(studioKey, studio ? "off" : "on"); } catch { /* Session preference still applies. */ }
          }}>
            Studio broadcasts <span aria-hidden="true">{studio ? "On" : "Off"}</span>
          </button>
          <button type="button" className="bz-control bz-nav" autoFocus={returnFocus === "help"} onClick={() => setScreen("help")}>How to Play</button>
          <button type="button" className="bz-control bz-nav" autoFocus={returnFocus === "settings"} onClick={() => setScreen("settings")}>Settings</button>
          {openFixtures && <button type="button" className="bz-control bz-nav progression-fixtures-link" onClick={openFixtures}>Progression Fixtures</button>}
        </div>
      </nav>
    </main>
  </SceneGate>;
}

export function GameShell({ search }: { search: string }) {
  const development = new URLSearchParams(search).get("dev");
  return (
    <FeedBoundary><Suspense fallback={<Standby />}>
      {development === "cards" ? <CardLab /> :
      development === "players" ? <PlayerLab /> :
      development === "arena" ? <ArenaLab /> : development === "matchup" ? <MatchupLab /> : development === "franchises" ? <FranchiseLab /> : development === "interface" ? <InterfaceProof /> : development === "emblems" ? <EmblemLab /> : development === "performance" ? <PerformanceReplay /> : development === "1" ? <Arena /> : development === "progression"
        ? <ProgressionLab renderGame={(openFixtures, blockRewardWrites, preview) => <GameModes preview={preview} openFixtures={openFixtures} blockRewardWrites={blockRewardWrites} />} /> : <GameModes />}
    </Suspense></FeedBoundary>
  );
}
