import type { Finale, PerformanceScript } from "../broadcast/Performance";

export const draftNightScript = {
  intro: [
    { speaker: "max", voice: "max-welcome", text: "Welcome to Qualifying, Coach! I can see your name in lights already!",
      zoom: 1, max: { pose: "open", x: 50, size: 82 } },
    { speaker: "nikki", voice: "nikki-cut", text: "That’s the waiver, Max. The bit in lights says “next of kin”.",
      zoom: 1.13, max: { pose: "shock", x: 20, size: 68 }, nikki: { pose: "cut", x: 68, size: 104 } },
    { speaker: "max", voice: "max-laugh", text: "Ha! Family entertainment. Ten picks, Coach. Tap one of four cards each time.",
      zoom: 1.19, max: { pose: "pitch", x: 33, size: 115 }, nikki: { pose: "laugh", x: 82, size: 72 } },
    { speaker: "nikki", voice: "nikki-pitch", text: "Three Standard Players first. Then Arena and Special Cards join the mix.",
      zoom: 1.04, nikki: { pose: "show", x: 52, size: 85 } },
    { speaker: "max", voice: "max-launch", text: "Ten wins before three defeats and you keep all ten cards! Draws don’t count.",
      zoom: 1.12, max: { pose: "pitch", x: 64, size: 102, reverse: true }, nikki: { pose: "cut", x: 19, size: 68, reverse: true } },
    { speaker: "nikki", voice: "nikki-chuckle", text: "Register and pick one of four Elites for your collection. Now let’s meet the talent!",
      zoom: 1, max: { pose: "open", x: 22, size: 80 }, nikki: { pose: "show", x: 68, size: 81 } },
  ],
  curtainCall: {
    lead: "Start your", headline: "Team Draft!", zoom: 1.16,
    max: { pose: "pitch", x: 25, size: 105 },
    nikki: { pose: "laugh", x: 76, size: 108 },
  },
} as const satisfies { intro: PerformanceScript; curtainCall: Finale };
