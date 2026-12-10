import { lazy, startTransition, Suspense, useCallback, useState, useSyncExternalStore } from "react";
import { createDraftNightSession } from "./draft/draftNightSession";
import { createDraftSeriesStorage } from "./draft/draftSeriesStorage";
import type { ManagedArenaContext } from "./App";
import { ChannelTitle, ChannelWipe, Stadium, useChannelAudio } from "./broadcast/Channel";
import { ArenaIntro } from "./broadcast/ArenaIntro";
import { createExhibitionSession } from "./exhibition/exhibitionSession";
import type { ExhibitionMatch } from "../engine/exhibition";
import "./mainMenu.css";

const CardPacks = lazy(() => import("./packs/CardPacks").then(({ CardPacks }) => ({ default: CardPacks })));
const Collection = lazy(() => import("./collection/Collection").then(({ Collection }) => ({ default: Collection })));
const Exhibition = lazy(() => import("./exhibition/Exhibition").then(({ Exhibition }) => ({ default: Exhibition })));
const Arena = lazy(() => import("./App"));
const loadDraft = () => import("./draft/DraftNight").then(({ DraftNight }) => ({ default: DraftNight }));
const DraftNight = lazy(loadDraft);
const TeamRegistration = lazy(() => import("./teams/TeamRegistration").then(({ TeamRegistration }) => ({ default: TeamRegistration })));
const TeamGallery = lazy(() => import("./teams/TeamGallery").then(({ TeamGallery }) => ({ default: TeamGallery })));
const ProgressionLab = lazy(() => import("./playtest/ProgressionLab").then(({ ProgressionLab }) => ({ default: ProgressionLab })));

function GameModes({ openFixtures, blockRewardWrites = false }: { openFixtures?: () => void; blockRewardWrites?: boolean }) {
  const [screen, setScreen] = useState<"main-menu" | "team-draft" | "registration" | "teams" | "exhibition" | "collection" | "packs">("main-menu");
  const playtest = !!openFixtures;
  const [draft] = useState(() => createDraftNightSession(Math.random, createDraftSeriesStorage(() => globalThis.localStorage, playtest)));
  const [exhibition] = useState(() => createExhibitionSession(() => globalThis.localStorage, playtest, undefined, undefined, {
    record: (id, outcome) => !(playtest && blockRewardWrites) && draft.recordExhibitionReward(id, outcome),
    recorded: (id) => !!draft.durableExhibitionReward(id),
  }));
  const exhibitionSave = useSyncExternalStore(exhibition.subscribe, exhibition.getSnapshot, exhibition.getSnapshot);
  const { series, teams, registration, collection, notice, packs, arenaIssue, rosterIssues, rewards } = useSyncExternalStore(draft.subscribe, draft.getSnapshot, draft.getSnapshot);
  const [registeredId, setRegisteredId] = useState<string>();
  const [returning, setReturning] = useState(false);
  const [fixture, setFixture] = useState<{ arena: ManagedArenaContext; preview: boolean }>();

  const [arenaIntro, setArenaIntro] = useState(false);
  const finishIntro = useCallback(() => setArenaIntro(false), []);
  const [wipe, setWipe] = useState<"cover" | "uncover">();
  const cue = useChannelAudio(screen === "main-menu" || (screen === "team-draft" && (!fixture || fixture.preview || arenaIntro) &&
    series?.status !== "qualified"), playtest);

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
    setRegisteredId(undefined);
    setReturning(true);
    setScreen("main-menu");
  }
  if (fixture && !fixture.preview && arenaIntro) return <ArenaIntro onComplete={finishIntro} />;
  if (fixture && !fixture.preview) return <Arena key={fixture.arena.matchId} managed={fixture.arena} />;
  if (screen === "packs") return <CardPacks packs={packs} notice={notice} arenaIssue={arenaIssue} session={draft}
    onMenu={returnToMenu} onCollection={() => setScreen("collection")}
    onDevAward={playtest ? (id) => { draft.awardPacks(packs, id); } : undefined} />;
  if (screen === "collection") return <Collection collection={collection} notice={notice} onMenu={returnToMenu} />;
  if (screen === "exhibition") return <Exhibition session={exhibition} match={exhibitionSave.match} notice={exhibitionSave.notice} teams={teams}
    rewards={rewards} rewardEligible={exhibitionSave.rewardEligible} onPacks={() => setScreen("packs")}
    rosterIssues={rosterIssues} getPlayableTeam={(id) => {
      draft.open();
      const current = draft.getSnapshot();
      return current.rosterIssues?.includes(id) ? undefined : current.teams.find((team) => team.id === id);
    }} onEnter={enterExhibition} onMenu={returnToMenu} />;
  if (screen === "teams" && teams.length) return <TeamGallery registeredId={registeredId} teams={teams} collection={collection}
    rosterIssues={rosterIssues} arenaIssue={arenaIssue} onSaveRoster={draft.updateTeamRoster} onMenu={returnToMenu} />;
  if (screen === "registration" && series?.status === "qualified") {
    return <TeamRegistration key={series.id} seriesId={series.id} saved={registration} onSave={draft.saveRegistration}
      onRegister={draft.registerTeam} onRegistered={(team) => { setRegisteredId(team.id); setScreen("teams"); }}
      onBack={() => setScreen("team-draft")} onMenu={returnToMenu} />;
  }
  if (screen === "team-draft" || screen === "registration") {
    return <>
      {wipe === "uncover" && <ChannelWipe opening onDone={() => setWipe(undefined)} />}
      <DraftNight onCue={cue} session={draft} onExit={returnToMenu}
        onRegister={() => setScreen("registration")}
        onEnterArena={fixture?.preview ? () => {
          cue("switch");
          void import("./App");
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
            onExit: returnToMenu, resultLabel: "Series Result",
            onResult: () => setFixture(undefined),
          } });
        }} />
    </>;
  }

  return <>
    {wipe && <ChannelWipe opening={false} onDone={cutToDraft} />}
    <main className="main-menu channel" aria-label="BLOODZONE main menu" inert={!!wipe}>
      <Stadium menu />
      <ChannelTitle />
      <nav className="main-menu-modes" aria-label="Game modes">
        <button type="button" className="arcade primary" autoFocus={returning} onClick={() => {
          cue("switch");
          void loadDraft();
          if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            draft.open();
            startTransition(() => setScreen("team-draft"));
          } else setWipe("cover");
        }}><span>Team Draft</span></button>
        <button type="button" className="arcade exhibition-entry" disabled={!teams.length}
          aria-describedby={!teams.length ? "exhibition-unlock" : undefined} onClick={() => {
            draft.open();
            exhibition.open();
            if (draft.getSnapshot().teams.length) setScreen("exhibition");
          }}><span>Exhibition</span></button>
        {!teams.length && <small id="exhibition-unlock">Register a professional team to unlock</small>}
        <button type="button" className="arcade collection-entry" onClick={() => { draft.open(); setScreen("collection"); }}>
          <span>Card Collection</span>
        </button>
        <button type="button" className="arcade collection-entry" onClick={() => { draft.open(); setScreen("packs"); }}>
          <span>Card Packs</span>
        </button>
        {teams.length > 0 && <button type="button" className="arcade franchises" onClick={() => { draft.open(); setScreen("teams"); }}><span>Professional Teams</span></button>}
        <button type="button" className="arcade leagues" disabled><span>Pro Leagues</span></button>
        {openFixtures && <button type="button" className="progression-fixtures-link" onClick={openFixtures}>Progression Fixtures</button>}
      </nav>
    </main>
  </>;
}

export function GameShell({ search }: { search: string }) {
  const development = new URLSearchParams(search).get("dev");
  return (
    <Suspense fallback={<main className="game-loading" role="status">Loading…</main>}>
      {development === "1" ? <Arena /> : development === "progression"
        ? <ProgressionLab renderGame={(openFixtures, blockRewardWrites) => <GameModes openFixtures={openFixtures} blockRewardWrites={blockRewardWrites} />} /> : <GameModes />}
    </Suspense>
  );
}
