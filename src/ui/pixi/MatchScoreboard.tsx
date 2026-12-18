import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { EmblemImage } from "../emblems/EmblemImage";
import { validEmblem } from "../../engine/emblem";
import { identityColour, emblemOf, type CustomIdentity, type TeamIdentity } from "../../engine/professionalTeam";
import { TeamEmblem } from "../teams/FranchiseIdentity";
import { brandLogo } from "../brand";
import "./liveArenaHud.css";
import type { Battle, MatchWinner, Player } from "../../engine/types";

function ScoreSparks() {
  return (
    <svg className="score-sparks" viewBox="0 0 56 34" fill="none" strokeLinecap="round" aria-hidden="true">
      <path className="score-spark-arc" d="M25 14l-4-5-3 3-5-6m17 7 3-5 4 1 3-6M25 18l-5 4-3-1-7 6m19-9 5 3 4-1 5 7" />
      <path className="score-spark-tail" d="m19 8-4-5m10 6-1-4m9 5 3-5m5 12 8-3M16 15l-7-2m10 8-6 4m11 0-2 4m10-5 3 5m5-7 6 5" />
      <path className="score-spark-ember" d="M28 17h.1M11 9h.1M5 22h.1M23 31h.1M45 6h.1M48 26h.1M52 13h.1" />
    </svg>
  );
}

export type HeaderIdentity = Partial<TeamIdentity> & { coach?: string; role?: string; abbreviation?: string };
export type HeaderSide = HeaderIdentity & {
  count: number;
  state?: "normal" | "danger" | "eliminated" | "draw";
  knockout?: boolean;
};

const art = import.meta.env.BASE_URL + "assets/ca7/arena/";
const title = (side: HeaderIdentity, fallback: string) => side.name?.trim() || side.abbreviation || fallback;

// Measure the rendered typeface again after font loading and container changes.
function Lettering({ value, single = false }: { value: string; single?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = ref.current!;
    const text = box.firstElementChild as HTMLElement;
    function fit() {
      if (!box.clientWidth) return;
      const { clientHeight: height } = box;
      const width = box.clientWidth - 2 * parseFloat(getComputedStyle(box).paddingLeft);
      const chars = Array.from(value);
      text.style.removeProperty("--fit");
      text.textContent = value;
      text.style.fontSize = height * (single ? .94 : .88) + "px";
      if (!single && (value.includes(" ") || chars.length > 8)) {
        const mid = Math.ceil(chars.length / 2);
        const gap = chars.reduce((best, c, i) => c === " " && Math.abs(mid - i) < Math.abs(mid - best) ? i : best, 0);
        const split = gap && Math.abs(mid - gap) <= chars.length / 4 ? gap : mid;
        text.textContent = chars.slice(0, split).join("") + "\n" + chars.slice(split).join("").trimStart();
        text.style.fontSize = height * .56 + "px";
      }
      // Reduce type size before allowing any substantial horizontal compression.
      const ratio = width / text.offsetWidth;
      if (ratio < .86) {
        const size = parseFloat(text.style.fontSize);
        text.style.fontSize = Math.min(size, Math.max(10, size * ratio / .86)) + "px";
      }
      const scale = Math.min(1, width / text.offsetWidth);
      text.style.setProperty("--fit", String(scale));
    }
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    document.fonts.addEventListener("loadingdone", fit);
    fit();
    return () => { observer.disconnect(); document.fonts.removeEventListener("loadingdone", fit); };
  }, [value, single]);
  return <span ref={ref} className={single ? "match-caption" : "match-name"} title={value}><span>{value}</span></span>;
}

function ScoreTeam({ side, left }: { side: HeaderSide; left: boolean }) {
  const name = title(side, left ? "Cyan" : "Magenta");
  const mark = side.emblemId === "custom" && emblemOf(side as CustomIdentity);
  const colour = identityColour(side, "primary")?.hex ?? (left ? "#00c6bf" : "#ff2656");
  const accent = identityColour(side, "secondary")?.hex ?? "#fff1d0";
  return (
    <span className={`score-team ${left ? "blue" : "red"}`} data-led-state={side.state ?? "normal"}
      aria-hidden="true" style={{ "--team": colour, "--trim": accent } as CSSProperties}>
      <span className="match-club">
        {mark && validEmblem(mark) ? <span className="match-insignia"><EmblemImage value={mark} size={144} /></span>
          : side.emblemId && !mark ? <span className="match-insignia"><TeamEmblem emblemId={side.emblemId} /></span>
          : <span className="match-guest" style={{ backgroundImage: `url(${art}${left ? "viper" : "reaper"}.webp)` }} />}
        <Lettering value={name} />
        <Lettering single value={side.coach ? (side.coach.length <= 9 ? `Coach: ${side.coach}` : side.coach) : side.role || "Coach"} />
      </span>
      <span key={side.count} className="score-window" data-double={side.count >= 10 || undefined} data-knockout={side.knockout || undefined}>
        <span className="score-digits"><span className="led-on">{side.count}</span></span>
        {side.state === "eliminated" && <ScoreSparks />}
      </span>
    </span>
  );
}

// Also accepts unsaved registration data. No match or storage access.
export function MatchHeader({ left, right, competition }: { left: HeaderSide; right: HeaderSide; competition: string }) {
  const names = [title(left, "Cyan"), title(right, "Magenta")];
  const coaches = [left, right].map((side, i) => side.coach && names[i] + " coached by " + side.coach).filter(Boolean);
  return <h1 className="match-scoreboard" aria-label={`Fighters on the board. ${names[0]} ${left.count}, ${names[1]} ${right.count}. ${competition}. ${coaches.join(". ")}`}>
    <ScoreTeam side={left} left />
    <span className="score-divider" aria-hidden="true">
      <img src={brandLogo} alt="" />
      <img src={art + "impact.webp"} alt="" />
      <Lettering single value={competition} />
    </span>
    <ScoreTeam side={right} left={false} />
  </h1>;
}

export function MatchScoreboard({ cyan, magenta, phase, winner, openingHandover, knockoutTeams,
  home, away, competition = "Match Lab" }: {
  cyan: number; magenta: number; phase: Battle["phase"]; winner: MatchWinner | null;
  openingHandover?: boolean; knockoutTeams?: readonly Player[];
  home?: HeaderIdentity; away?: HeaderIdentity; competition?: string;
}) {
  function side(team: Player, count: number, identity?: HeaderIdentity): HeaderSide {
    const state = count === 0 && winner === "draw" ? "draw"
      : count === 0 && winner && winner !== team ? "eliminated"
      : phase === "combat" && !openingHandover && count === 1 ? "danger" : "normal";
    return { ...identity, count, state, knockout: knockoutTeams?.includes(team) };
  }
  return <MatchHeader left={side("blue", cyan, home)} right={side("red", magenta, away)} competition={competition} />;
}
