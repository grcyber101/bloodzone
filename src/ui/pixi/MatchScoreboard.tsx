import "./liveArenaHud.css";
import type { Battle, MatchWinner, Player } from "../../engine/types";

const segments = {
  a: "M3 1h10l1.6 1.5L13 4H3L1.4 2.5Z",
  b: "M13 5l1.7-1.6L16 5v6.2l-1.5 1.5-1.5-1.5Z",
  c: "M13 15l1.5-1.5L16 15v6.2l-1.3 1.6-1.7-1.6Z",
  d: "M3 22h10l1.6 1.5L13 25H3l-1.6-1.5Z",
  e: "M0 15l1.5-1.5L3 15v6.2l-1.7 1.6L0 21.2Z",
  f: "M0 5l1.3-1.6L3 5v6.2l-1.5 1.5L0 11.2Z",
  g: "M3.5 11.5h9l1.5 1.5-1.5 1.5h-9L2 13Z",
};
const digits = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];

function ScoreDigits({ count }: { count: number }) {
  const value = String(count);
  return (
    <svg className="score-digits" viewBox={`0 0 ${value.length * 19 - 3} 26`}>
      {Array.from(value, (digit, i) => {
        const lit = digits[Number(digit)];
        return (
          <g key={i} transform={`translate(${i * 19} 0)`}>
            {Object.entries(segments).map(([segment, path]) => {
              const on = lit.includes(segment);
              return <path key={segment} className={on ? "led-on" : "led-off"} d={path}
                transform={digit === "1" && on ? "translate(-6.5 0)" : undefined} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}

function ScoreSparks() {
  return (
    <svg className="score-sparks" viewBox="0 0 56 34" fill="none" strokeLinecap="round" aria-hidden="true">
      <path className="score-spark-arc" d="M25 14l-4-5-3 3-5-6m17 7 3-5 4 1 3-6M25 18l-5 4-3-1-7 6m19-9 5 3 4-1 5 7" />
      <path className="score-spark-tail" d="m19 8-4-5m10 6-1-4m9 5 3-5m5 12 8-3M16 15l-7-2m10 8-6 4m11 0-2 4m10-5 3 5m5-7 6 5" />
      <path className="score-spark-ember" d="M28 17h.1M11 9h.1M5 22h.1M23 31h.1M45 6h.1M48 26h.1M52 13h.1" />
    </svg>
  );
}

function ScoreTeam({ team, count, warnLastFighter, winner, knockout }: {
  team: Player;
  knockout?: boolean;
  count: number;
  warnLastFighter: boolean;
  winner: MatchWinner | null;
}) {
  const cyan = team === "blue";
  const state = count === 0 && winner === "draw" ? "draw"
    : count === 0 && winner && winner !== team ? "eliminated"
    : warnLastFighter && count === 1 ? "danger" : "normal";
  const name = <span className="score-team-name">{cyan ? "Cyan" : "Magenta"}</span>;
  return (
    <span className={`score-team ${team}`} data-led-state={state} aria-hidden="true">
      {cyan && name}
      <span key={count} className="score-window" data-knockout={knockout || undefined}>
        <ScoreDigits count={count} />
        {state === "eliminated" && <ScoreSparks />}
      </span>
      {!cyan && name}
    </span>
  );
}

export function MatchScoreboard({ cyan, magenta, phase, winner, openingHandover, knockoutTeams }: {
  cyan: number;
  magenta: number;
  phase: Battle["phase"];
  winner: MatchWinner | null;
  openingHandover?: boolean;
  knockoutTeams?: readonly Player[];
}) {
  const warnLastFighter = phase === "combat" && !winner && !openingHandover;
  return (
    <h1 className="match-scoreboard" aria-label={`Fighters on the board. Cyan ${cyan}, Magenta ${magenta}.`}>
      <ScoreTeam team="blue" count={cyan} warnLastFighter={warnLastFighter} winner={winner} knockout={knockoutTeams?.includes("blue")} />
      <span className="score-divider" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}assets/branding/bloodzone-logo.png`} alt="" />
      </span>
      <ScoreTeam team="red" count={magenta} warnLastFighter={warnLastFighter} winner={winner} knockout={knockoutTeams?.includes("red")} />
    </h1>
  );
}
