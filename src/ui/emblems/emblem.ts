export const layers = {
  foundation: { shield: "Sporting shield", ring: "Industrial crest", diamond: "Combat diamond" },
  background: { none: "None", chevrons: "Chevrons", burst: "Radial sunburst", split: "Diagonal division" },
  decoration: { none: "None", wings: "Armoured wings", blades: "Crossed blades", bolts: "Lightning bolts" },
  insignia: { skull: "Armoured skull", alien: "Extraterrestrial", robot: "Menacing robot", serpent: "Predatory serpent" },
} as const;

export const palette = {
  crimson: "#ef1834", turquoise: "#00d4cb", gold: "#ffbe13", violet: "#9253ff",
  cobalt: "#2464ff", lime: "#a6e528", orange: "#ff6818", pink: "#ff398b",
  navy: "#203563", glacier: "#96e4ff",
} as const;

type Colour = keyof typeof palette;
export type Layer = keyof typeof layers;
export type Emblem = { readonly [K in Layer]: keyof typeof layers[K] } &
  { readonly primary: Colour; readonly secondary: Colour };
export const reference: Emblem = {
  foundation: "shield", background: "burst", decoration: "wings", insignia: "skull",
  primary: "crimson", secondary: "turquoise",
};

function contains(map: object, id: unknown) {
  return typeof id === "string" && Object.hasOwn(map, id);
}

export function validEmblem(value: unknown): value is Emblem {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 6) return false;
  const candidate = value as Record<string, unknown>;
  return Object.entries(layers).every(([key, options]) => contains(options, candidate[key])) &&
    contains(palette, candidate.primary) && contains(palette, candidate.secondary) &&
    candidate.primary !== candidate.secondary;
}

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

export const extent = 1024;
export function composition(config: Emblem) {
  if (!validEmblem(config)) throw new Error("Invalid emblem configuration");
  const { decoration, foundation, background, insignia } = config;
  const scale = { none: 1.22, wings: .94, blades: 1, bolts: .9 }[decoration];
  const width = { shield: 720, ring: 728, diamond: 760 }[foundation];
  return {
    decoration: decoration === "none" ? null : { id: decoration, size: 1000, offset: decoration === "wings" ? -44 : 0 },
    mask: foundation + "-mask",
    foundation: { id: foundation, size: width * scale, offset: 0 },
    background: background === "none" ? null : { id: background, size: width * scale, offset: 0 },
    insignia: { id: insignia, size: { skull: 548, alien: 574, serpent: 550, robot: 530 }[insignia] * scale,
      offset: (foundation === "shield" ? -24 : 0) * scale },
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
