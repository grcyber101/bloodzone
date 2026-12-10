import type { DialogueSequence } from "../broadcast/dialogue";

export const draftNightScript = {
  intro: [
    { speaker: "max", text: "It's Draft Night, Coach! Ten picks to build your temporary team." },
    { speaker: "nikki", text: "Your first two picks are Elite Players. After that, each offer has two Standard Players, one Arena Card and one Special Card. Tap a card to draft it." },
    { speaker: "max", text: "Win ten before three defeats and the cards are yours, Coach. Register your new franchise to unlock Exhibition." },
  ],
  transition: [
    { speaker: "max", text: "Two Elites on the roster! The sponsors are already finding their good angles." },
    { speaker: "nikki", text: "Eight picks to go. The spotlight's yours, Coach." },
  ],
} as const satisfies Record<string, DialogueSequence>;
