export type Arrangement = "menu" | "bay" | "road" | "club" | "arena";
// Sixteen bars of the same syncopated station call, orchestrated by location.
const arrangements = new Map<Arrangement,AudioBuffer>();
// Reuse up to five immutable mono buffers across repeated arena entries. An integral number of samples per sixteenth
// keeps the drum and bass loops locked without a scheduler or timer.
export function broadcastScore(ctx: AudioContext, scene: Arrangement) {
  const cached = arrangements.get(scene);
  if (cached) return cached;
  const pit = scene === "arena", road = scene === "road", funk = scene === "bay";
  const bpm = { arena:116, menu:106, road:84, bay:112, club:94 };
  const rate = 22050, step = Math.round(15 * rate / bpm[scene]);
  const buffer = ctx.createBuffer(1, 256 * step, rate);
  const samples = buffer.getChannelData(0);
  const roots = [38,38,34,36,38,41,43,33,38,36,34,31,34,36,41,33];
  const club = scene === "club";
  const call = [0, 7, 10, 5];
  const answer = [12, 10, 7, 3];
  const tau = Math.PI * 2;
  let seed = 73, last = 0;
  for (let n = 0; n < 256; n++) {
    const bar = n >> 4, beat = n % 16;
    const kick = (road ? [0,10] : [0,6,10,pit ? 12 : 15]).includes(beat);
    const snare = (!road && beat === 4) || beat === 12;
    const bass = (funk ? [0,3,5,7,10,11,14] : road ? [0,6,10] : [0,3,6,8,10,14]).includes(beat);
    const accent = [2, 5, 9, 14].indexOf(beat);
    const root = roots[bar]!;
    const note = (midi: number) => tau * 440 * 2 ** ((midi - 69) / 12);
    const low = note(root + (beat === 3 || beat === 14 ? 12 : 0));
    const voice = (bar & 4) ? answer : call;
    const high = note((scene==="menu"?67:62) + (voice[accent] ?? 0) - (bar === 6 ? 5 : 0));
    const third = note(root + (bar === 2 || bar === 3 || bar === 5 ? 16 : 15));
    for (let i = 0; i < step; i++) {
      const t = i / rate;
      const edge = Math.min(1, i / 48, (step - i) / 96);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      const hat = noise - last;
      last = noise;
      const fm = Math.exp(-22*t);
      let mix = hat * Math.exp(-64*t) * (road ? .009 : beat%4===2 ? .053 : .012);
      if (kick) mix += .38*Math.sin(tau*51*t + 10*(1-fm))*Math.exp(-19*t);
      if (snare) mix += (.23*noise + .1*Math.sin(1170*t))*fm;
      if (bass) mix += .29*Math.sin(low*t + fm*Math.sin(2*low*t))*Math.exp(-9*t);
      if (accent>=0 && !(bar%(road || pit ? 4 : 2)) && bar!==8) mix += (club ? .095 : .19)*Math.sin(high*t + 1.6*fm*Math.sin(high*t*2))*Math.exp(-13*t);
      if (beat===7 || beat===13) mix += .085*(Math.sin(third*t)+Math.sin(low*3*t))*Math.exp(-15*t);
      if (club && (beat===0 || beat===7 || beat===11)) {
        // Soft offbeat electric keys leave room for the negotiation cues.
        mix += .09*(Math.sin(third*t)+Math.sin(third*.75*t)+Math.sin(low*2*t))*Math.exp(-11*t);
      }
      if (road || (scene==="menu" && bar%4===3)) {
        const padTime = (beat*step+i)/rate;
        mix += .065*Math.sin(Math.PI*beat/16)*(Math.sin(low*padTime)+Math.sin(third*.502*padTime));
      }
      if (funk && beat%4===2) mix += .13*Math.exp(-32*t)*Math.sin(2*third*t+fm*Math.sin(low*5*t));
      if (bar===15 && beat>11 && !road) mix += noise*.09*Math.exp(-56*t);
      if (pit && (beat===3 || beat===11)) mix += .13*(Math.sin(2867*t)+Math.sin(4318*t))*fm;
      samples[n*step+i] = Math.tanh(mix) * edge * (pit ? .39 : road || club ? .31 : .39);
    }
  }
  if (typeof AudioBuffer !== "undefined" && buffer instanceof AudioBuffer) arrangements.set(scene, buffer);
  return buffer;
}
