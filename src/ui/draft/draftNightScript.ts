import type { DialogueSequence } from "../broadcast/dialogue";

export const draftNightScript = {
  intro: [
    { speaker: "max", text: "Welcome to Qualifying, Coach! Ten picks to build your temporary roster." },
    { speaker: "nikki", text: "Pick three Standard Players first. Then it's a mix of Players, Arena and Special Cards. Tap one of the four offers to keep it." },
    { speaker: "max", text: "Ten wins before three defeats and the roster's yours! Register your team and sign one of four Elite Players for your collection." },
  ],
} as const satisfies Record<string, DialogueSequence>;
