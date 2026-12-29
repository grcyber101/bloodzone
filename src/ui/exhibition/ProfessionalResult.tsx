import { useEffect, useRef, useState, type ReactNode } from "react";
import { exhibitionResult } from "../../engine/exhibition";
import type { MatchWinner } from "../../engine/types";
import { brandLogo } from "../brand";
import { CollisionSide, type Challenger } from "../broadcast/MatchupBroadcast";
import { createEmblemRenderer } from "../emblems/renderEmblem";
import { useScene } from "../SceneReady";
import { TradePackIcon } from "../teams/TradePackIcon";

// Static closing frame of the same programme. No intro timeline, audio or skip handler.
export function ProfessionalResult({ home, away, winner, mode, packs, effect, children }: {
  home?: Challenger;
  away?: Challenger;
  winner: MatchWinner;
  mode: string;
  packs: boolean;
  effect: ReactNode;
  children: ReactNode;
}) {
  const [renderer] = useState(createEmblemRenderer);
  const title = useRef<HTMLHeadingElement>(null);
  const { standby, failed } = useScene("matchup");
  // Missing decorative art must never block acknowledgement or save recovery.
  const preparing = !!standby && !failed;
  useEffect(() => { if (!preparing) title.current?.focus({ preventScroll: true }); }, [preparing]);
  if (preparing) return standby;
  return <main className="channel bz-ui pro-result" aria-label="Match result">
    <div className="collision-stadium" />
    <div className="result-content">
      <div className="result-poster" data-pair={!!home && !!away}>
        {home && <CollisionSide team={home} side="upper" renderer={renderer} />}
        {away && <CollisionSide team={away} side="lower" renderer={renderer} />}
        <div className="collision-brand">
          <img src={brandLogo} alt="Bloodzone" />
          <div>{mode}</div>
        </div>
        <div className="exhibition-options result-outcome" data-winner={winner}>
          <h2 ref={title} tabIndex={-1}>{exhibitionResult(winner)}</h2>
        </div>
      </div>
      <footer className="result-dock">
        {effect && <p className="result-effect" role="status">{packs && <TradePackIcon />}{effect}</p>}
        {children}
      </footer>
    </div>
  </main>;
}
