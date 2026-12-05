const glyphs = {
  A: [14, 17, 17, 31, 17, 17, 17],
  C: [14, 17, 16, 16, 16, 17, 14],
  E: [31, 16, 16, 30, 16, 16, 31],
  G: [14, 17, 16, 23, 17, 17, 15],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  T: [31, 4, 4, 4, 4, 4, 4],
  Y: [17, 17, 10, 4, 4, 4, 4],
};

const matrixWidth = 41;
const teamDot = (x: number, y: number) => `M${x + 0.5} ${y + 0.5}h.01`;
const unlitMatrix = Array.from({ length: matrixWidth * 7 }, (_, i) => teamDot(i % matrixWidth, Math.floor(i / matrixWidth))).join("");

function teamMatrix(name: string, start: number) {
  return Array.from(name as Iterable<keyof typeof glyphs>, (letter, i) =>
    glyphs[letter].flatMap((row, y) =>
      Array.from({ length: 5 }, (_, x) => row & (16 >> x) ? teamDot(start + i * 6 + x, y) : ""),
    ).join(""),
  ).join("");
}

const teamLamps = { cyan: teamMatrix("CYAN", 18), magenta: teamMatrix("MAGENTA", 0) };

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
  return (
    <svg className="score-digits" viewBox="0 0 35 26">
      {Array.from(String(count).padStart(2, " "), (digit, i) => {
        const lit = digit === " " ? "" : digits[Number(digit)];
        return (
          <g key={i} transform={`translate(${i * 19} 0)`}>
            {Object.entries(segments).map(([segment, path]) =>
              <path key={segment} className={lit.includes(segment) ? "led-on" : "led-off"} d={path} />,
            )}
          </g>
        );
      })}
    </svg>
  );
}

function TeamMatrix({ team }: { team: keyof typeof teamLamps }) {
  return (
    <svg className="score-matrix" viewBox={`0 0 ${matrixWidth} 7`} fill="none" strokeWidth=".82" strokeLinecap="round">
      <path d={unlitMatrix} stroke="#746676" opacity=".19" />
      <path d={teamLamps[team]} stroke="currentColor" className="led-on" />
    </svg>
  );
}

export function MatchScoreboard({ cyan, magenta }: { cyan: number; magenta: number }) {
  return (
    <h1 className="match-scoreboard" aria-label={`Fighters on the board. Cyan ${cyan}, Magenta ${magenta}.`}>
      <span className="score-team blue" aria-hidden="true"><TeamMatrix team="cyan" /><ScoreDigits count={cyan} /></span>
      <span className="score-divider" aria-hidden="true" />
      <span className="score-team red" aria-hidden="true"><ScoreDigits count={magenta} /><TeamMatrix team="magenta" /></span>
    </h1>
  );
}
