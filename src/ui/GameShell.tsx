import { lazy, Suspense, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createDraftNightSession } from "./draft/draftNightSession";
import { createDraftSeriesStorage } from "./draft/draftSeriesStorage";
import type { SeriesArenaContext } from "./App";
import "./mainMenu.css";

const Arena = lazy(() => import("./App"));
const DraftNight = lazy(() => import("./draft/DraftNight").then(({ DraftNight }) => ({ default: DraftNight })));
const TeamRegistration = lazy(() => import("./teams/TeamRegistration").then(({ TeamRegistration }) => ({ default: TeamRegistration })));
const TeamGallery = lazy(() => import("./teams/TeamGallery").then(({ TeamGallery }) => ({ default: TeamGallery })));
const assets = `${import.meta.env.BASE_URL}assets/`;

function GameModes() {
  const [screen, setScreen] = useState<"main-menu" | "team-draft" | "registration" | "teams">("main-menu");
  const [draft] = useState(() => createDraftNightSession(Math.random, createDraftSeriesStorage(() => globalThis.localStorage)));
  const { series, teams, registration } = useSyncExternalStore(draft.subscribe, draft.getSnapshot, draft.getSnapshot);
  const [registeredId, setRegisteredId] = useState<string>();
  const [returning, setReturning] = useState(false);
  const [fixture, setFixture] = useState<{ arena: SeriesArenaContext; preview: boolean }>();

  function returnToMenu() {
    setFixture(undefined);
    setRegisteredId(undefined);
    setReturning(true);
    setScreen("main-menu");
  }
  if (fixture && !fixture.preview) return <Arena key={fixture.arena.matchId} series={fixture.arena} />;
  if (screen === "teams" && teams.length) return <TeamGallery registeredId={registeredId} teams={teams} onMenu={returnToMenu} />;
  if (screen === "registration" && series?.status === "qualified") {
    return <TeamRegistration key={series.id} seriesId={series.id} saved={registration} onSave={draft.saveRegistration}
      onRegister={draft.registerTeam} onRegistered={(team) => { setRegisteredId(team.id); setScreen("teams"); }}
      onBack={() => setScreen("team-draft")} onMenu={returnToMenu} />;
  }
  if (screen === "team-draft" || screen === "registration") {
    return <DraftNight session={draft} onExit={returnToMenu}
      onRegister={() => setScreen("registration")}
      onEnterArena={fixture?.preview ? () => setFixture((current) => current && { ...current, preview: false }) : undefined}
      onNextMatch={() => {
        const match = draft.openMatch({ profile: Math.random, offers: Math.random, selections: Math.random });
        if (!match) return;
        const { arena, profile, resumed } = match;
        setFixture((current) => current ?? { preview: !resumed, arena: {
          matchId: arena.matchId, initial: arena.battle, profile,
          checkpoint: (previous, next) => draft.commitBattle(arena, previous, next),
          onExit: returnToMenu,
          onResult: () => setFixture(undefined),
        } });
      }} />;
  }

  return (
    <main className="main-menu" aria-label="BLOODZONE main menu"
      style={{ "--menu-art": `url("${assets}broadcast/main-menu.webp")` } as CSSProperties}>
      <h1 className="main-menu-brand">
        <img src={`${assets}bloodzone-logo.png`} width="1280" height="427" alt="BLOODZONE. PRIME TIME. NO MERCY." />
      </h1>
      <nav className="main-menu-modes" aria-label="Game modes">
        <button type="button" autoFocus={returning} onClick={() => {
          draft.open();
          setScreen("team-draft");
        }}>Team Draft</button>
        {teams.length > 0 && <button type="button" onClick={() => { draft.open(); setScreen("teams"); }}>Professional Teams</button>}
        <button type="button" disabled>Pro Leagues</button>
      </nav>
    </main>
  );
}

export function GameShell({ search }: { search: string }) {
  const development = new URLSearchParams(search).get("dev") === "1";
  return (
    <Suspense fallback={<main className="game-loading" role="status">Loading…</main>}>
      {development ? <Arena /> : <GameModes />}
    </Suspense>
  );
}
