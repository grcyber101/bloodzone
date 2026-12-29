import { observeVisibility, scenePaused } from "../sceneVisibility";
import { useEffect, useRef, useState } from "react";
import { audioDefaults, audioPreference, MatchAudio, readAudioSettings, type Sound } from "./matchAudio";
import type { CombatCue } from "./combatCues";
import { progressionStorageKey } from "../progressionStorageKey";

export function useMatchAudio(enabled: boolean, playtest = false, isolated = false, rehearsalMute = false) {
  const key = progressionStorageKey(audioPreference, playtest);
  const [settings, setSettings] = useState(() => {
    if (isolated && !enabled) return audioDefaults;
    try { return readAudioSettings(localStorage.getItem(key)); }
    catch { return audioDefaults; }
  });
  const manager = useRef<MatchAudio>(null);
  useEffect(() => {
    if (!enabled) return;
    const audio = new MatchAudio(undefined,!isolated,isolated ? undefined : "arena");
    manager.current = audio;
    const unlock = () => audio.unlock();
    const visibility = () => audio.setHidden(scenePaused());
    visibility();
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("pointerup", unlock, true);
    document.addEventListener("keydown", unlock, true);
    document.addEventListener("click", unlock, true);
    const unsubscribe = observeVisibility(visibility);
    return () => {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("pointerup", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      document.removeEventListener("click", unlock, true);
      unsubscribe();
      audio.dispose();
      manager.current = null;
    };
  }, [enabled,isolated]);
  useEffect(() => {
    manager.current?.configure(rehearsalMute ? {...settings,muted:true} : settings);
    if (isolated) return;
    try { localStorage.setItem(key, JSON.stringify(settings)); } catch { /* Session-only settings. */ }
  }, [isolated, settings, enabled, key, rehearsalMute]);
  function setMuted(muted: boolean) {
    const next = { ...settings, muted };
    manager.current?.configure(next);
    if (!muted) manager.current?.unlock();
    setSettings(next);
  }
  return { manager, settings, setSettings, setMuted };
}

export function playCombatAudio(audio: MatchAudio | null, cues: readonly CombatCue[], frameMs: number) {
  if (!audio || !cues.length) return;
  const played = new Set<Sound>();
  for (const cue of cues) {
    if (cue.quiet || played.has(cue.kind)) continue;
    audio.play(cue.kind, cue.delayed || cue.kind==="deploy" ? frameMs * .00043 : 0);
    played.add(cue.kind);
  }
  const reaction = cues.find(({ kind, value }) => kind === "knockout" || kind === "momentum" || kind === "victory" ||
    (kind === "damage" && (value ?? 0) >= 6));
  if (reaction) audio.play("crowd", reaction.delayed ? frameMs * .00043 : 0);
}
