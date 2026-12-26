import { useRef, useState } from "react";
import { franchises, type FranchiseIdentity } from "../../engine/franchises";
import { tiers, type Tier } from "../../engine/competition";
import { examples } from "../emblems/examples";
import { MatchupBroadcast, type Challenger, type Playback } from "../broadcast/MatchupBroadcast";
import "./matchupLab.css";

const teams: Challenger[] = franchises.map(({ name, coach, logo }: FranchiseIdentity) =>
  ({ name, coach, ...logo, emblemId: "custom" }));
const heavy = franchises.findIndex(t => t.id === "heavy-industry");
const neon = franchises.findIndex(t => t.id === "neon-saints");
const custom = teams.length;
teams.push(
  { name: "Star Wolves", coach: "Lab Coach", emblemId: "custom", ...examples[1] },
  { name: "Orbital Guard", coach: "Lab Coach", emblemId: "custom", ...examples[2], primary:"orange", secondary:"navy" },
  { name: "星雲 Worldwide War Machines", coach: "Alexandria Nightshade", emblemId: "custom", ...examples[7] },
  { name: "Württemberg Wanderers", coach: "Maximiliano Vázquez", emblemId:"crown", primary:"violet", secondary:"ivory" },
);
const presets = [
  ["Contrast", heavy, neon], ["Same colours", heavy, custom + 1],
  ["Long names", custom + 2, custom + 3], ["Complex logos", custom, custom + 2],
  ["Scrim", neon, heavy],
] as const;

export default function MatchupLab() {
  const [pair, choose] = useState([heavy, neon]);
  const [skirmish, wager] = useState(true);
  const [packs, stake] = useState<Tier>(2);
  const [reduced, reduce] = useState(false);
  const [silent, mute] = useState(false);
  const [ready, prepared] = useState(false);
  const [status, report] = useState("Static");
  const player = useRef<Playback>(null);
  const lab = useRef<HTMLDivElement>(null);
  function still() {
    player.current?.stop();
    report("Static");
  }
  return <div className="matchup-lab" ref={lab}>
    <div className="matchup-monitor">
      <MatchupBroadcast key={pair.join("-")} upper={teams[pair[0]]} lower={teams[pair[1]]}
        stake={skirmish ? packs : 0} ref={player} onReady={prepared} onComplete={report} />
    </div>
    <aside onChangeCapture={still}>
      <h1>Matchup Lab</h1>
      <div role="status">{ready ? status : "Preparing artwork"}</div>
      <div className="lab-row">
        <button disabled={!ready} onClick={() => {
          lab.current!.scrollTop = 0;
          lab.current!.querySelector<HTMLElement>(".collision")?.focus({ preventScroll: true });
          report("Playing");
          player.current?.play(reduced, silent);
        }}>Replay</button>
        <button onClick={() => { still(); lab.current!.scrollTop = 0; }}>Static</button>
        <button onClick={() => { still(); choose([pair[1], pair[0]]); }}>Swap</button>
      </div>
      {["Upper","Lower"].map((label, i) => <label key={label}>{label}
        <select value={pair[i]} onChange={e => choose(pair.map((v, j) => i === j ? Number(e.target.value) : v))}>
          {teams.map((t, j) => <option key={j} value={j}>{j >= custom ? "Test · " : ""}{t.name}</option>)}
        </select>
      </label>)}
      <label>Mode<select value={skirmish ? "Skirmish" : "Scrim"} onChange={e => wager(e.target.value === "Skirmish")}>
        <option>Scrim</option><option>Skirmish</option>
      </select></label>
      {skirmish && <label>Stake<select value={packs} onChange={e => stake(Number(e.target.value) as Tier)}>
        {tiers.map(n => <option value={n} key={n}>{n} Trade Pack{n === 1 ? "" : "s"}</option>)}
      </select></label>}
      <label>Reduced motion<input type="checkbox" checked={reduced} onChange={e => reduce(e.target.checked)} /></label>
      <label>Mute preview<input type="checkbox" checked={silent} onChange={e => mute(e.target.checked)} /></label>
      <h2>Test pairings</h2>
      <div className="lab-row">{presets.map(([label, a, b]) =>
        <button key={label} onClick={() => { still(); choose([a,b]); wager(label !== "Scrim"); stake(2); }}>{label}</button>)}</div>
      <a href={import.meta.env.BASE_URL}>Main Menu</a>
    </aside>
  </div>;
}
