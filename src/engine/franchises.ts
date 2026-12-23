import type { Tier } from "./competition";
import type { Emblem } from "./emblem";

export type FranchiseIdentity = Readonly<{
  id: string;
  name: string;
  coach: string;
  initialTier: Tier;
  logo: Emblem;
  personality: string;
  tactics: string;
}>;

// IDs are permanent. The launch tier is separate from future competitive standing.
export const franchises = [
  {
    id: "bad-company", name: "Bad Company", coach: "Rex Black", initialTier: 1,
    logo: { primary: "crimson", secondary: "navy", foundation: "shield", background: "hazard", decoration: "blades", insignia: "skull" },
    personality: "Disgraced professionals, mercenaries and athletes nobody else will sign.",
    tactics: "Aggressive close combat.",
  },
  {
    id: "meat-market", name: "Meat Market", coach: "Benny Butcher", initialTier: 1,
    logo: { primary: "pink", secondary: "lime", foundation: "ring", background: "burst", decoration: "pincers", insignia: "squid" },
    personality: "A grotesque commercial enterprise that treats its Players as disposable merchandise.",
    tactics: "Relentless offensive pressure.",
  },
  {
    id: "orion-comets", name: "Orion Comets", coach: "Johnny Nova", initialTier: 1,
    logo: { primary: "cobalt", secondary: "gold", foundation: "diamond", background: "stripes", decoration: "orbits", insignia: "comet" },
    personality: "A hugely popular traditional franchise celebrated for spectacular sporting performances.",
    tactics: "Fast attacking play.",
  },
  {
    id: "public-enemy", name: "Public Enemy", coach: "Zero", initialTier: 1,
    logo: { primary: "crimson", secondary: "glacier", foundation: "triangle", background: "burst", decoration: "bolts", insignia: "fist" },
    personality: "An anarchic, anti-establishment team with a fiercely loyal underground following.",
    tactics: "Disruption and unpredictable tactical combinations.",
  },
  {
    id: "cinder-city-kings", name: "Cinder City Kings", coach: "Cassian Gold", initialTier: 2,
    logo: { primary: "crimson", secondary: "gold", foundation: "kite", background: "quarters", decoration: "laurels", insignia: "cat" },
    personality: "The glamorous sporting establishment. Wealthy, arrogant and accustomed to winning.",
    tactics: "Balanced sporting excellence.",
  },
  {
    id: "heavy-industry", name: "Heavy Industry", coach: "Director K-9", initialTier: 2,
    logo: { primary: "orange", secondary: "navy", foundation: "cog", background: "hazard", decoration: "exhaust", insignia: "worker" },
    personality: "A corporation's team of industrial machines repurposed for arena combat.",
    tactics: "Heavy armour and brute force.",
  },
  {
    id: "neon-saints", name: "Neon Saints", coach: "Lux Valentine", initialTier: 2,
    logo: { primary: "turquoise", secondary: "pink", foundation: "badge", background: "rings", decoration: "wings", insignia: "seer" },
    personality: "Extravagant media personalities who approach arena combat as performance art.",
    tactics: "Technical ranged combat.",
  },
  {
    id: "iron-borough", name: "Iron Borough", coach: "Marta Forge", initialTier: 2,
    logo: { primary: "navy", secondary: "orange", foundation: "hex", background: "chevrons", decoration: "chains", insignia: "helmet" },
    personality: "A working-class franchise representing a sprawling industrial settlement.",
    tactics: "Resilience and counterattacks.",
  },
  {
    id: "dead-air", name: "Dead Air", coach: "The Operator", initialTier: 3,
    logo: { primary: "violet", secondary: "glacier", foundation: "ring", background: "rings", decoration: "bolts", insignia: "lich" },
    personality: "An enigmatic franchise associated with pirate broadcasts and unexplained disappearances.",
    tactics: "Battlefield disruption and control.",
  },
  {
    id: "vesper-vipers", name: "Vesper Vipers", coach: "Silas Venom", initialTier: 3,
    logo: { primary: "lime", secondary: "violet", foundation: "diamond", background: "split", decoration: "none", insignia: "serpent" },
    personality: "Flashy, calculating sporting celebrities with a reputation for humiliating opponents.",
    tactics: "Mobility and precision.",
  },
  {
    id: "the-congregation", name: "The Congregation", coach: "Father Malachi", initialTier: 3,
    logo: { primary: "navy", secondary: "gold", foundation: "kite", background: "cosmos", decoration: "rays", insignia: "eye" },
    personality: "A mysterious religious order that considers arena combat an act of devotion.",
    tactics: "Defensive synergy and protective formations.",
  },
  {
    id: "the-last-colony", name: "The Last Colony", coach: "Commander Vale", initialTier: 3,
    logo: { primary: "glacier", secondary: "navy", foundation: "shield", background: "stripes", decoration: "none", insignia: "raptor" },
    personality: "A resourceful team representing a remote settlement fighting for recognition.",
    tactics: "Adaptability and efficient play.",
  },
] as const satisfies readonly FranchiseIdentity[];
