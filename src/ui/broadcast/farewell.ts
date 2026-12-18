import type { Finale, PerformanceScript } from "./Performance";

export const farewell = {
  title: "Elimination farewell",
  script: [
    { speaker: "max", voice: "max-launch",
      text: "Well, Coach... that's three defeats. And in BLOODZONE, three strikes means you're OUT!",
      zoom: 1.09, max: { pose: "shock", x: 32, size: 97 }, nikki: { pose: "cut", x: 79, size: 76 } },
    { speaker: "nikki", voice: "nikki-cut",
      text: "Look on the bright side, Max. Some of them are still alive.",
      zoom: 1.06, max: { pose: "shock", x: 20, size: 71 }, nikki: { pose: "cut", x: 66, size: 97 } },
    { speaker: "max", voice: "max-laugh",
      text: "That's show business, baby! But there's always room for another team in the BLOODZONE.",
      zoom: 1, max: { pose: "open", x: 34, size: 91 }, nikki: { pose: "laugh", x: 79, size: 77 } },
    { speaker: "nikki", voice: "nikki-chuckle",
      text: "Better luck next time, Coach. We'll be watching.",
      zoom: 1.13, max: { pose: "pitch", x: 19, size: 73 }, nikki: { pose: "show", x: 66, size: 99 } },
  ],
  curtainCall: {
    lead: "NEXT VICTIM,", headline: "PLEASE!", encore: true, stillDuration: 1500, zoom: 1.07,
    max: { pose: "pitch", x: 25, size: 103 }, nikki: { pose: "cut", x: 74, size: 98 },
  },
} as const satisfies { title: string; script: PerformanceScript; curtainCall: Finale };
