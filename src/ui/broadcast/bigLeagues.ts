import type { Finale, PerformanceScript } from "./Performance";

export const bigLeagues = {
  title: "Welcome to the Big Leagues",
  script: [
    { speaker: "max", voice: "max-welcome",
      text: "Coach! You're back! Ten victories and a ticket to the big leagues. I knew there was something special about you!",
      zoom: 1, max: { pose: "open", x: 35, size: 88 }, nikki: { pose: "show", x: 80, size: 84 } },
    { speaker: "nikki", voice: "nikki-cut",
      text: "Of course you did, Max. Just like all the others.",
      zoom: 1.12, max: { pose: "shock", x: 20, size: 68 }, nikki: { pose: "cut", x: 68, size: 104 } },
    { speaker: "max", voice: "max-laugh",
      text: "But here's where things get REALLY interesting. Four Elite Players have expressed an interest in joining your team!",
      zoom: 1.17, max: { pose: "pitch", x: 33, size: 111 }, nikki: { pose: "laugh", x: 81, size: 72 } },
    { speaker: "nikki", voice: "nikki-pitch",
      text: "You can sign one of them, Coach. But there's only room for ten cards in your roster. One of your existing cards will have to go.",
      zoom: 1.06, max: { pose: "pitch", x: 15, size: 64 }, nikki: { pose: "show", x: 62, size: 89 } },
    { speaker: "max", voice: "max-launch",
      text: "Fame is a fickle mistress! That's show business, baby!",
      zoom: 1.12, max: { pose: "open", x: 34, size: 96 }, nikki: { pose: "cut", x: 80, size: 84 } },
    { speaker: "nikki", voice: "nikki-chuckle",
      text: "Once you've made your signing, we'll give your team its own professional identity. Ready to meet the stars?",
      zoom: 1, max: { pose: "open", x: 21, size: 77 }, nikki: { pose: "laugh", x: 69, size: 91 } },
  ],
  curtainCall: {
    lead: "Welcome to the", headline: "Big Leagues!", action: "MEET THE ELITES!", zoom: 1.13,
    max: { pose: "pitch", x: 25, size: 105 }, nikki: { pose: "show", x: 73, size: 99, reverse: true },
  },
} as const satisfies { title: string; script: PerformanceScript; curtainCall: Finale };
