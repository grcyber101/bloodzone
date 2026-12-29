import takes from "./reactions.wav?inline";

// Edited, dry nonverbal takes in one mono 16 kHz 16-bit PCM file.
// Keep cuts synchronous with the presenter swap, including the first cold beat.
const cuts = {
  "max-welcome": [0,1.45,1],
  "max-laugh": [1.45,2.25,1],
  "max-launch": [.58,1.45,1.07],
  "nikki-cut": [2.25,2.95,1],
  "nikki-chuckle": [2.95,3.55,1],
  "nikki-pitch": [2.25,2.95,1.14],
} as const;
export type VocalCue = keyof typeof cuts;
let samples: string;

export function vocalise(context: AudioContext, cue: VocalCue) {
  samples ??= atob(takes.slice(takes.indexOf(",")+1));
  const [start,end,rate] = cuts[cue];
  const length = Math.round((end-start)*16000);
  const result = context.createBuffer(1,length,Math.round(16000*rate));
  const wave = result.getChannelData(0);
  for (let i=0;i<wave.length;i++) {
    const offset = 44 + 2*(Math.round(start*16000)+i);
    const sample = (samples.charCodeAt(offset) | samples.charCodeAt(offset+1)<<8)<<16>>16;
    wave[i] = sample/32768 * Math.min(1,i/220,(length-i)/220);
  }
  return result;
}
