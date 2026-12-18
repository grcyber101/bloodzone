import { layers, palette, validEmblem, type Colour, type Emblem } from "../../engine/emblem";
export * from "../../engine/emblem";

export function randomEmblem(random = Math.random): Emblem {
  function pick<T extends object>(options: T, omit?: string) {
    const ids = Object.keys(options).filter(key => key !== omit);
    return ids[Math.floor(random() * ids.length)] as keyof T;
  }
  const primary = pick(palette);
  return {
    foundation: pick(layers.foundation), background: pick(layers.background),
    decoration: pick(layers.decoration), insignia: pick(layers.insignia),
    primary, secondary: pick(palette, primary),
  };
}

// Longest side and optical corrections in the shared square. Decorations
// reserve room by scaling the central group, never by moving individual heads.
const frames = {
  shield: [720, -24], ring: [728, 0], diamond: [760, 0], hex: [738, 0],
  badge: [812, 0], triangle: [808, -52], cog: [790, 0], kite: [792, -36],
} as const;
const supporters = {
  none: [1.22, 0], wings: [.94, -44], blades: [1, 0], bolts: [.9, 0],
  flames: [.9, 0], pincers: [.88, 0], cannons: [.94, 0], horns: [.94, 0],
  chains: [.96, 0], orbits: [.88, 0], laurels: [.89, 0], exhaust: [.9, 0], rays: [.92, 0],
} as const;
const marks = {
  skull: 548, alien: 574, serpent: 550, robot: 530, wolf: 560, drake: 566, wasp: 568,
  cat: 554, scorpion: 580, squid: 554, worker: 534, watcher: 545, helmet: 538,
  raptor: 574, seer: 545, fiend: 575, lich: 564, oracle: 550, warlord: 546,
  hood: 542, fist: 530, planet: 536, eye: 592, comet: 598,
};

export const extent = 1024;
export function composition(config: Emblem) {
  if (!validEmblem(config)) throw new Error("Invalid emblem configuration");
  const { decoration, foundation, background, insignia } = config;
  const [scale, offset] = supporters[decoration];
  const [width, centre] = frames[foundation];
  return {
    decoration: decoration === "none" ? null : { id: decoration, size: 1000, offset },
    mask: foundation + "-mask",
    foundation: { id: foundation, size: width * scale, offset: 0 },
    background: background === "none" ? null : { id: background, size: width * scale, offset: 0 },
    insignia: { id: insignia, size: marks[insignia] * scale, offset: centre * scale },
  };
}

// Each pixel packs primary, secondary and ivory coverage. The remainder is printed ink.
export function separateInks(data: Uint8ClampedArray, primary: Colour, secondary: Colour) {
  const rgb = (colour: Colour) => [1,3,5].map(i => parseInt(palette[colour].slice(i,i+2), 16));
  const a = rgb(primary), b = rgb(secondary);
  const ink = [11, 8, 16], ivory = [255, 239, 198];
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i+3]) continue;
    const p = data[i], s = data[i+1], light = data[i+2], dark = Math.max(0,255-p-s-light);
    for (let c = 0; c < 3; c++)
      data[i+c] = (p*a[c] + s*b[c] + light*ivory[c] + dark*ink[c]) / 255;
  }
}
