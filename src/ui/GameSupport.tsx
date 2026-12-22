import { HowToPlay } from "./HowToPlay";
import { MatchPreferenceControls, useMatchPreferences } from "./matchPreferences";
import { useMatchAudio } from "./pixi/useMatchAudio";
import { FranchiseFrame } from "./teams/FranchiseIdentity";
import "./teams/franchise.css";

export function GameSupport({ screen, playtest, onMenu }: { screen: "help" | "settings"; playtest: boolean; onMenu: () => void }) {
  return <FranchiseFrame utility title={screen === "help" ? "How to Play" : "Settings"} onMenu={onMenu}>
    {screen === "help" ? <HowToPlay /> : <Settings playtest={playtest} />}
  </FranchiseFrame>;
}

function Settings({ playtest }: { playtest: boolean }) {
  const preferences = useMatchPreferences(playtest);
  const audio = useMatchAudio(false, playtest);
  return <div className="debug-content"><MatchPreferenceControls preferences={preferences} audio={audio} /></div>;
}
