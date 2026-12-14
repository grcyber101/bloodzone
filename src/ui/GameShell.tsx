import { deadline } from "./assetPool";
import { FeedBoundary, SceneGate, Standby } from "./SceneReady";
import { prepareScene } from "./sceneAssets";
import { lazy, startTransition, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createDraftNightSession } from "./draft/draftNightSession";
import { createDraftSeriesStorage, draftSeriesStorageKey } from "./draft/draftSeriesStorage";
import type { ManagedArenaContext } from "./App";
import { ChannelTitle, ChannelWipe, Stadium, useChannelAudio } from "./broadcast/Channel";
import { ArenaIntro } from "./broadcast/ArenaIntro";
import { createExhibitionSession, exhibitionStorageKey } from "./exhibition/exhibitionSession";
import { progressionStorageKey } from "./progressionStorageKey";
import { homeContext } from "./menuContext";
import type { ExhibitionMatch } from "../engine/exhibition";
import "./mainMenu.css";

const CardPacks = lazy(() => deadline(import("./packs/CardPacks").then(({ CardPacks }) => ({ default: CardPacks }))));
const Collection = lazy(() => deadline(import("./collection/Collection").then(({ Collection }) => ({ default: Collection }))));
const Exhibition = lazy(() => deadline(import("./exhibition/Exhibition").then(({ Exhibition }) => ({ default: Exhibition }))));
const Arena = lazy(() => deadline(import("./App")));
const PerformanceReplay = lazy(() => deadline(import("./playtest/PerformanceReplay")));
const GameSupport = lazy(() => deadline(import("./GameSupport").then(({ GameSupport }) => ({ default: GameSupport }))));
const loadDraft = () => import("./draft/DraftNight").then(({ DraftNight }) => ({ default: DraftNight }));
const DraftNight = lazy(() => deadline(loadDraft()));
const TeamRegistration = lazy(() => deadline(import("./teams/TeamRegistration").then(({ TeamRegistration }) => ({ default: TeamRegistration }))));
const TeamGallery = lazy(() => deadline(import("./teams/TeamGallery").then(({ TeamGallery }) => ({ default: TeamGallery }))));
const ProgressionLab = lazy(() => deadline(import("./playtest/ProgressionLab").then(({ ProgressionLab }) => ({ default: ProgressionLab }))));

function GameModes({ openFixtures, blockRewardWrites = false }: { openFixtures?: () => void; blockRewardWrites?: boolean }) {
  const [screen, setScreen] = useState<"main-menu" | "team-draft" | "registration" | "teams" | "exhibition" | "collection" | "packs" | "help" | "settings">("main-menu");
  const playtest = !!openFixtures;
  const [draft] = useState(() => createDraftNightSession(Math.random, createDraftSeriesStorage(() => globalThis.localStorage, playtest)));
  const [exhibition] = useState(() => createExhibitionSession(() => globalThis.localStorage, playtest, undefined, undefined, {
    record: (id, outcome) => !(playtest && blockRewardWrites) && draft.recordExhibitionReward(id, outcome),
    recorded: (id) => !!draft.durableExhibitionReward(id),
  }));
  const exhibitionSave = useSyncExternalStore(exhibition.subscribe, exhibition.getSnapshot, exhibition.getSnapshot);
  const coachSave = useSyncExternalStore(draft.subscribe, draft.getSnapshot, draft.getSnapshot);
  const { series, teams, registration, collection, notice, packs, arenaIssue, rosterIssues, rewards } = coachSave;
  const context = homeContext(coachSave, exhibitionSave);
  const [preferredTeam, setPreferredTeam] = useState<string>();
  const [registeredId, setRegisteredId] = useState<string>();
  const [returning, setReturning] = useState(false);
  const [fixture, setFixture] = useState<{ arena: ManagedArenaContext; preview: boolean }>();

  const [arenaIntro, setArenaIntro] = useState(false);
  const finishIntro = useCallback(() => setArenaIntro(false), []);
  const [wipe, setWipe] = useState<"cover" | "uncover">();
  const cue = useChannelAudio(screen === "main-menu" || (screen === "team-draft" && (!fixture || fixture.preview || arenaIntro) &&
    series?.status !== "qualified"), playtest);

  useEffect(() => {
    if (screen !== "main-menu") return;
    const refresh = () => {
      if (document.hidden) return;
      draft.open();
      exhibition.refresh();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === progressionStorageKey(draftSeriesStorageKey, playtest)
        || event.key === progressionStorageKey(exhibitionStorageKey, playtest)) refresh();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [draft, exhibition, playtest, screen]);

  function showExhibition(teamId?: string) {
    draft.open();
    exhibition.open();
    setPreferredTeam(teamId);
    setScreen("exhibition");
  }

  function showTeams() {
    draft.open();
    exhibition.refresh();
    if (!draft.getSnapshot().teams.length) {
      // A match receipt or unreadable match can outlive access to the Coach save.
      const saved = exhibition.getSnapshot();
      if (saved.match || saved.notice) showExhibition();
      else returnToMenu();
      return;
    }
    setPreferredTeam(exhibition.getSnapshot().match?.teamId);
    setScreen("teams");
  }

  function cutToDraft() {
    draft.open();
    startTransition(() => {
      setScreen("team-draft");
      setWipe("uncover");
    });
  }

  function enterExhibition(match: ExhibitionMatch) {
    setFixture({ preview: false, arena: {
      matchId: match.id, initial: match.battle, profile: match.opponent.profile, playtest,
      checkpoint: (previous, next) => exhibition.checkpoint(match.id, previous, next),
      onExit: returnToMenu, resultLabel: "Match Result", onResult: () => setFixture(undefined),
    } });
  }

  function returnToMenu() {
    setWipe(undefined);
    setFixture(undefined);
    setArenaIntro(false);
    setPreferredTeam(undefined);
    setRegisteredId(undefined);
    setReturning(true);
    setScreen("main-menu");
  }
  if (fixture && !fixture.preview && arenaIntro) return <SceneGate name="intro" onExit={returnToMenu}><ArenaIntro onComplete={finishIntro} /></SceneGate>;
  if (fixture && !fixture.preview) return <Arena key={fixture.arena.matchId} managed={fixture.arena} />;
  if (screen === "help" || screen === "settings") return <GameSupport screen={screen} playtest={playtest} onMenu={returnToMenu} />;
  if (screen === "packs") return <CardPacks packs={packs} notice={notice} arenaIssue={arenaIssue} session={draft}
    onMenu={returnToMenu} onCollection={() => setScreen("collection")}
    onDevAward={playtest ? (id) => { draft.awardPacks(packs, id); } : undefined} />;
  if (screen === "collection") return <Collection collection={collection} notice={notice} onMenu={returnToMenu}
    onTeams={teams.length ? showTeams : undefined} />;
  if (screen === "exhibition") return <Exhibition session={exhibition} match={exhibitionSave.match} notice={exhibitionSave.notice} teams={teams}
    rewards={rewards} preferredTeamId={preferredTeam} rewardEligible={exhibitionSave.rewardEligible} onPacks={() => setScreen("packs")}
    rosterIssues={rosterIssues} getPlayableTeam={(id) => {
      draft.open();
      const current = draft.getSnapshot();
      return current.rosterIssues?.includes(id) ? undefined : current.teams.find((team) => team.id === id);
    }} onTeams={teams.length ? () => setScreen("teams") : undefined} onEnter={enterExhibition} onMenu={returnToMenu} />;
  if (screen === "teams" && teams.length) return <TeamGallery signings={coachSave.signings} onSign={draft.claimSigning} preferredTeamId={preferredTeam} registeredId={registeredId} teams={teams} collection={collection}
    rosterIssues={rosterIssues} arenaIssue={arenaIssue} onSaveRoster={draft.updateTeamRoster} onMenu={returnToMenu} onExhibition={showExhibition} />;
  if (screen === "registration" && series?.status === "qualified") {
    return <TeamRegistration key={series.id} seriesId={series.id} saved={registration} onSave={draft.saveRegistration}
      onRegister={draft.registerTeam} onRegistered={(team) => { setRegisteredId(team.id); setScreen("teams"); }}
      onBack={() => setScreen("team-draft")} onMenu={returnToMenu} />;
  }
  if (screen === "team-draft" || screen === "registration") {
    return <>
      <DraftNight opening={wipe === "uncover"} onCue={cue} session={draft} onExit={returnToMenu}
        onRegister={() => setScreen("registration")}
        onEnterArena={fixture?.preview ? () => {
          cue("switch");
          void import("./App").catch(() => {});
          setArenaIntro(!matchMedia("(prefers-reduced-motion: reduce)").matches);
          setFixture((current) => current && { ...current, preview: false });
        } : undefined}
        onNextMatch={() => {
          const match = draft.openMatch({ profile: Math.random, offers: Math.random, selections: Math.random });
          if (!match) return;
          const { arena, profile, resumed } = match;
          setFixture((current) => current ?? { preview: !resumed, arena: {
            matchId: arena.matchId, initial: arena.battle, profile, playtest,
            checkpoint: (previous, next) => draft.commitBattle(arena, previous, next),
            onExit: returnToMenu, resultLabel: "Qualifying Result",
            onResult: () => setFixture(undefined),
          } });
        }} />
    </>;
  }

  return <SceneGate name="menu" next={!series || (series.status === "disbanded" && series.reason === "voluntary") ? "welcome" : undefined}>
    {wipe && <ChannelWipe key="cover" opening={false} onDone={cutToDraft} />}
    <main className="main-menu channel" aria-label="BLOODZONE main menu" inert={!!wipe}>
      <Stadium menu />
      <ChannelTitle />
      <nav className="main-menu-modes" aria-label="Game modes">
        <button type="button" className="arcade primary" autoFocus={returning} aria-describedby={context.draft ? "draft-context" : undefined} onClick={() => {
          cue("switch");
          void loadDraft().catch(() => {});
          if (!series) void prepareScene("welcome").catch(() => {});
          if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            draft.open();
            startTransition(() => setScreen("team-draft"));
          } else setWipe("cover");
        }}><span>{context.draftLabel}</span></button>
        {context.draft && <small id="draft-context" hidden>{context.draft}</small>}
        <button type="button" className="arcade franchises" disabled={!context.exhibitionAvailable}
          aria-describedby="teams-context" onClick={showTeams}><span>My Teams</span></button>
        <small id="teams-context" hidden>{context.exhibition ?? context.teams}</small>
        <button type="button" className="arcade collection-entry" onClick={() => { draft.open(); setScreen("collection"); }}>
          <span>My Collection</span>
        </button>
        <button type="button" className="arcade packs-entry" aria-describedby={context.packs ? "packs-context" : undefined} onClick={() => { draft.open(); setScreen("packs"); }}>
          <span>Card Packs</span>
        </button>
        {context.packs && <small id="packs-context" hidden>{context.packs}</small>}
        <div className="main-menu-support">
          <button type="button" onClick={() => setScreen("help")}>How to Play</button>
          <button type="button" onClick={() => setScreen("settings")}>Settings</button>
          {openFixtures && <button type="button" onClick={openFixtures}>Progression Fixtures</button>}
        </div>
      </nav>
    </main>
  </SceneGate>;
}

export function GameShell({ search }: { search: string }) {
  const development = new URLSearchParams(search).get("dev");
  return (
    <FeedBoundary><Suspense fallback={<Standby />}>
      {development === "performance" ? <PerformanceReplay /> : development === "1" ? <Arena /> : development === "progression"
        ? <ProgressionLab renderGame={(openFixtures, blockRewardWrites) => <GameModes openFixtures={openFixtures} blockRewardWrites={blockRewardWrites} />} /> : <GameModes />}
    </Suspense></FeedBoundary>
  );
}
