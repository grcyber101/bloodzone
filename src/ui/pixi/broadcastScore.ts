// Original eight-bar cue. Same syncopated four-note station call, two arrangements.
// Render once per audio session. An integral number of samples per sixteenth
// keeps the drum and bass loops locked without a scheduler or timer.
export function broadcastScore(ctx: AudioContext, pit: boolean) {
  const rate = 22050, step = Math.round(15 * rate / (pit ? 116 : 94));
  const buffer = ctx.createBuffer(1, 128 * step, rate);
  const samples = buffer.getChannelData(0);
  const roots = [38, 38, 34, 36, 38, 41, 43, 33];
  const call = [0, 7, 10, 5];
  const tau = Math.PI * 2;
  let seed = 73, last = 0;
  for (let n = 0; n < 128; n++) {
    const bar = n >> 4, beat = n % 16;
    const kick = [0, 6, 10, pit ? 12 : 15].includes(beat);
    const snare = beat === 4 || beat === 12;
    const bass = [0, 3, 6, 8, 10, 14].includes(beat);
    const accent = [2, 5, 9, 14].indexOf(beat);
    const root = roots[bar]!;
    const note = (midi: number) => tau * 440 * 2 ** ((midi - 69) / 12);
    const low = note(root + (beat === 3 || beat === 14 ? 12 : 0));
    const high = note(62 + (call[accent] ?? 0) - (bar === 6 ? 5 : 0));
    const third = note(root + (bar === 2 || bar === 3 || bar === 5 ? 16 : 15));
    for (let i = 0; i < step; i++) {
      const t = i / rate;
      const edge = Math.min(1, i / 48, (step - i) / 96);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      const hat = noise - last;
      last = noise;
      const fm = Math.exp(-22*t);
      let mix = hat * Math.exp(-64*t) * (beat%4===2 ? .07 : .016);
      if (kick) mix += .38*Math.sin(tau*51*t + 10*(1-fm))*Math.exp(-19*t);
      if (snare) mix += (.23*noise + .1*Math.sin(1170*t))*fm;
      if (bass) mix += .29*Math.sin(low*t + fm*Math.sin(2*low*t))*Math.exp(-9*t);
      if (accent>=0 && !(bar%2)) mix += .19*Math.sin(high*t + 1.6*fm*Math.sin(high*t*2))*Math.exp(-13*t);
      if (beat===7 || beat===13) mix += .085*(Math.sin(third*t)+Math.sin(low*3*t))*Math.exp(-15*t);
      if (pit && (beat===3 || beat===11)) mix += .13*(Math.sin(2867*t)+Math.sin(4318*t))*fm;
      samples[n*step+i] = Math.tanh(mix) * edge * (pit ? .53 : .36);
    }
  }
  return buffer;
}
