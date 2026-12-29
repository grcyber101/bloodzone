import { useId, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { emblemOf, identityColour, type TeamIdentity } from "../../engine/professionalTeam";
import type { Stake } from "../../engine/competition";
import { brandLogo } from "../brand";
import { useScene } from "../SceneReady";
import { scenePaused } from "../sceneVisibility";
import { EmblemImage } from "../emblems/EmblemImage";
import { createEmblemRenderer } from "../emblems/renderEmblem";
import { TeamEmblem } from "../teams/FranchiseIdentity";
import { inkMatrix } from "../teams/franchiseInk";
import { TradePackIcon } from "../teams/TradePackIcon";
import { playCollision, type CollisionAudio, type Finish } from "./collision";
import "./matchup.css";

export type Challenger = TeamIdentity & { coach?: string };
export type Playback = { play: (reduced: boolean, silent: boolean, audio?: CollisionAudio) => void; stop: () => void };
type Props = {
  upper: Challenger; lower: Challenger; stake: Stake;
  onComplete: (reason: Finish) => void; onReady: (ready: boolean) => void;
  live?: boolean;
  onFailure?: () => void;
  ref: Ref<Playback>;
};
const art = import.meta.env.BASE_URL + "assets/ca7/";

function Lettering({ text, coach = false }: { text: string; coach?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = box.current!;
    const type = node.firstElementChild as HTMLElement;
    function fit() {
      // Keep whole words together unless even the minimum size cannot fit.
      type.style.fontSize = "12px";
      type.style.overflowWrap = "normal";
      if (type.scrollWidth > node.clientWidth) type.style.overflowWrap = "anywhere";
      let low = 6, high = Math.floor(node.clientHeight * (coach ? .85 : 1));
      while (low < high) {
        const size = Math.ceil((low + high) / 2);
        type.style.fontSize = size + "px";
        if (type.scrollWidth > type.clientWidth + 1 || type.offsetHeight > node.clientHeight - 3) high = size - 1;
        else low = size;
      }
      type.style.fontSize = low + "px";
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, coach]);
  return <div ref={box} className={coach ? "collision-coach" : "collision-name"}><span dir="auto">{text}</span></div>;
}

export function CollisionSide({ team, side, renderer, ready, onFailure }: {
  onFailure?: () => void;
  team: Challenger; side: "upper" | "lower"; renderer: ReturnType<typeof createEmblemRenderer>; ready?: (ok: boolean) => void;
}) {
  const id = useId();
  const primary = identityColour(team, "primary")!.hex;
  const secondary = identityColour(team, "secondary")!.hex;
  return <div className={"collision-side " + side}>
    <svg width="0" height="0" aria-hidden="true"><defs>
      <filter id={id} colorInterpolationFilters="sRGB">
        <feColorMatrix values={inkMatrix(primary, secondary)} />
      </filter>
    </defs></svg>
    <div className="territory"><img style={{ filter: "url(#" + id + ")" }} src={art+"franchise-ink.webp"} alt="" /></div>
    <div className="collision-mark" style={{color:primary}}>
      {team.emblemId === "custom"
        ? <EmblemImage value={emblemOf(team)} renderer={renderer} size={640} fitInk onReady={ready} onError={onFailure} />
        : <TeamEmblem emblemId={team.emblemId} />}
    </div>
    <div className="collision-copy">
      <Lettering text={team.name} />
      <Lettering text={team.coach ? "Coach · " + team.coach : "Coach"} coach />
    </div>
  </div>;
}

export function MatchupBroadcast({ upper, lower, stake, ref, onReady, onComplete, onFailure, live }: Props) {
  const root = useRef<HTMLElement>(null);
  const run = useRef<ReturnType<typeof playCollision> | undefined>(undefined);
  const [renderer] = useState(createEmblemRenderer);
  const [top, setTop] = useState(false);
  const [bottom, setBottom] = useState(false);
  const { standby, failed } = useScene("matchup");
  const ready = !standby && (top || upper.emblemId !== "custom") && (bottom || lower.emblemId !== "custom");
  useLayoutEffect(() => {
    if (failed) onFailure?.();
    onReady(ready);
    return () => { run.current?.dispose(); onReady(false); };
  }, [ready, failed, onFailure, onReady, upper, lower, stake]);
  useImperativeHandle(ref, () => ({
    play(reduced, silent, audio) {
      if (!ready || scenePaused()) return;
      run.current?.dispose();
      if (live) root.current!.focus({ preventScroll: true });
      run.current = playCollision(root.current!, reduced, silent, onComplete, audio);
    },
    stop() { run.current?.dispose(); },
  }));
  if (standby) return standby;
  return <main ref={root} className="channel collision" data-live={live} data-ready={ready} tabIndex={0}
    aria-label="Matchup broadcast" onClick={() => run.current?.skip()}
    onKeyDown={e => {
      if (["Escape"," ","Enter"].includes(e.key)) { e.preventDefault(); run.current?.skip(); }
    }}>
    <div className="collision-stage">
      <div className="collision-stadium" />
      <CollisionSide team={upper} side="upper" renderer={renderer} onFailure={onFailure} ready={setTop} />
      <CollisionSide team={lower} side="lower" renderer={renderer} onFailure={onFailure} ready={setBottom} />
      <div className="collision-brand">
        <img src={brandLogo} alt="Bloodzone" />
        <div>{stake ? <>Skirmish <TradePackIcon /> {stake} Trade Pack{stake === 1 ? "" : "s"}</> : "Scrim"}</div>
      </div>
      <div className="collision-impact">
        <img className="collision-burst" src={art+"draft/draftBurst.webp"} alt="" />
        <img className="collision-vs" src={art+"arena/impact.webp"} alt="VS" />
      </div>
    </div>
  </main>;
}
