// Broadcast cues use the same original synth brass and percussion voices.
export const foilDuration = 2500;
export const foilAccents = [900, 1000, 1100, 1200];
export const qualificationDuration = 4400;
export const eliminationDuration = 2640;
export const collision = { challengers: 400, strike: 1000, hold: 1400, duration: 3000 } as const;
export function broadcastFanfare(context: AudioContext, cue: "collision" | "foil" | "draft-complete" | "registered" | "signed" | "qualified" | "eliminated" | "franchise") {
  const rate = 22050;
  const duration = cue === "collision" ? collision.duration :
    cue === "foil" ? foilDuration : cue === "franchise" ? 430 :
    cue === "qualified" ? qualificationDuration : cue === "eliminated" ? eliminationDuration : 3300;
  const buffer = context.createBuffer(1, Math.round(rate * duration / 1000), rate);
  const wave = buffer.getChannelData(0);
  const tau = Math.PI * 2;
  let seed = 701;
  function drum(at: number, power: number, snare = false) {
    const start = Math.round(at * rate);
    let phase = 0;
    for (let i = 0; i < .38 * rate && start + i < wave.length; i++) {
      const t = i / rate;
      phase += tau * ((snare ? 168 : 53) + 196 * Math.exp(-t * 62)) / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const snap = (seed / 2147483648 - 1) * Math.exp(-t * (snare ? 16 : 61));
      wave[start + i] += power * (Math.sin(phase) * Math.exp(-t * 14) + snap * (snare ? 1.6 : .72));
    }
  }

  // Detuned saw harmonics with a bright attack and a short pitch scoop.
  function brass(at: number, note: number, duration: number, level: number) {
    const start = Math.round(at * rate);
    const pitch = 110 * 2 ** (note / 12);
    for (let i = 0; i < duration * rate && start + i < wave.length; i++) {
      const t = i / rate;
      const phase = tau * pitch * (t + .001 * Math.exp(-t * 50));
      const envelope = Math.min(1, t * 72, (duration - t) * 10);
      const bright = .48 + .52 * Math.exp(-t * 7);
      const tone = Math.sin(phase) + .58 * Math.sin(phase * 1.008)
        + bright * (.65 * Math.sin(phase * 2) + .4 * Math.sin(phase * 3.01) + .31 * Math.sin(phase * 4))
        + bright ** 2 * (.27 * Math.sin(phase * 5) + .21 * Math.sin(phase * 6.02)
          + .16 * Math.sin(phase * 7) + .12 * Math.sin(phase * 8.04));
      wave[start + i] += level * envelope * tone;
    }
  }

  if (cue === "foil") {
    // Sixteenth-note E suspended pickup, seam snap, then four climbing A-major calls.
    [7, 14, 19, 21, 26].forEach((note, i) => brass(i * .1, note, .17, .055 + i * .014));
    let low = 0;
    for (let i = 0; i < .84 * rate; i++) {
      const t = i / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      low += .38 * (noise - low);
      const rip = t >= .49;
      const p = rip ? (t - .49) / .35 : t / .49;
      const teeth = Math.abs(Math.sin(tau * (rip ? 39 : 11) * t * (1 + t))) ** 6;
      wave[i] += (noise - low) * (.22 + teeth) * Math.sin(Math.PI * p) * (rip ? .54 : .16);
    }
    drum(.56, .62);
    drum(.57, .19, true);
    brass(.56, -5, .33, .14);
    brass(.56, 11, .24, .1);
    foilAccents.forEach((ms, i) => {
      const at = ms / 1000;
      brass(at, [12,16,19,24][i], .25, .12);
      drum(at, .09);
    });
    brass(1.4, 26, .22, .095);
    // Dominant stabs under the turn, then a compact A add9 as the four cards land.
    for (const at of [1.6, 1.8]) {
      drum(at, .22, at === 1.8);
      for (const note of [7, 14, 23]) brass(at, note, .19, .08);
    }
    drum(2, .5);
    for (const note of [0, 7, 12, 16, 19, 26]) brass(2, note, .49, .078);
    brass(2.2, 24, .29, .105);
  } else if (cue === "collision") {
    // Two answering calls, accelerating into the unison VS hit.
    const strike = collision.strike / 1000;
    drum(0, .64);
    brass(0, -2, .34, .21);
    brass(.045, 17, .14, .11);
    brass(.2, 22, .18, .16);
    [10, 13, 17, 20, 25, 29].forEach((note, i) => {
      const at = collision.challengers / 1000 + i * .1;
      brass(at, note, .12, .13);
      drum(at, .09 + i * .038, i % 2 === 1);
    });
    drum(strike, .95);
    drum(strike + .014, .46, true);
    for (const n of [-2, 10, 17, 22, 25]) brass(strike, n, .54, .145);
    for (const [at, root, length] of [[1.6, 8, .19], [1.82, 5, .16], [2, 10, .86]]) {
      drum(at, .52);
      for (const n of [-12, 0, 7, 12, 16]) brass(at, root + n, length, .116);
    }
    brass(2.13, 36, .48, .075);
  } else if (cue === "franchise") {
    drum(0, .31);
    brass(0, 7, .12, .12);
    brass(.085, 14, .13, .11);
    brass(.17, 19, .23, .12);
    brass(.17, -5, .23, .14);
  } else if (cue === "eliminated") {
    // Three falling calls, a clipped snare pickup and a sustained low A minor hit.
    [24, 19, 15].forEach((note, i) => {
      const at = i * .27;
      drum(at, .41);
      brass(at, note, .25, .18);
      brass(at, note - 12, .24, .12);
    });
    drum(.82, .25, true);
    drum(.93, .32, true);
    drum(1.08, .68);
    for (const note of [-12, 0, 7, 12, 15]) brass(1.08, note, note <= 0 ? 1.48 : .74, .12);
  } else if (cue === "registered") {
    // A rising brass salute, answered in octaves over a suspended final chord.
    [0, .12, .24, .4, .64, .88].forEach((at, i) => {
      drum(at, .22, i % 2 === 1);
      brass(at, [12, 16, 19, 24, 23, 26][i], .21, .17);
    });
    for (const [at, root, length] of [[1.12, 17, .38], [1.52, 19, .36], [1.92, 24, 1.22]]) {
      drum(at, .56);
      for (const offset of [-24, -12, -5, 0, 4, 12]) brass(at, root + offset, length, .097);
    }
  } else if (cue === "signed") {
    // Rising brass call, then a broad chord as the card lands in the fan.
    [0, .12, .24].forEach(at => drum(at, .27, true));
    [7, 14, 19, 23, 26, 30].forEach((note, i) => brass(.31 + .155 * i, note, .22, .17));
    for (const [at, root, length] of [[1.25, 12, .42], [1.72, 14, .26], [2.04, 19, .94]]) {
      drum(at, .62);
      brass(at, root - 12, length, .17);
      for (const offset of [0, 4, 7, 12]) brass(at, root + offset, length, .097);
    }
    brass(2.24, 35, .54, .07);
  } else if (cue === "qualified") {
    // Snare roll, dominant pickup, then the stadium opens on a D major downbeat.
    [0, .2, .4, .5, .6, .68, .76].forEach((at, i) => drum(at, .09 + i * .028, true));
    [0, 7, 12, 16].forEach((note, i) => brass(i * .2, note, .19, .19));
    for (const [at, root, length] of [[.85, 5, .62], [1.55, 10, .46], [2.08, 12, .47], [2.62, 17, .29], [2.98, 12, .24], [3.31, 17, 1]]) {
      drum(at, .68);
      brass(at, root - 12, length, .17);
      for (const tone of [0, 4, 7, 12]) brass(at, root + tone, length, .087);
    }
    [1.19, 1.88, 2.43, 2.83, 3.14, 3.22].forEach(t => drum(t, .22, true));
    [17, 21, 24, 29, 26, 22, 26, 29, 28, 31, 36, 31].forEach((note, i) =>
      brass(.85 + i * .145, note, .19, .09));
    brass(3.31, 36, .86, .055);
    brass(3.31, 41, .74, .05);
  } else {
    drum(0, .86);
    drum(.04, .25, true);
    brass(0, -5, .32, .26);
    // Three pickups, title hit, rising arpeggio through the fan and a final A major stab.
    [12, 16, 19].forEach((note, i) => brass(.36 + i * .18, note, .21, .23));
    for (const [at, root, length] of [[.9, 0, .55], [1.5, 5, .48], [2.04, 7, .5], [2.72, 12, .58]]) {
      drum(at, .55);
      brass(at, root - 12, length, .16);
      for (const offset of [0, 4, 7, 12]) brass(at, root + offset, length, .095);
    }
    [1.2, 1.79, 2.32, 2.51, 2.61].forEach(at => drum(at, .22, true));
    [17, 21, 24, 29, 19, 23, 26, 31, 28, 31].forEach((note, i) =>
      brass(1.5 + i * .12, note, .16, .115));
    brass(2.72, 36, .5, .085);
  }
  const echo = Math.round(rate * .135);
  for (let i = 0; i < wave.length; i++) {
    const tail = i >= echo ? .18 * wave[i - echo] : 0;
    wave[i] = .83 * Math.tanh(wave[i] + tail) * Math.min(1, (wave.length - i) / 1200);
  }
  return buffer;
}
