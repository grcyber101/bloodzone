import type { DialogueSequence } from "../broadcast/dialogue";

export const draftNightScript = {
  intro: [
    { speaker: "max", text: "It's Draft Night, Coach! Ten picks to put together a team worth televising." },
    { speaker: "nikki", text: "Your first two picks are Elite Players. After that, each offer has two Standard Players, one Arena Card and one Special Card. Every confirmed pick is final." },
    { speaker: "max", text: "Professional qualification is where the cameras really come out. Ten wins before three losses, and prime time is yours." },
  ],
  transition: [
    { speaker: "max", text: "Two Elites on the roster! The sponsors are already finding their good angles." },
    { speaker: "nikki", text: "Eight picks to go. The spotlight's yours, Coach." },
  ],
  outro: [
    { speaker: "max", text: "Ten picks on the board. Somewhere a studio executive just leaned forward." },
    { speaker: "nikki", text: "Your roster is locked. It awaits the Draft Series. The reputation comes later." },
  ],
} as const satisfies Record<string, DialogueSequence>;
