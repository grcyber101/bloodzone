import { brandLogo, brandLogoSize } from "../brand";
import { useCallback, useEffect, useRef } from "react";
import { audioPreference, MatchAudio, readAudioSettings } from "../pixi/matchAudio";
import { progressionStorageKey } from "../progressionStorageKey";
import { Spaceport, Traffic } from "./Spaceport";
import type { VocalCue } from "./vocalisations";

export type ChannelCue = (sound: "switch" | "card" | "deploy" | "start" | "cut" | "recruit" | VocalCue, delay?: number) => void;

// One effects-only bus for the broadcast scenes. Never start arena ambience.
export function useChannelAudio(enabled: boolean, playtest: boolean) {
  const bus = useRef<MatchAudio>(null);
  useEffect(() => {
    if (!enabled) return;
    const audio = new MatchAudio(undefined, false);
    bus.current = audio;
    const visibility = () => audio.setHidden(document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      audio.dispose();
      bus.current = null;
    };
  }, [enabled]);
  return useCallback<ChannelCue>((sound, delay) => {
    const audio = bus.current;
    if (!audio) return;
    if (sound === "cut") return audio.clearEffects();
    try {
      audio.configure(readAudioSettings(localStorage.getItem(progressionStorageKey(audioPreference, playtest))));
    } catch { return; }
    audio.unlock();
    audio.play(sound, delay);
  }, [playtest]);
}

export function Stadium({ menu = false, road = false, backstage = false }: { menu?: boolean; road?: boolean; backstage?: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = stage.current!;
    const scene = host.parentElement!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let dispose: (() => void) | undefined;
    let revision = 0;
    const sync = () => {
      scene.classList.toggle("channel-paused", document.hidden);
      const current = ++revision;
      dispose?.();
      dispose = undefined;
      if (document.hidden || motion.matches || (!menu && !road)) return;
      void import("../pixi/stadiumLights").then(async ({ lightStadium }) => {
        if (current !== revision) return;
        const stop = await lightStadium(host);
        if (current === revision) dispose = stop;
        else stop();
      }).catch(() => { /* Practical lights and controls still work without WebGL. */ });
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      revision++;
      dispose?.();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [menu, road]);
  return <div ref={stage} className="stadium" aria-hidden="true">
    {menu ? <Spaceport /> : backstage ? <>
      <div className="bay-lift">{["left", "right"].map(side => <div key={side}>
        <i><b /></i>
      </div>)}</div>
      <div className="bay-marquee"><span>Rent a halo • Sin on credit</span><span>New face • Same debt</span></div>
    </> : <>
      {road && <Traffic />}
      <div className="rig"><i /><i /></div>
      <div className="flood" /><div className="flood right" />
    </>}
  </div>;
}

export function ChannelTitle({ draft = false, road = false }: { draft?: boolean; road?: boolean }) {
  return <div className="channel-title">
    <h1>
      <img src={brandLogo} {...brandLogoSize} alt="BLOODZONE" fetchPriority="high" />
      <span>{road || draft ? "Qualifying" : "Prime Time. No Mercy."}</span>
    </h1>
    <span className="channel-bug" role="img" aria-label="BLOODZONE LIVE"><b>LIVE</b></span>
  </div>;
}

export function ChannelWipe({ opening, onDone }: { opening: boolean; onDone: () => void }) {
  const completion = useRef(onDone);
  const finished = useRef(false);
  useEffect(() => { completion.current = onDone; }, [onDone]);
  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    completion.current();
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(finish, 500);
    return () => window.clearTimeout(timer);
  }, [finish]);
  return <div aria-hidden="true" className={`channel-wipe ${opening ? "uncover" : "cover"}`}
    onAnimationEnd={(event) => { if (event.target === event.currentTarget) finish(); }}>
    <img src={brandLogo} {...brandLogoSize} alt="" />
  </div>;
}
