import { useEffect, useState } from "react";
import { progressionStorageKey } from "./progressionStorageKey";
import { cancelVibration, hapticPreference } from "./pixi/matchFeedback";
import type { AudioSettings } from "./pixi/matchAudio";

const speedPreference = "bloodzone.playback-speed";

export function useMatchPreferences(playtest = false, isolated = false) {
  const hapticKey = progressionStorageKey(hapticPreference, playtest);
  const speedKey = progressionStorageKey(speedPreference, playtest);
  const [haptics, setHaptics] = useState(() => {
    if (isolated) return false;
    try { return localStorage.getItem(hapticKey) !== "off"; } catch { return true; }
  });
  const [speed, setSpeed] = useState<"normal" | "fast">(() => {
    if (isolated) return "normal";
    try { return localStorage.getItem(speedKey) === "fast" ? "fast" : "normal"; } catch { return "normal"; }
  });
  useEffect(() => {
    if (isolated) return;
    if (!haptics) cancelVibration();
    try { localStorage.setItem(hapticKey, haptics ? "on" : "off"); } catch { /* Session preference still applies. */ }
  }, [isolated,haptics, hapticKey]);
  useEffect(() => {
    if (isolated) return;
    try { localStorage.setItem(speedKey, speed); } catch { /* Session preference still applies. */ }
  }, [isolated,speed, speedKey]);
  return { speed, setSpeed, haptics, setHaptics };
}

export function MatchPreferenceControls({ preferences, audio }: {
  preferences: ReturnType<typeof useMatchPreferences>;
  audio?: { settings: AudioSettings; setMuted: (value: boolean) => void; setSettings: (settings: AudioSettings) => void };
}) {
  return <>
    <label>Animation speed
      <select value={preferences.speed} onChange={(event) => preferences.setSpeed(event.target.value === "fast" ? "fast" : "normal")}>
        <option value="normal">Normal</option><option value="fast">Fast</option>
      </select>
    </label>
    {audio && <>
      <label><input type="checkbox" checked={preferences.haptics} onChange={(event) => preferences.setHaptics(event.target.checked)} /> Haptic feedback</label>
      <fieldset className="audio-settings">
        <legend>Audio</legend>
        <label className="check"><input type="checkbox" checked={audio.settings.muted}
          onChange={(event) => audio.setMuted(event.target.checked)} /> Mute all audio</label>
        {([["master", "Master volume"], ["effects", "Sound effects volume"], ["ambience", "Arena ambience volume"], ["music", "Music volume"]] as const)
          .map(([key, title]) => <label key={key}>{title}<input type="range" min="0" max="100"
            value={Math.round(audio.settings[key] * 100)}
            onChange={(event) => audio.setSettings({ ...audio.settings, [key]: Number(event.target.value) / 100 })} /></label>)}
      </fieldset>
    </>}
  </>;
}
