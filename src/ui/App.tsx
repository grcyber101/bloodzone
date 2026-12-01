import { useEffect, useMemo, useRef, useState } from "react";
import { playAITurn } from "../engine/ai";
import { createBattle } from "../engine/battle";
import { attackTargets } from "../engine/combat";
import { coordinate, key, RULES, same, teamName, UNIT_DEFINITIONS as D } from "../engine/config";
import { movementPaths } from "../engine/movement";
import { previewActivation, targetsAfterMove, type ActivationDraft } from "../engine/preview";
import { isAvailable, resolveAction } from "../engine/resolve";
import type { Battle, Command, Position, Resolution, ResolutionEvent } from "../engine/types";
import { MatchSide } from "./MatchSide";
import { Symbol } from "./Symbol";

const eventLabels = { move: "Movement", shot: "Attack", damage: "Damage", knockout: "Knockout" };
const appendLog = (old: ResolutionEvent[], events: ResolutionEvent[]) =>
  [...old, ...events].slice(-160);

type Playback = { result: Resolution; index: number };

function beginPlayback(
  result: Resolution,
  setBattle: (battle: Battle) => void,
  setPlayback: (playback: Playback) => void,
) {
  if (result.events.length) setPlayback({ result, index: -1 });
  else setBattle(result.state);
}

export default function App() {
  const [battle, setBattle] = useState(() => createBattle());
  const [draft, setDraft] = useState<ActivationDraft | null>(null);
  const [manual, setManual] = useState(false);
  const [speed, setSpeed] = useState<"normal" | "fast">("normal");
  const [playback, setPlayback] = useState<Playback | null>(null);
  const [log, setLog] = useState<ResolutionEvent[]>([]);
  const [overlay, setOverlay] = useState<"menu" | "help" | "lab" | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!overlay || !dialog) return;
    if (dialog.open) dialog.querySelector<HTMLButtonElement>(".dialog-heading button")?.focus();
    else dialog.showModal();
  }, [overlay]);

  const event = playback?.result.events[playback.index];
  const resolving = playback !== null;
  const shown = event?.state ?? draft?.state ?? battle;
  const aiTurn = !manual && battle.activeTeam === "red" && !battle.winner;
  const frozen = resolving || aiTurn || !!battle.winner;
  const activation = shown.activation;
  const stage = draft?.confirmation ? "review" : activation?.stage;
  const selected = shown.units.find((unit) => unit.id === activation?.unitId);
  const movement = useMemo(
    () => !frozen && selected && stage === "move" ? movementPaths(shown, selected) : null,
    [shown, frozen, selected, stage],
  );
  const targets = useMemo(
    () => !frozen && selected && stage !== "review"
      ? new Set(attackTargets(shown, selected).map((unit) => unit.id))
      : new Set<string>(),
    [shown, frozen, selected, stage],
  );
  const potentialTargets = useMemo(
    () => movement && selected ? targetsAfterMove(shown, selected, movement.values()) : new Set<string>(),
    [shown, movement, selected],
  );
  const origin = draft && selected ? battle.units.find((unit) => unit.id === selected.id) : undefined;
  const ghost = origin && selected && !same(origin, selected) ? origin : undefined;
  const shot = draft?.confirmation?.events.find((entry) => entry.kind === "shot")?.actions[0];
  const shotTarget = shot && shown.units.find((unit) => same(unit, shot.to));
  const eventMs = speed === "fast" ? RULES.fastEventMs : RULES.normalEventMs;

  useEffect(() => {
    if (!playback) return;
    const { result, index } = playback;
    const timer = window.setTimeout(() => {
      if (index >= 0) setLog((old) => appendLog(old, [result.events[index]]));
      if (index + 1 === result.events.length) {
        setBattle(result.state);
        setPlayback(null);
      } else {
        setPlayback({ result, index: index + 1 });
      }
    }, index < 0 ? 80 : eventMs);
    return () => window.clearTimeout(timer);
  }, [playback, eventMs]);

  useEffect(() => {
    if (!aiTurn || resolving) return;
    const timer = window.setTimeout(() => {
      beginPlayback(playAITurn(battle), setBattle, setPlayback);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [aiTurn, battle, resolving]);

  function command(action: Command) {
    if (frozen) return;
    if (action.type === "cancel") {
      setDraft(null);
    } else if (action.type === "end-turn") {
      if (stage === "attack" || stage === "review") return;
      setDraft(null);
      setBattle(resolveAction(battle, action).state);
    } else {
      setDraft((old) => previewActivation(battle, old, action));
    }
  }

  function confirm() {
    if (frozen || !draft?.confirmation) return;
    setDraft(null);
    beginPlayback(draft.confirmation, setBattle, setPlayback);
  }

  function skip() {
    if (!playback) return;
    setLog((old) => appendLog(old, playback.result.events.slice(Math.max(0, playback.index))));
    setBattle(playback.result.state);
    setPlayback(null);
  }

  function restart() {
    setDraft(null);
    setPlayback(null);
    setBattle(createBattle());
    setLog([]);
  }

  const size = 100 / shown.width;
  const position = (p: Position) => ({
    left: `${p.x * size}%`,
    top: `${(p.y * 100) / shown.height}%`,
    width: `${size}%`,
    height: `${100 / shown.height}%`,
  });

  const svgPoint = (p: Position) => `${p.x * 100 + 50},${p.y * 100 + 50}`;
  const obstacles = new Set(shown.obstacles.map(key));
  const ready = shown.units.filter((unit) => isAvailable(shown, unit.id)).length;
  const shownUnit = selected ?? shown.units.find((unit) => unit.id === event?.actions[0]?.unitId);
  const columns = { gridTemplateColumns: `repeat(${shown.width}, 1fr)` };
  const status = event?.message ?? (
    battle.winner ? `${teamName(battle.winner)} wins the match.`
    : aiTurn ? "Magenta is taking its turn."
    : resolving ? "Resolving activation."
    : !selected ? "Select an available character or end your turn."
    : stage === "move" ? movement?.size
      ? "Tap a highlighted tile to move, or choose Hold."
      : "No legal destinations. Choose Hold to continue."
    : stage === "review" ? [
        ghost ? `Move to ${coordinate(selected)}` : "Hold position",
        shot && shotTarget
          ? `Attack ${coordinate(shotTarget)} (−${shot.amount} Defence${(shot.amount ?? 0) >= shotTarget.defence ? ", KO" : ""})`
          : "No attack",
      ].join(" · ")
    : targets.size ? "Tap a highlighted opponent to preview an attack, or choose Skip attack."
    : "No enemies in range with a clear shot. Choose Skip attack to review."
  );

  return (
    <main className="app">
      <header className="match-header">
        <h1 className="wordmark">GRIDLOCK</h1>
        <button className="menu-toggle" aria-label="Game menu" aria-haspopup="dialog"
          onClick={() => setOverlay("menu")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </header>
      <div className="game-layout">
        <section className="battle-section" aria-label="Arena"
          style={{ "--arena-ratio": shown.width / shown.height } as React.CSSProperties}>
          <MatchSide team="red" unit={shownUnit?.player === "red" ? shownUnit : undefined} />
          <div className="arena-slot">
            <div className="map-frame">
              <div className={`board${playback?.index === -1 ? " priming" : ""}`} style={{
                aspectRatio: `${shown.width}/${shown.height}`,
                "--event-ms": `${eventMs}ms`,
              } as React.CSSProperties}>
                <div className="tiles" style={columns}>
                  {Array.from({ length: shown.width * shown.height }, (_, i) => {
                    const p = { x: i % shown.width, y: Math.floor(i / shown.width) };
                    const unit = shown.units.find((u) => same(p, u));
                    const obstacle = obstacles.has(key(p));
                    const move = movement?.has(key(p));
                    const attack = stage === "attack" && unit && targets.has(unit.id);
                    const targetNow = stage === "move" && unit && targets.has(unit.id);
                    const targetLater = stage === "move" && unit && potentialTargets.has(unit.id) && !targetNow;
                    const previewHit = shotTarget && unit?.id === shotTarget.id;
                    const available = unit && isAvailable(shown, unit.id);
                    const active = unit && unit.id === selected?.id;
                    const completed = unit && shown.completed.includes(unit.id);
                    return (
                      <button key={i} type="button"
                        className={`tile ${(p.x + p.y) % 2 ? "alternate" : ""} ${obstacle ? "obstacle" : ""} ${move ? "legal move" : attack ? "legal attack" : ""} ${active ? "selected" : ""} ${targetNow || previewHit ? "shot-in-range" : targetLater ? "shot-after-move" : ""}`}
                        disabled={frozen || !(move || attack || (available && (stage === "move" || !stage)))}
                        aria-label={`${coordinate(p)}${obstacle ? ", solid obstacle" : ""}${unit ? `, ${teamName(unit.player)} ${D[unit.kind].name}, Defence ${unit.defence}` : ""}${move ? ", move available" : attack ? ", attack available" : previewHit ? `, proposed attack, ${shot?.amount} damage` : targetNow ? ", in range from here" : targetLater ? ", attack possible after moving" : active ? ", active" : completed ? ", completed" : available ? ", available" : ""}`}
                        onClick={() => {
                          if (move) command({ type: "move", target: p });
                          else if (unit) command({ type: attack ? "attack" : "select", unitId: unit.id });
                        }}
                      >
                        {move && <span className="legal-mark" />}
                      </button>
                    );
                  })}
                </div>
                {(event?.kind === "shot" || ghost || shot) && (
                  <svg className="orders-overlay" viewBox={`0 0 ${shown.width * 100} ${shown.height * 100}`} aria-hidden="true">
                    {event?.kind === "shot" && event.actions.map(({ from, to, unitId }) => (
                      <path key={unitId} className="shot-trace" d={`M${svgPoint(from)} L${svgPoint(to)}`} />
                    ))}
                    {draft && ghost && (
                      <polyline className="preview-route"
                        points={[ghost, ...draft.movement.map((entry) => entry.actions[0].to)].map(svgPoint).join(" ")} />
                    )}
                    {shot && <path className="preview-aim" d={`M${svgPoint(shot.from)} L${svgPoint(shot.to)}`} />}
                  </svg>
                )}
                <div className="characters" aria-hidden="true">
                  {ghost && (
                    <div style={position(ghost)} className={`character ghost ${ghost.player}`}>
                      <div className="unit-token"><Symbol kind={ghost.kind} /></div>
                    </div>
                  )}
                  {shown.units.map((unit) => (
                    <div key={unit.id} style={position(unit)}
                      className={`character ${unit.player}${selected?.id === unit.id ? " chosen" : ""}${(stage === "attack" && targets.has(unit.id)) || unit.id === shotTarget?.id ? " targetable" : ""}${shown.completed.includes(unit.id) ? " completed" : isAvailable(shown, unit.id) ? " available" : ""}`}>
                      <div className="unit-token">
                        <Symbol kind={unit.kind} />
                        <span className="defence">{unit.defence}</span>
                        {shot && unit.id === shotTarget?.id && (
                          <span className="forecast-damage">−{shot.amount}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {(event?.kind === "damage" || event?.kind === "knockout") && (
                  <div className="effects" aria-hidden="true">
                    {event.actions.map((action) => (
                      <div key={`${action.unitId}-${playback?.index}`} className={`effect ${event.kind}`} style={position(action.to)}>
                        <span>{event.kind === "knockout" ? "KO" : `−${action.amount}`}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="map-legend">
            {stage === "move" && targets.size > 0 && <span className="vision-now">In range now</span>}
            {stage === "move" && [...potentialTargets].some((id) => !targets.has(id)) && <span className="vision-later">In range after a move</span>}
            {ghost && <span className="ghost-label">Starting tile</span>}
          </div>
          <MatchSide team="blue" unit={shownUnit?.player === "blue" ? shownUnit : undefined} />
          <div className="sr-only" role="status">
            {teamName(shown.activeTeam)} · Round {shown.turn}. {status}
          </div>
        </section>
      </div>
      <footer className="turn-dock">
        <div className="dock-inner">
          <strong className="dock-status">
            {resolving ? "Resolving"
              : battle.winner ? `${teamName(battle.winner)} wins`
              : aiTurn ? "Opponent turn"
              : selected ? (stage === "review" ? "Preview" : stage === "move" ? "Movement" : "Attack")
              : `${ready} available`}
          </strong>
          {!frozen && selected ? (
            <div className="activation-actions" key={stage}>
              <button onClick={() => command({ type: "cancel" })}>Cancel</button>
              {stage === "review" ? (
                <button className="resolve-button" onClick={confirm}>Confirm</button>
              ) : (
                <button onClick={() => command({ type: stage === "move" ? "hold" : "pass" })}>
                  {stage === "move" ? "Hold" : "Skip attack"}
                </button>
              )}
            </div>
          ) : resolving ? (
            <div className="playback-controls">
              <button className="speed-button" aria-label={speed === "normal" ? "Switch to fast playback" : "Switch to normal playback"}
                onClick={() => setSpeed(speed === "normal" ? "fast" : "normal")}>
                {speed === "normal" ? "1×" : "3×"}
              </button>
              <button className="resolve-button" onClick={skip}>Skip to end</button>
            </div>
          ) : !aiTurn && (
            <button className="resolve-button"
              onClick={() => battle.winner ? restart() : command({ type: "end-turn" })}>
              {battle.winner ? "Rematch" : "End Turn"}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 12h16m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
          )}
        </div>
      </footer>
      {overlay && (
        <dialog className="game-dialog" ref={dialogRef} aria-labelledby="overlay-title" onClose={() => setOverlay(null)}>
          <div className="dialog-heading">
            <h2 id="overlay-title" className={overlay === "menu" ? "wordmark" : undefined}>
              {overlay === "menu" ? "GRIDLOCK" : overlay === "help" ? "How to play" : "Match lab"}
            </h2>
            <form method="dialog"><button aria-label="Close dialog">Close</button></form>
          </div>
          {overlay === "menu" ? (
            <div className="game-menu">
              <button onClick={() => setOverlay("lab")}>Match lab</button>
              <button onClick={() => setOverlay("help")}>How to play</button>
            </div>
          ) : overlay === "help" ? (
            <div className="how-to">
              <p>Activate characters in any order. Choose Move or Hold, then target an enemy or choose Skip attack. Review the forecast, then confirm to commit or cancel to reset. Each character can activate once per team turn.</p>
              <p>Diagonal moves cost one tile. Range 1 reaches all adjacent tiles. Solid obstacles block shots. Attacks reduce Defence and knock out characters at zero.</p>
              <p>Confirm or cancel the current selection to return to End Turn. The first team to eliminate its opponents wins.</p>
            </div>
          ) : (
            <div className="debug-content">
              <label className="check">
                <input type="checkbox" checked={manual} disabled={resolving || stage === "attack" || stage === "review"}
                  onChange={(e) => {
                    setDraft(null);
                    setManual(e.target.checked);
                  }} />
                Manual control of both teams
              </label>
              <label>Animation speed
                <select value={speed} onChange={(e) => setSpeed(e.target.value === "fast" ? "fast" : "normal")}>
                  <option value="normal">Normal</option>
                  <option value="fast">Fast</option>
                </select>
              </label>
              <button className="restart" onClick={() => {
                restart();
                dialogRef.current?.close();
              }}>Rematch</button>
              <div className="log-heading"><h3>Resolution journal</h3></div>
              <div className="event-log" tabIndex={0}>
                {!log.length && <p>No actions resolved yet.</p>}
                {log.map((entry, i) => (
                  <article key={i}>
                    <strong>{eventLabels[entry.kind]} · round {entry.state.turn}</strong>
                    <p>{entry.message}</p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </dialog>
      )}
    </main>
  );
}
