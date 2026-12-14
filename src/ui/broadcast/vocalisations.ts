// Non-verbal syllables. Each contours pitch and vowel colour independently.
type Syllable = [start: number, duration: number, fromHz: number, toHz: number, vowel: "ah" | "oh" | "ee" | "mm"];
const phrases = {
  "max-welcome": [[0,.22,103,150,"oh"],[.19,.15,131,107,"ah"],[.39,.32,114,198,"ah"],[.76,.19,140,101,"oh"]],
  "max-laugh": [[0,.18,182,132,"ah"],[.21,.16,160,115,"ah"],[.41,.22,146,96,"ah"],[.69,.27,118,88,"oh"]],
  "max-launch": [[0,.12,96,118,"mm"],[.1,.22,128,173,"oh"],[.38,.13,120,145,"ee"],[.49,.42,134,211,"ah"]],
  "nikki-cut": [[0,.21,219,171,"mm"],[.26,.25,201,152,"oh"],[.55,.16,187,153,"mm"]],
  "nikki-chuckle": [[0,.12,254,207,"ee"],[.16,.16,235,189,"ah"],[.39,.29,190,164,"mm"]],
  "nikki-pitch": [[0,.16,174,213,"oh"],[.18,.22,221,184,"ah"],[.42,.12,179,211,"ee"],[.54,.26,219,168,"oh"]],
} satisfies Record<string, Syllable[]>;
export type VocalCue = keyof typeof phrases;

const vowels = { ah: [730, 1140, 2450], oh: [440, 860, 2410], ee: [350, 2020, 2680], mm: [265, 920, 1860] };

export function vocalise(context: AudioContext, cue: VocalCue) {
  const rate = 22050;
  const buffer = context.createBuffer(1, rate, rate);
  const wave = buffer.getChannelData(0);
  const max = cue.startsWith("max");
  let seed = 113;
  for (const [start, length, low, high, vowel] of phrases[cue]) {
    // A glottal pulse drives three damped formants. Short noisy attacks give
    // each laugh a breath while the hum closes to a softer nasal resonance.
    const bands = vowels[vowel].map((frequency, index) => {
      const r = Math.exp(-Math.PI * [95, 140, 190][index] / rate);
      const a = 2 * r * Math.cos(2 * Math.PI * frequency * (max ? 1 : 1.13) / rate);
      let y = 0, previous = 0;
      return (x: number) => {
        const next = (1-r)*x + a*y - r*r*previous;
        previous = y;
        y = next;
        return next;
      };
    });
    let phase = 0;
    for (let i = 0; i < length * rate; i++) {
      const t = i / (length * rate);
      const pitch = low + (high-low)*t + Math.sin(t*Math.PI)*13 + 2*Math.sin(t*11);
      phase = (phase + pitch/rate) % 1;
      seed = Math.imul(seed, 16807);
      const pulse = phase < .55 ? Math.sin(phase*11.42) : 0;
      const x = pulse + seed / 2147483648 * (.07 + .5*Math.exp(-t*12));
      const sound = bands[0](x) + .9*bands[1](x) + .6*bands[2](x);
      const envelope = Math.min(1,t*8) * Math.min(1,(1-t)*4);
      wave[Math.round(start*rate)+i] += envelope * .39 * Math.tanh(sound * (max ? 1.4 : 1.1));
    }
  }
  return buffer;
}
