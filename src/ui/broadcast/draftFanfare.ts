// One cached mono cue on the broadcast effects bus. All times follow the final landing.
export function draftFanfare(context: AudioContext) {
  const rate = 22050;
  const buffer = context.createBuffer(1, Math.round(rate * 3.3), rate);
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
  const echo = Math.round(rate * .135);
  for (let i = 0; i < wave.length; i++) {
    const tail = i >= echo ? .18 * wave[i - echo] : 0;
    wave[i] = .83 * Math.tanh(wave[i] + tail) * Math.min(1, (wave.length - i) / 1200);
  }
  return buffer;
}
