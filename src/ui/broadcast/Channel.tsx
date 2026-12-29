import { observeVisibility, scenePaused } from "../sceneVisibility";
import { brandLogo, brandLogoSize } from "../brand";
import { useCallback, useEffect, useRef } from "react";
import { audioPreference, MatchAudio, readAudioSettings } from "../pixi/matchAudio";
import { progressionStorageKey } from "../progressionStorageKey";
import { Spaceport, Traffic } from "./Spaceport";
import type { Arrangement } from "../pixi/broadcastScore";
import type { VocalCue } from "./vocalisations";

export type ChannelCue = (sound: "foil" | "switch" | "card" | "deploy" | "start" | "cut" | "recruit" | "draft-complete" | "registered" | "signed" | "qualified" | "eliminated" | "franchise" | "arm" | VocalCue, delay?: number) => void;

// One bus for the broadcast scenes. Never start arena ambience.
export function useChannelAudio(enabled: boolean, playtest: boolean, score?: Arrangement) {
  const bus = useRef<MatchAudio>(null);
  useEffect(() => {
    if (!enabled) return;
    const audio = new MatchAudio(undefined, false);
    const start=()=>{
      try {
        audio.configure(readAudioSettings(localStorage.getItem(progressionStorageKey(audioPreference, playtest))));
        audio.unlock();
      } catch { /* storage unavailable */ }
    };
    document.addEventListener("pointerdown",start,{once:true});
    document.addEventListener("keydown",start,{once:true});
    bus.current = audio;
    const visibility = () => audio.setHidden(scenePaused());
    visibility();
    const unsubscribe = observeVisibility(visibility);
    return () => {
      unsubscribe();
      document.removeEventListener("pointerdown",start);
      document.removeEventListener("keydown",start);
      audio.dispose();
      bus.current = null;
    };
  }, [enabled,playtest]);
  useEffect(()=>bus.current?.setScore(score),[score,enabled,playtest]);
  return useCallback<ChannelCue>((sound, delay) => {
    const audio = bus.current;
    if (!audio) return;
    if (sound === "cut") return audio.clearEffects();
    try {
      audio.configure(readAudioSettings(localStorage.getItem(progressionStorageKey(audioPreference, playtest))));
    } catch { return; }
    audio.unlock();
    if (sound !== "arm") audio.play(sound, delay);
  }, [playtest]);
}

export function Stadium({ menu = false, road = false, backstage }: {
  menu?: boolean; road?: boolean; backstage?: "idle" | "offer" | "pick" | "complete";
}) {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = stage.current!;
    const scene = host.parentElement!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let dispose: (() => void) | undefined;
    let revision = 0;
    const sync = () => {
      scene.classList.toggle("channel-paused", scenePaused());
      const current = ++revision;
      dispose?.();
      dispose = undefined;
      if (scenePaused() || motion.matches || (!menu && !road)) return;
      void import("../pixi/stadiumLights").then(async ({ lightStadium }) => {
        if (current !== revision) return;
        const stop = await lightStadium(host);
        if (current === revision) dispose = stop;
        else stop();
      }).catch(() => { /* Practical lights and controls still work without WebGL. */ });
    };
    sync();
    const unsubscribe = observeVisibility(sync);
    motion.addEventListener("change", sync);
    return () => {
      revision++;
      dispose?.();
      unsubscribe();
      motion.removeEventListener("change", sync);
    };
  }, [menu, road]);
  return <div ref={stage} className="stadium" aria-hidden="true">
    {menu ? <Spaceport /> : backstage ? <>
      <div className="bay-lights" />
      <div className="bay-steam" />
      <div className="bay-rig" data-cue={backstage}>
        <div className="bay-tower"><i /><i /><i /></div>
        <div className="bay-tower"><i /><i /><i /></div>
      </div>
    </> : road ? <Traffic /> : <>
      <div className="rig"><i /><i /></div>
      <div className="flood" /><div className="flood right" />
    </>}
  </div>;
}

export function ChannelTitle({ draft = false, road = false, qualified = false, eliminated = false }: { draft?: boolean; road?: boolean; qualified?: boolean; eliminated?: boolean }) {
  return <div className="channel-title">
    <h1>
      <img src={brandLogo} {...brandLogoSize} alt="BLOODZONE" fetchPriority="high" />
      <span>{eliminated ? "Eliminated!" : qualified ? "Qualified!" : road || draft ? "Qualifying" : "Prime Time. No Mercy."}</span>
    </h1>
    <span className="channel-bug" role="img" aria-label="BLOODZONE LIVE"><b>LIVE</b></span>
  </div>;
}
