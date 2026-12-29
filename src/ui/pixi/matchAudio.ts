import { broadcastScore, type Arrangement } from "./broadcastScore";
import { broadcastFanfare } from "../broadcast/draftFanfare";
import type { CombatEffect } from "./combatCues";
import { vocalise, type VocalCue } from "../broadcast/vocalisations";

export type AudioSettings = { master: number; effects: number; ambience: number; music: number; muted: boolean };
export const audioPreference = "bloodzone.audio.v1";
export const audioDefaults: AudioSettings = { master: 0.72, effects: 0.76, ambience: 0.16, music: 0.45, muted: false };

export function readAudioSettings(saved: string | null): AudioSettings {
  try {
    const value: unknown = JSON.parse(saved ?? "null");
    if (!value || typeof value !== "object") return audioDefaults;
    const entries = value as Partial<AudioSettings>;
    const volume = (key: Exclude<keyof AudioSettings, "muted">) => {
      const level = entries[key];
      return typeof level === "number" && Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : audioDefaults[key];
    };
    return { master: volume("master"), effects: volume("effects"), ambience: volume("ambience"), music: volume("music"), muted: entries.muted === true };
  } catch {
    return audioDefaults;
  }
}

export type Sound = CombatEffect | "defeat" | "foil" | "card" | "confirm" | "turn" | "start" | "invalid" | "crowd" | "elimination" | "switch" | "recruit" | "draft-complete" | "registered" | "signed" | "qualified" | "eliminated" | "franchise";

// Duration, opening pitch, closing pitch, grit and optional electronic stinger notes.
type VoiceRecipe = readonly [seconds: number, high: number, low: number, grit: number, notes?: readonly number[]];
const recipes: Record<Exclude<Sound, "crowd" | "foil" | "draft-complete" | "registered" | "signed" | "qualified" | "eliminated" | "franchise">, VoiceRecipe> = {
  switch: [.35, 870, 62, .62],
  recruit: [1.55, 196, 196, .08, [0, 7, 12, 10, 14, 19, 19, 19]],
  move: [.13, 141, 59, .53], retreat: [.19, 320, 96, .37], ranged: [.16, 192, 52, .65],
  melee: [.17, 81, 38, .77], damage: [.19, 122, 49, .58], knockout: [.42, 220, 49, .55, [0, -5, -12]],
  restore:[.27,392,392,.04,[0,7,12]], boost:[.24,248,490,.08], terrain:[.31,137,42,.64],
  deploy: [.24, 220, 116, .34, [0, 7]], rally: [.30, 359, 305, .14, [0, 5, 12]], charge: [.23, 294, 380, .32, [0, 7]],
  aftershock: [.43, 84, 35, .72], shield: [.26, 466, 630, .08, [0, 4, 9]],
  "shield-break": [.29, 675, 117, .47, [0, -2, -9]], enrage: [.28, 164, 268, .32, [0, 6, 12]],
  freeze: [.28, 850, 440, .24, [0, 5, -2]], thaw: [.23, 710, 210, .18],
  inspire: [.23, 465, 510, .07, [0, 5]], fear: [.22, 165, 117, .19, [0, -3]],
  cover: [.17, 260, 170, .14, [0, -5]], momentum: [.36, 370, 398, .12, [0, 4, 7, 12]],
  counter: [.21, 265, 56, .51, [0, -7]], ensnare: [.25, 490, 150, .39, [0, -7]], unbind: [.15, 450, 620, .12],
  card: [.095, 395, 250, .15], confirm: [.14, 420, 530, .12, [0, 7]],
  turn: [.245, 0, 0, 0], start: [.63, 293, 315, .11, [0, 7, 10, 14]],
  defeat: [1.14, 220, 196, .12, [7, 3, 0, -5, -5]],
  victory: [1.18, 329, 344, .14, [0, 5, 9, 14, 17]], draw: [.65, 247, 216, .15, [0, 3, -2, 0]],
  elimination: [.37, 370, 58, .40, [0, -4, -11]],
  invalid: [.12, 142, 107, .12],
};

function isVocal(kind: Sound | VocalCue | "bed"): kind is VocalCue {
  return kind.startsWith("max-") || kind.startsWith("nikki-");
}

function priority(kind: Sound) {
  if (["victory", "defeat", "draw", "elimination", "knockout", "aftershock", "shield-break", "momentum"].includes(kind)) return 3;
  if (["card", "invalid", "move", "turn", "crowd"].includes(kind)) return 0;
  return 1;
}

function synthesize(context: AudioContext, kind: Sound | "bed") {
  if (kind === "foil" || kind === "draft-complete" || kind === "registered" || kind === "signed" || kind === "qualified" || kind === "eliminated" || kind === "franchise") return broadcastFanfare(context, kind);
  const crowd = kind === "bed" || kind === "crowd";
  const recipe = crowd ? undefined : recipes[kind];
  const seconds = recipe?.[0] ?? (kind === "bed" ? 9 : 1.05);
  const rate = 22050;
  const buffer = context.createBuffer(1, Math.round(rate * seconds), rate);
  const wave = buffer.getChannelData(0);
  let seed = 30427;
  let filtered = 0;
  let slow = 0;
  let phase = 0;
  for (let i = 0; i < wave.length; i++) {
    const t = i / rate;
    const p = i / wave.length;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    filtered += (noise - filtered) * (crowd ? .065 : .24);
    slow += (filtered - slow) * .011;
    if (kind==="melee" || kind==="ranged" || kind==="move") {
      const strike = kind==="melee";
      const thump = Math.sin(2*Math.PI*(strike?59:133)*t+6*(1-Math.exp(-62*t)));
      const snap = (noise-filtered)*Math.exp(-89*t);
      const bolt = Math.sin(2*Math.PI*192*t + 32*(1-Math.exp(-108*t)));
      wave[i] = Math.min(1,t*1700,(1-p)*8)*(
        kind==="ranged" ? (.34*bolt+.28*filtered)*Math.exp(-18*t)+.26*snap :
        strike ? (.57*thump+.46*filtered)*Math.exp(-19*t)+.23*snap :
        (.14*thump+.32*filtered)*Math.exp(-27*t));
      continue;
    }
    if(kind==="deploy" || kind==="terrain") {
      const steel=Math.sin(2*Math.PI*817*t)+.52*Math.sin(2*Math.PI*1533*t);
      wave[i]=Math.min(1,t*950,(1-p)*8)*(.22*steel*Math.exp(-21*t)+.36*noise*Math.exp(-67*t)
        +.45*Math.sin(2*Math.PI*64*t+9*(1-Math.exp(-44*t)))*Math.exp(-16*t));
      continue;
    }
    if (kind==="turn") {
      // Latching relay, rising motor and a short resonant contact at engagement.
      const motor=Math.sin(2*Math.PI*(112*t+570*t*t));
      const latch=Math.max(0,t-.078);
      const contact=Math.sin(2*Math.PI*725*latch)*Math.exp(-32*latch);
      const click=(noise-filtered)*Math.exp(-125*t);
      wave[i]=(.39*motor*Math.exp(-10*t)+.27*contact+.46*click)*Math.min(1,t*900,(1-p)*9);
      continue;
    }
    if (!recipe) {
      const rise = kind === "bed" ? .59 + .16 * Math.sin(2 * Math.PI * p) + .11 * Math.sin(6 * Math.PI * p)
        : Math.sin(Math.PI * p) ** 2;
      const edge = kind === "bed" ? Math.min(1, p * 100, (1 - p) * 100) : 1;
      wave[i] = (filtered - slow) * rise * edge * 1.06 + Math.sin(t * Math.PI * 100) * .025 * rise;
      continue;
    }
    const [, high, low, grit, notes] = recipe;
    const step = notes ? Math.min(notes.length - 1, Math.floor(p * notes.length)) : 0;
    const pitch = (high + (low - high) * p) * 2 ** ((notes?.[step] ?? 0) / 12);
    phase += 2 * Math.PI * pitch / rate;
    const envelope = Math.min(1, t * 400) * (1 - p) ** (notes ? 1.2 : 2.35);
    const tone = Math.sin(phase) * .55 + Math.sin(phase * 2) * .22 + Math.sin(phase * 3) * .10;
    const voice = ((1 - grit) * tone + grit * (filtered * .95 + noise * .24)) * .67;
    // Put a short physical transient ahead of the arcade tail, within the same
    // cached, gain-controlled voice. No extra sources or playback delays.
    let impact = 0;
    if (kind === "damage" || kind === "knockout") {
      const weight = kind === "knockout" ? .51 : .28;
      const body = Math.sin(2*Math.PI*78*t + 9*(1-Math.exp(-82*t)));
      impact = weight * body * Math.exp(-15*t) + .26*(noise-filtered)*Math.exp(-64*t);
    } else if (kind === "shield-break") {
      const glass = Math.sin(2*Math.PI*2201*t) + .6*Math.sin(2*Math.PI*3463*t);
      impact = (.15*glass + .23*(noise-filtered))*Math.exp(-35*t);
    }
    wave[i] = envelope * (voice + impact);
  }
  return buffer;
}

type Playing = { turn:boolean; foil: boolean; source: AudioBufferSourceNode; rank: number };

export class MatchAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private effects?: GainNode;
  private ambience?: GainNode;
  private music?: GainNode;
  private score?:AudioBuffer;
  private loop?:AudioBufferSourceNode;
  private bed?: AudioBufferSourceNode;
  private buffers = new Map<Sound | VocalCue | "bed", AudioBuffer>();
  private playing = new Set<Playing>();
  private settings = audioDefaults;
  private hidden = false;
  private arena = true;
  private disposed = false;
  private variation = 0;

  constructor(private readonly createContext = () => {
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Audio ? new Audio() : undefined;
  }, private readonly ambienceEnabled = true, private arrangement?: Arrangement) {}

  setScore(next?: Arrangement) {
    if (this.arrangement === next) return;
    this.stopBed();
    this.arrangement = next;
    this.score = undefined;
    if(this.context?.state === "running") this.startBed();
  }

  get status() { return this.settings.muted ? "muted" : this.context?.state ?? "awaiting gesture"; }

  unlock() {
    if (this.disposed || this.hidden || this.settings.muted || !this.arena) return;
    try {
      if (!this.context) {
        const context = this.createContext();
        if (!context) return;
        this.context = context;
        this.master = context.createGain();
        this.effects = context.createGain();
        this.ambience = context.createGain();
        this.music = context.createGain();
        if(context.createDynamicsCompressor) {
          const limiter=context.createDynamicsCompressor();
          limiter.threshold.value=-8;
          limiter.knee.value=5;
          limiter.ratio.value=15;
          limiter.attack.value=.002;
          this.master.connect(limiter);
          limiter.connect(context.destination);
        } else this.master.connect(context.destination);
        for (const channel of [this.effects, this.ambience, this.music]) channel.connect(this.master);
        this.applyLevels();
      }
      const context = this.context;
      if (context.state === "running") this.startBed();
      else void context.resume().then(() => {
        if (this.hidden || this.settings.muted) this.suspend();
        else this.startBed();
      }).catch(() => {});
    } catch { /* Web Audio can be disabled by the device or browser. */ }
  }

  configure(settings: AudioSettings) {
    this.settings = settings;
    this.applyLevels();
    if (settings.muted) this.suspend();
    else if (this.context) this.unlock();
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden;
    // Keep the foil score at its current sample while the matching animation is paused.
    if (hidden && this.context && [...this.playing].some(voice => voice.foil)) {
      void this.context.suspend().catch(() => {});
    } else if (hidden) this.suspend();
    else if (this.context && this.arena) this.unlock();
  }

  setArena(active: boolean) {
    this.arena = active;
    if (active) {
      if (this.context) this.unlock();
    } else {
      this.stopBed();
      if (!this.playing.size) this.suspend();
    }
  }

  play(kind: Sound | VocalCue, delay = 0) {
    const context = this.context;
    if(kind==="turn" && (context?.state!=="running" || !this.settings.effects || !this.settings.master)) return;
    if (!context || this.disposed || this.hidden || this.settings.muted ||
        (context.state !== "running" && !this.arena)) return;
    try {
      const rank = isVocal(kind) ? 2 : priority(kind);
      if (this.playing.size >= 8) {
        const oldestQuiet = Array.from(this.playing).find((voice) => voice.rank < rank);
        if (!oldestQuiet) return;
        this.stopVoice(oldestQuiet);
      }
      const source = context.createBufferSource();
      source.buffer = this.buffer(kind);
      this.variation = (this.variation + 1) % 7;
      source.playbackRate.value = isVocal(kind) || kind === "turn" || kind === "foil" || kind === "draft-complete" || kind === "registered" || kind === "signed" || kind === "qualified" || kind === "eliminated" || kind === "franchise" ? 1 : 1 + (this.variation - 3) * (rank === 3 ? .008 : .025);
      const gain = context.createGain();
      gain.gain.value = isVocal(kind) ? .68 : kind === "crowd" ? .76 : kind === "card" || kind === "invalid" ? .48 : .79;
      gain.connect(kind === "crowd" ? this.ambience! : this.effects!);
      source.connect(gain);
      const voice = { source, rank, turn:kind==="turn", foil: kind === "foil" };
      this.playing.add(voice);
      source.onended = () => {
        this.playing.delete(voice);
        source.disconnect();
        gain.disconnect();
        if (!this.arena && !this.playing.size) this.suspend();
      };
      source.start(context.currentTime + Math.max(0, delay));
    } catch { /* Playback is optional. */ }
  }

  stopTurn() {
    for (const voice of this.playing) if (voice.turn) this.stopVoice(voice);
  }

  clearEffects() {
    for (const voice of this.playing) this.stopVoice(voice);
  }

  dispose() {
    this.disposed = true;
    this.clearEffects();
    this.stopBed();
    this.score=undefined;
    this.buffers.clear();
    if (this.context && this.context.state !== "closed") void this.context.close().catch(() => {});
  }

  private applyLevels() {
    const time = this.context?.currentTime ?? 0;
    this.master?.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.master, time, .025);
    this.effects?.gain.setTargetAtTime(this.settings.effects, time, .025);
    this.ambience?.gain.setTargetAtTime(this.settings.ambience, time, .10);
    this.music?.gain.setTargetAtTime(this.settings.music, time, .10);
  }

  private buffer(kind: Sound | VocalCue | "bed") {
    const cached = this.buffers.get(kind);
    if (cached) return cached;
    const buffer = isVocal(kind) ? vocalise(this.context!, kind) : synthesize(this.context!, kind);
    this.buffers.set(kind, buffer);
    return buffer;
  }

  private startBed() {
    if (!this.arena || this.disposed || this.hidden || this.settings.muted) return;
    if(this.arrangement && !this.loop && this.settings.music) {
      const ctx=this.context!;
      this.score ??= broadcastScore(ctx,this.arrangement);
      const loop=ctx.createBufferSource();
      loop.buffer=this.score;
      loop.loop=true;
      loop.connect(this.music!);
      loop.start();
      this.loop=loop;
    }
    if (!this.ambienceEnabled || this.bed) return;
    const source = this.context!.createBufferSource();
    source.buffer = this.buffer("bed");
    source.loop = true;
    source.connect(this.ambience!);
    source.start();
    this.bed = source;
  }

  private stopBed() {
    this.loop?.stop();
    this.loop?.disconnect();
    this.loop=undefined;
    if (!this.bed) return;
    this.bed.stop();
    this.bed.disconnect();
    this.bed = undefined;
  }

  private stopVoice(voice: Playing) {
    this.playing.delete(voice);
    voice.source.stop();
    voice.source.disconnect();
  }

  private suspend() {
    this.clearEffects();
    this.stopBed();
    if (this.context && this.context.state !== "closed") void this.context.suspend().catch(() => {});
  }
}
