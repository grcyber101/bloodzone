export const layers = {
  foundation: {
    shield: "Sporting shield", ring: "Industrial crest", diamond: "Combat diamond",
    hex: "Armoured hexagon", badge: "Broad badge", triangle: "Inverted triangle",
    cog: "Machine cog", kite: "Long shield",
  },
  background: {
    none: "None", chevrons: "Chevrons", burst: "Radial sunburst", split: "Diagonal division",
    stripes: "Sporting stripes", hazard: "Hazard stripes", rings: "Concentric rings",
    quarters: "Quartered field", cosmos: "Starfield",
  },
  decoration: {
    none: "None", wings: "Armoured wings", blades: "Crossed blades", bolts: "Lightning bolts",
    flames: "Flames", pincers: "Pincers", cannons: "Twin blasters", horns: "Armoured horns",
    chains: "Chains", orbits: "Orbital rings", laurels: "Alien laurels", exhaust: "Exhaust fins", rays: "Occult rays",
  },
  insignia: {
    skull: "Armoured skull", alien: "Extraterrestrial", robot: "Menacing robot", serpent: "Predatory serpent",
    wolf: "Cyber wolf", drake: "Armoured drake", wasp: "Void wasp", cat: "Sabre cat",
    scorpion: "Scorpion", squid: "Void squid", worker: "Demolisher", watcher: "Watcher",
    helmet: "Combat helmet", raptor: "Steel raptor", seer: "Third sight", fiend: "Horned fiend",
    lich: "Sorcerer", oracle: "Oracle", warlord: "Warlord", hood: "The shroud",
    fist: "Iron fist", planet: "Ruptured world", eye: "Cosmic eye", comet: "Winged comet",
  },
} as const;

export const palette = {
  crimson: "#ef1834", turquoise: "#00d4cb", gold: "#ffbe13", violet: "#9253ff",
  cobalt: "#2464ff", lime: "#a6e528", orange: "#ff6818", pink: "#ff398b",
  navy: "#203563", glacier: "#96e4ff",
} as const;

export type Colour = keyof typeof palette;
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
