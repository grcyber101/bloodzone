import { reference, type Emblem } from "./emblem";

function sample(insignia: Emblem["insignia"], foundation: Emblem["foundation"], background: Emblem["background"],
  decoration: Emblem["decoration"], primary: Emblem["primary"], secondary: Emblem["secondary"]): Emblem {
  return { insignia, foundation, background, decoration, primary, secondary };
}

// One fixed proof per insignia, independent of the catalogue ordering and Lab palette.
export const examples = [
  reference,
  sample("wolf", "hex", "stripes", "chains", "crimson", "gold"),
  sample("seer", "kite", "cosmos", "rays", "pink", "glacier"),
  sample("helmet", "badge", "hazard", "exhaust", "cobalt", "gold"),
  sample("cat", "triangle", "chevrons", "flames", "orange", "navy"),
  sample("watcher", "cog", "rings", "orbits", "gold", "navy"),
  sample("squid", "ring", "none", "none", "turquoise", "violet"),
  sample("raptor", "diamond", "split", "wings", "crimson", "glacier"),
  sample("drake", "shield", "quarters", "horns", "gold", "lime"),
  sample("planet", "ring", "cosmos", "orbits", "orange", "cobalt"),
  sample("worker", "cog", "hazard", "cannons", "crimson", "turquoise"),
  sample("hood", "kite", "none", "blades", "violet", "orange"),
  sample("serpent", "hex", "split", "bolts", "pink", "lime"),
  sample("eye", "badge", "rings", "rays", "crimson", "gold"),
  sample("warlord", "shield", "stripes", "laurels", "turquoise", "crimson"),
  sample("scorpion", "diamond", "none", "pincers", "violet", "gold"),
  sample("robot", "triangle", "burst", "exhaust", "lime", "navy"),
  sample("fiend", "hex", "none", "flames", "crimson", "glacier"),
  sample("wasp", "badge", "hazard", "none", "gold", "navy"),
  sample("comet", "triangle", "cosmos", "none", "orange", "glacier"),
  sample("lich", "kite", "burst", "chains", "navy", "lime"),
  sample("fist", "cog", "quarters", "bolts", "crimson", "cobalt"),
  sample("alien", "diamond", "split", "horns", "lime", "violet"),
  sample("oracle", "ring", "chevrons", "laurels", "violet", "turquoise"),
];
