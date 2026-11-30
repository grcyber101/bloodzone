import { useEffect, useMemo, useState } from "react";
import { createBattle } from "../engine/battle";
import {
  coordinate,
  key,
  RULES,
  teamName,
  UNIT_DEFINITIONS as D,
} from "../engine/config";
import { findPath, legalOrder } from "../engine/movement";
import { playerView } from "../engine/playerView";
import { planAI } from "../engine/ai";
import { describeAction, resolveAction, resolveTurn } from "../engine/resolve";
import type {
  Battle,
  Orders,
  Player,
  Position,
  Resolution,
  ResolutionEvent,
  Unit,
} from "../engine/types";
import { Symbol } from "./Symbol";

type Frame = { event: ResolutionEvent; turn: number };

const eventLabels = {
  move: "Movement",
  engage: "Melee clash",
  shot: "Ranged fire",
  damage: "Damage",
  knockout: "Knockout",
  blocked: "Blocked",
  "turn-end": "Turn complete",
};

export default function App() {
  const [battle, setBattle] = useState<Battle>(() => createBattle());
  const [orders, setOrders] = useState<Orders>({});
  const [immediate, setImmediate] = useState(false);
  const [acted, setActed] = useState<ReadonlySet<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"move" | "attack">("move");
  const [manual, setManual] = useState(false);
  const [player, setPlayer] = useState<Player>("blue");
  const [speed, setSpeed] = useState<"normal" | "fast">("normal");
  const [playback, setPlayback] = useState<{
    result: Resolution;
    frames: Frame[];
    index: number;
    done: string;
  } | null>(null);
  const [log, setLog] = useState<Frame[]>([]);
  const [hint, setHint] = useState(
    "Tap a character, then choose its destination.",
  );
  const [help, setHelp] = useState(false);
  const resolving = playback !== null;
  const frame =
    playback && playback.index >= 0 ? playback.frames[playback.index] : null;
  const shown = frame?.event.state ?? battle;
  const selected = shown.units.find(
    (u) => u.id === selectedId && u.player === player,
  );
  const legal = useMemo(() => {
    const result = new Set<string>();
    if (!selected || resolving || (immediate && acted.has(selected.id)))
      return result;
    for (let y = 0; y < battle.height; y++)
      for (let x = 0; x < battle.width; x++)
        if (
          legalOrder(
            battle,
            selected,
            { type: mode, target: { x, y } },
            immediate,
          )
        )
          result.add(`${x},${y}`);
    return result;
  }, [selected, resolving, battle, mode, immediate, acted]);

  const eventMs = immediate
    ? speed === "normal"
      ? 240
      : 120
    : speed === "normal"
      ? RULES.normalEventMs
      : RULES.fastEventMs;

  useEffect(() => {
    if (!playback) return;
    const timer = window.setTimeout(
      () => {
        const next = playback.index + 1;
        if (next >= playback.frames.length) {
          setBattle(playback.result.state);
          setPlayback(null);
          setHint(playback.done);
        } else {
          setPlayback({ ...playback, index: next });
          setLog((old) => [...old, playback.frames[next]].slice(-160));
        }
      },
      playback.index < 0 ? 80 : eventMs,
    );
    return () => window.clearTimeout(timer);
  }, [playback, eventMs]);

  function select(u: Unit) {
    if (immediate && acted.has(u.id)) {
      setHint("This character has already acted this turn.");
      return;
    }
    setSelectedId(u.id);
    setMode(orders[u.id]?.type ?? "move");
    setHint(
      `${D[u.kind].name} selected. Choose ${u.kind === "gunner" ? "Move or Volley, then a tile" : "a destination"}.`,
    );
  }
  function tap(p: Position) {
    if (resolving || battle.winner) return;
    // In Volley mode, the tile is the target even when it holds an ally.
    if (selected && mode === "attack" && legal.has(key(p))) {
      assign(p);
      return;
    }
    const own = shown.units.find(
      (u) => u.player === player && u.x === p.x && u.y === p.y,
    );
    if (own) {
      select(own);
      return;
    }
    if (selected && legal.has(key(p))) assign(p);
    else
      setHint(
        selected
          ? "That tile is outside this character’s allowance."
          : "Select one of your characters first.",
      );
  }
  function assign(target: Position) {
    if (!selected || resolving || battle.winner || !legal.has(key(target)))
      return;
    if (immediate) {
      const order = { type: mode, target };
      const result = resolveAction(battle, selected.id, order);
      setActed((old) => new Set(old).add(selected.id));
      setSelectedId(null);
      const action = `${D[selected.kind].name}: ${mode === "move" ? "move" : "volley"} to ${coordinate(target)}`;
      setHint(action);
      play(
        result,
        `${action} resolved. Select another character or end your turn.`,
      );
      return;
    }
    setOrders((old) => ({ ...old, [selected.id]: { type: mode, target } }));
    setHint(
      `${D[selected.kind].name}: ${mode === "move" ? "move" : "volley"} to ${coordinate(target)}. Tap another tile to revise.`,
    );
  }
  function resolve() {
    if (resolving || battle.winner) return;
    const opponent = manual ? {} : planAI(playerView(battle, "red"));
    const result = resolveTurn(battle, { ...orders, ...opponent });
    play(result, "Turn resolved. Give your next orders.");
    setOrders({});
    setSelectedId(null);
    setHint("Orders committed. Both teams act together.");
  }
  function play(result: Resolution, done: string) {
    if (!result.events.length) {
      setBattle(result.state);
      setHint(done);
      return;
    }
    const frames = result.events.map((event) => ({ event, turn: battle.turn }));
    setPlayback({ result, frames, index: -1, done });
  }
  function endTurn() {
    if (resolving || battle.winner) return;
    setSelectedId(null);
    setMode("move");
    setActed(new Set());
    if (manual) {
      const next = player === "blue" ? "red" : "blue";
      setPlayer(next);
      if (next === "blue") setBattle({ ...battle, turn: battle.turn + 1 });
      setHint(`${teamName(next)} to act.`);
      return;
    }
    let state = battle;
    const events: ResolutionEvent[] = [];
    const used = new Set<string>();
    while (!state.winner) {
      const next = Object.entries(
        planAI(playerView(state, "red"), true, used),
      )[0];
      if (!next) break;
      const [id, order] = next;
      used.add(id);
      const result = resolveAction(state, id, order);
      state = result.state;
      events.push(...result.events);
    }
    setHint("Magenta is acting.");
    play(
      {
        state: state.winner ? state : { ...state, turn: state.turn + 1 },
        events,
      },
      "Your turn. Select a character.",
    );
  }
  function skip() {
    if (!playback) return;
    setLog((old) =>
      [...old, ...playback.frames.slice(playback.index + 1)].slice(-160),
    );
    setBattle(playback.result.state);
    setPlayback(null);
    setHint(playback.done);
  }
  function restart() {
    setPlayback(null);
    setBattle(createBattle());
    setOrders({});
    setActed(new Set());
    setSelectedId(null);
    setLog([]);
    setPlayer("blue");
    setMode("move");
    setHint("Arena reset. Tap a character to begin.");
  }
  const actions = frame?.event.actions ?? [];
  const activeIds = new Set(actions.flatMap((a) => [a.unitId, a.targetId]));
  const ownOrders = Object.entries(orders).filter(
    ([id]) => battle.units.find((u) => u.id === id)?.player === player,
  );
  const ownCount = shown.units.filter((u) => u.player === player).length;
  const order = selected ? orders[selected.id] : undefined;
  const cellSize = 100 / battle.width;
  const position = (p: Position) => ({
    left: `${p.x * cellSize}%`,
    top: `${(p.y * 100) / battle.height}%`,
    width: `${cellSize}%`,
    height: `${100 / battle.height}%`,
  });
  const obstacles = new Set(shown.obstacles.map(key));
  const teams: Player[] = ["blue", "red"];

  return (
    <main className="app">
      <header className="masthead">
        <div>
          <h1>GRIDLOCK</h1>
          <p className="eyebrow">Tactical arena sport</p>
        </div>
        <button
          className="help-button"
          onClick={() => setHelp(!help)}
          aria-label="How to play"
          aria-expanded={help}
        >
          ?
        </button>
      </header>
      {help && (
        <section className="how-to">
          <h2>How to play</h2>
          <p>
            {immediate
              ? "Select a character and tap a highlighted tile to act immediately. Each character can act once before you end your turn."
              : "Select a character and tap a highlighted tile to plan an order. Both teams act when you resolve the turn."}{" "}
            Straight and diagonal steps each cost one movement point.
          </p>
          <p>
            Brawlers and Runners engage by moving into opponents. Gunners choose
            movement or a tile-based shot.{" "}
            {immediate
              ? "A volley hits whoever is on the tile when you fire."
              : "A volley hits whoever is on the tile after movement."}{" "}
            Friendly fire is enabled.
          </p>
          <p>
            Defence is combat endurance. At zero Defence, a character is knocked out.
            Eliminate the opposing team to win. A double knockout is a draw.
          </p>
          <button onClick={() => setHelp(false)}>
            Return to the arena
          </button>
        </section>
      )}
      <div className="game-layout">
        <section className="battle-section" aria-label="Arena">
          <div className="battle-heading">
            <div>
              <h2>
                {battle.winner
                  ? "Match complete"
                  : resolving
                    ? "Live resolution"
                    : immediate
                      ? `${teamName(player)} to act`
                      : "Order planning"}
              </h2>
            </div>
            <div className="turn-counter">
              <span>{immediate ? "ROUND" : "TURN"}</span>
              <strong>{battle.turn.toString().padStart(2, "0")}</strong>
            </div>
          </div>
          <div className="team-bar" aria-label="Active characters by team">
            {teams.map((team) => (
              <div className={`team-score ${team}`} key={team}>
                <i className="team-shape" aria-hidden="true" />
                <span>{teamName(team)}</span>
                <b>{shown.units.filter((u) => u.player === team).length}</b>
              </div>
            ))}
          </div>
          <div className="map-frame">
            <div
              className="column-labels"
              style={{ gridTemplateColumns: `repeat(${battle.width}, 1fr)` }}
            >
              {Array.from({ length: battle.width }, (_, x) => (
                <span key={x}>{String.fromCharCode(65 + x)}</span>
              ))}
            </div>
            <div
              className={`board ${resolving ? "is-resolving" : ""}`}
              style={
                {
                  aspectRatio: `${battle.width}/${battle.height}`,
                  "--event-ms": `${eventMs}ms`,
                } as React.CSSProperties
              }
            >
              <div
                className="tiles"
                style={{ gridTemplateColumns: `repeat(${battle.width}, 1fr)` }}
              >
                {Array.from({ length: battle.width * battle.height }, (_, i) => {
                  const p = {
                    x: i % battle.width,
                    y: Math.floor(i / battle.width),
                  };
                  const u = shown.units.find((v) => v.x === p.x && v.y === p.y);
                  const obstacle = obstacles.has(key(p));
                  const isSelected =
                    selected && selected.x === p.x && selected.y === p.y;
                  return (
                    <button
                      key={i}
                      className={`tile ${(p.x + p.y) % 2 ? "alternate" : ""} ${obstacle ? "obstacle" : ""} ${legal.has(key(p)) ? `legal ${mode}` : ""} ${isSelected ? "selected" : ""}`}
                      disabled={resolving || !!battle.winner}
                      onClick={() => tap(p)}
                      aria-label={`${coordinate(p)}${obstacle ? ", industrial obstacle" : ""}${u ? `, ${teamName(u.player)} ${D[u.kind].name}, Defence ${u.defence}` : ""}${legal.has(key(p)) ? `, ${mode} available` : ""}`}
                      aria-pressed={!!isSelected}
                    >
                      {p.x === 0 && (
                        <span className="row-label">{p.y + 1}</span>
                      )}
                      {legal.has(key(p)) && <span className="legal-mark" />}
                    </button>
                  );
                })}
              </div>
              <svg
                className="orders-overlay"
                viewBox={`0 0 ${battle.width * 100} ${battle.height * 100}`}
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="path-arrow"
                    markerWidth="5"
                    markerHeight="5"
                    refX="3"
                    refY="2.5"
                    orient="auto"
                  >
                    <path d="M0 0 4 2.5 0 5" fill="var(--accent)" />
                  </marker>
                </defs>
                {!resolving &&
                  ownOrders.map(([id, o]) => {
                    const u = battle.units.find((v) => v.id === id)!;
                    const path =
                      o.type === "move"
                        ? (findPath(battle, u, o.target) ?? [])
                        : [];
                    return (
                      <g
                        key={id}
                        className={id === selectedId ? "chosen-path" : ""}
                      >
                        {o.type === "move" ? (
                          <>
                            <polyline
                              points={[u, ...path]
                                .map(
                                  (p) => `${p.x * 100 + 50},${p.y * 100 + 50}`,
                                )
                                .join(" ")}
                              markerEnd="url(#path-arrow)"
                            />
                            <circle
                              cx={o.target.x * 100 + 50}
                              cy={o.target.y * 100 + 50}
                              r="27"
                            />
                          </>
                        ) : (
                          <>
                            <path
                              className="volley-path"
                              d={`M${u.x * 100 + 50} ${u.y * 100 + 50} L${o.target.x * 100 + 50} ${o.target.y * 100 + 50}`}
                            />
                            <circle
                              className="target-ring"
                              cx={o.target.x * 100 + 50}
                              cy={o.target.y * 100 + 50}
                              r="30"
                            />
                            <path
                              d={`M${o.target.x * 100 + 50} ${o.target.y * 100 + 12}v76m-38-38h76`}
                            />
                          </>
                        )}
                      </g>
                    );
                  })}
                {frame?.event.kind === "shot" &&
                  actions.map((a, i) => (
                      <path
                        key={i}
                        className="shot-trace"
                        d={`M${a.from.x * 100 + 50} ${a.from.y * 100 + 50} L${a.to.x * 100 + 50} ${a.to.y * 100 + 50}`}
                      />
                    ))}
              </svg>
              <div className="characters" aria-hidden="true">
                {shown.units.map((u) => {
                  const clash =
                    frame?.event.kind === "engage"
                      ? actions.find((a) => a.unitId === u.id)
                      : undefined;
                  return (
                    <div
                      key={u.id}
                      className={`character ${u.player} ${selectedId === u.id ? "chosen" : ""} ${frame?.event.kind === "engage" && activeIds.has(u.id) ? "fighting" : ""}`}
                      style={
                        {
                          ...position(u),
                          "--clash-x": `${clash ? (clash.to.x - clash.from.x) * 25 : 0}%`,
                          "--clash-y": `${clash ? (clash.to.y - clash.from.y) * 25 : 0}%`,
                        } as React.CSSProperties
                      }
                    >
                      <div className="unit-token">
                        <Symbol kind={u.kind} />
                        <span className="defence">{u.defence}</span>
                        {orders[u.id] && u.player === player && (
                          <span className="order-dot" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {frame &&
                (frame.event.kind === "damage" ||
                  frame.event.kind === "knockout" ||
                  frame.event.kind === "engage") && (
                  <div className="effects" aria-hidden="true">
                    {actions.map((a, i) => (
                      <div
                        key={`${playback?.index}-${i}`}
                        className={`effect ${frame.event.kind}`}
                        style={position(a.to)}
                      >
                        {frame.event.kind === "damage" ? (
                          <span>−{a.amount}</span>
                        ) : frame.event.kind === "knockout" ? (
                          <span>KO</span>
                        ) : (
                          <span>✧</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
            </div>
          </div>
          <div className="map-legend"><i aria-hidden="true" /> Impassable obstacle</div>
          <div className="battle-status" role="status" aria-live="polite">
            <i className={resolving ? "pulse" : ""} />
            {battle.winner
              ? battle.winner === "draw"
                ? "Double knockout. Match drawn."
                : `${teamName(battle.winner)} wins the match.`
              : frame
                ? frame.event.message
                : hint}
          </div>
        </section>
        <aside className="command-section">
          <section className="command-panel" aria-label="Character orders">
            <div className="section-heading">
              <h2>Character orders</h2>
              <span>
                {resolving ? "RESOLVING" : immediate ? "ACTING" : "PLANNING"}
              </span>
            </div>
            {manual && !immediate && (
              <div
                className="segmented team-switch"
                aria-label="Team to control"
              >
                {(["blue", "red"] as Player[]).map((p) => (
                  <button
                    key={p}
                    disabled={resolving}
                    className={player === p ? "active" : ""}
                    onClick={() => {
                      setPlayer(p);
                      setSelectedId(null);
                      setMode("move");
                      setHint(
                        `${teamName(p)}: select a character to plan its orders.`,
                      );
                    }}
                  >
                    {teamName(p)}
                  </button>
                ))}
              </div>
            )}
            {selected ? (
              <>
                <div className="unit-summary">
                  <div className={`summary-symbol ${player}`}>
                    <Symbol kind={selected.kind} />
                  </div>
                  <div>
                    <h3>{D[selected.kind].name}</h3>
                    <p>
                      {D[selected.kind].category === "melee"
                        ? "Melee character"
                        : "Ranged character"}{" "}
                      · {coordinate(selected)}
                    </p>
                  </div>
                </div>
                <dl className="attributes">
                  {[
                    ["Movement", D[selected.kind].movement],
                    ["Range", D[selected.kind].range],
                    ["Attack", D[selected.kind].attack],
                    ["Defence", selected.defence],
                  ].map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {selected.kind === "gunner" && (
                  <div className="segmented">
                    <button
                      className={mode === "move" ? "active" : ""}
                      onClick={() => setMode("move")}
                    >
                      Move
                    </button>
                    <button
                      className={mode === "attack" ? "active" : ""}
                      onClick={() => setMode("attack")}
                    >
                      Volley
                    </button>
                  </div>
                )}
                {selected.kind === "gunner" &&
                  mode === "attack" &&
                  RULES.friendlyFire && (
                    <p className="subtle">
                      Volleys hit friendly characters too. Tap any highlighted
                      tile to target it; use the roster below to select another
                      character.
                    </p>
                  )}
                {!immediate && (
                  <div className="assigned-order">
                    <span>
                      {order
                        ? `${order.type === "move" ? "Move" : "Volley"} to ${coordinate(order.target)}`
                        : "Holding position"}
                    </span>
                    <button
                      disabled={!order}
                      onClick={() => {
                        setOrders((old) => {
                          const next = { ...old };
                          delete next[selected.id];
                          return next;
                        });
                        setHint("Order cancelled. Character will hold.");
                      }}
                    >
                      Cancel order
                    </button>
                  </div>
                )}
                <details className="coordinate-order">
                  <summary>Choose destination by coordinate</summary>
                  <p>
                    {immediate
                      ? "Larger touch targets for each action."
                      : "Use this for occupied friendly tiles or larger touch targets."}
                  </p>
                  <div>
                    {Array.from(
                      { length: battle.width * battle.height },
                      (_, i) => ({
                        x: i % battle.width,
                        y: Math.floor(i / battle.width),
                      }),
                    )
                      .filter((p) => legal.has(key(p)))
                      .map((p) => (
                        <button key={key(p)} onClick={() => assign(p)}>
                          {coordinate(p)}
                        </button>
                      ))}
                  </div>
                </details>
              </>
            ) : (
              <div className="empty-selection">
                <Symbol kind="brawler" />
                <h3>
                  {resolving
                    ? immediate
                      ? "Action in progress"
                      : "The orders are sealed"
                    : "Select a character"}
                </h3>
                <p>
                  {resolving
                    ? "You can change playback speed or skip ahead."
                    : immediate
                      ? "Select a ready character and tap a highlighted tile to act."
                      : "Select a character on the map to inspect its attributes and plan its next move."}
                </p>
              </div>
            )}
            <div className="roster" aria-label="Select a friendly character">
              {shown.units
                .filter((u) => u.player === player)
                .map((u) => (
                  <button
                    key={u.id}
                    disabled={resolving || !!battle.winner}
                    className={`${u.player} ${selectedId === u.id ? "active" : ""}`}
                    onClick={() => select(u)}
                    aria-label={`Select ${D[u.kind].name} at ${coordinate(u)}`}
                  >
                    <Symbol kind={u.kind} />
                    <span>{coordinate(u)}</span>
                    <small>
                      {immediate
                        ? acted.has(u.id)
                          ? "Acted"
                          : "Ready"
                        : orders[u.id]
                          ? "Ordered"
                          : "Hold"}
                    </small>
                  </button>
                ))}
            </div>
          </section>
          <details className="debug-panel">
            <summary>
              Match lab
            </summary>
            <div className="debug-content">
              <p className="debug-turn">
                {immediate ? "Round" : "Turn"} {battle.turn} ·{" "}
                {resolving
                  ? "Resolution"
                  : battle.winner
                    ? "Complete"
                    : immediate
                      ? `${teamName(player)} to act`
                      : "Planning"}
              </p>
              <label className="check">
                <input
                  type="checkbox"
                  checked={manual}
                  disabled={resolving}
                  onChange={(e) => {
                    setManual(e.target.checked);
                    if (immediate) restart();
                    setPlayer("blue");
                    setSelectedId(null);
                    setOrders({});
                  }}
                />
                Manual orders for both teams
              </label>
              <label>
                Turn style
                <select
                  value={immediate ? "alternating" : "simultaneous"}
                  disabled={resolving}
                  onChange={(e) => {
                    setImmediate(e.target.value === "alternating");
                    restart();
                  }}
                >
                  <option value="simultaneous">Simultaneous orders</option>
                  <option value="alternating">Alternating turns</option>
                </select>
              </label>
              <label>
                Animation speed
                <select
                  value={speed}
                  onChange={(e) =>
                    setSpeed(e.target.value as "normal" | "fast")
                  }
                >
                  <option value="normal">Normal</option>
                  <option value="fast">Fast</option>
                </select>
              </label>
              <p className="subtle">
                Changing turn style starts a fresh match.{" "}
                {immediate
                  ? "Changing opponent mode also starts a fresh match."
                  : "In manual mode, switch teams above to plan each side."}
              </p>
              <button className="restart" onClick={() => restart()}>
                Rematch
              </button>
              <div className="log-heading">
                <h3>Resolution journal</h3>
              </div>
              <div className="event-log" tabIndex={0}>
                {!log.length && <p>No turns resolved yet.</p>}
                {log.map((f, i) => (
                  <article key={i}>
                    <strong>
                      {f.event.kind === "turn-end"
                        ? f.event.message
                        : `${eventLabels[f.event.kind]} · turn ${f.turn}`}
                    </strong>
                    {f.event.kind !== "turn-end" && (
                      <p>
                        {f.event.actions
                          .map((a) => describeAction(f.event, a))
                          .join(" · ")}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          </details>
        </aside>
      </div>
      <footer className="turn-dock">
        <div className="dock-inner">
          <div className="order-count">
            <strong>
              {resolving
                ? "Resolving"
                : battle.winner
                  ? "Match complete"
                  : immediate
                    ? `${battle.units.filter((u) => u.player === player && !acted.has(u.id)).length} ready`
                    : `${ownOrders.length} / ${ownCount} ordered`}
            </strong>
            <span>
              {resolving
                ? immediate
                  ? "Playing actions"
                  : "Simultaneous resolution"
                : immediate
                  ? teamName(player)
                  : manual
                    ? `${teamName(player)} · manual`
                    : "The rest will hold"}
            </span>
          </div>
          {resolving ? (
            <div className="playback-controls">
              <button
                className="speed-button"
                aria-label={speed === "normal" ? "Switch to fast playback" : "Switch to normal playback"}
                onClick={() => setSpeed(speed === "normal" ? "fast" : "normal")}
              >
                {speed === "normal" ? "1×" : "3×"}
              </button>
              <button className="resolve-button" onClick={skip}>
                Skip to end
              </button>
            </div>
          ) : (
            <button
              className="resolve-button"
              onClick={battle.winner ? restart : immediate ? endTurn : resolve}
            >
              {battle.winner
                ? "Rematch"
                : immediate
                  ? "End turn"
                  : "Resolve turn"}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M3 12h16m-6-6 6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </button>
          )}
        </div>
      </footer>
    </main>
  );
}
