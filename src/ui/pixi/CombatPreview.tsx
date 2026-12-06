import { useState } from "react";
import type { CombatCue, CombatEffect } from "./combatCues";
import type { Sound } from "./matchAudio";

const at = { x: 4, y: 5 };
const from = { x: 2, y: 5 };
const cue = (kind: CombatEffect, options?: Partial<CombatCue>): CombatCue => ({ kind, at, from, ...options });
const hit = cue("damage", { value: 5 });
const ko = cue("knockout");
const aftershock = cue("aftershock", { at, points: [{ x: 4, y: 6 }, { x: 5, y: 6 }] });
const presets: Record<string, CombatCue[][]> = {
  "Ranged attack": [[cue("ranged")], [hit]],
  "Melee attack": [[cue("melee", { from: { x: 3, y: 5 } })], [hit]],
  "Movement": [[cue("move", { from: { x: 3, y: 5 } })]],
  "Damage impact": [[hit]],
  "Simultaneous knockouts": [[ko, cue("knockout", { at: { x: 5, y: 6 } })]],
  "Rally": [[cue("rally"), cue("shield")]],
  "Charge": [[cue("ranged"), cue("charge", { at: from })], [hit]],
  "Shield then Counter": [[cue("shield-break")], [cue("counter", { at: from, from: at }), cue("damage", { at: from, value: 2 })]],
  "Chained Aftershock": [[ko], [aftershock], [cue("damage", { at: { x: 4, y: 6 }, value: 3 })],
    [cue("knockout", { at: { x: 4, y: 6 } })], [cue("aftershock", { at: { x: 4, y: 6 }, points: [{ x: 3, y: 6 }] })]],
  "Enrage": [[cue("enrage")]],
  "Freeze then thaw": [[cue("freeze")], [cue("thaw")]],
  "Ensnare then release": [[cue("ensnare")], [cue("unbind")]],
  "Inspire": [[cue("inspire")]],
  "Fear": [[cue("fear")]],
  "Cover": [[cue("cover")]],
  "Momentum then Retreat": [[ko, cue("momentum", { at: from, delayed: true })], [cue("melee")],
    [hit], [cue("retreat", { at: { x: 2, y: 6 }, from })]],
  "Retreat": [[cue("retreat", { at: { x: 3, y: 6 }, from })]],
  "Team elimination": [[ko], [cue("victory")]],
  "Draw": [[ko, cue("knockout", { at: { x: 5, y: 6 } })], [cue("draw")]],
};
const sounds: [Sound, string][] = [["crowd", "Arena audience swell"], ["start", "Match commencement"], ["turn", "Turn transition"],
  ["confirm", "Confirmation"], ["card", "Card selection"], ["deploy", "Deployment"], ["invalid", "Invalid action"]];

export function CombatPreview({ play, sound, audioStatus }: {
  play: (frames: readonly (readonly CombatCue[])[], reduced: boolean) => void;
  sound: (sound: Sound) => void;
  audioStatus: () => string;
}) {
  const [effect, setEffect] = useState(Object.keys(presets)[0]);
  const [sample, setSample] = useState<Sound>("crowd");
  const [status, setStatus] = useState("");
  const [reduced, setReduced] = useState(false);
  return <details className="combat-preview">
    <summary>Combat preview</summary>
    <label>Sequence <select value={effect} onChange={(event) => setEffect(event.target.value)}>
      {Object.keys(presets).map((name) => <option key={name}>{name}</option>)}
    </select></label>
    <button onClick={(event) => {
      event.currentTarget.closest("details")!.open = false;
      play(presets[effect], reduced);
    }}>Preview sequence</button>
    <label><input type="checkbox" checked={reduced} onChange={(event) => setReduced(event.target.checked)} /> Reduced-motion preview</label>
    <label>Audio sample <select value={sample} onChange={(event) => setSample(event.target.value as Sound)}>
      {sounds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <button onClick={() => { sound(sample); setStatus(audioStatus()); }}>Play sample</button>
    {status && <output>Audio {status}</output>}
  </details>;
}
