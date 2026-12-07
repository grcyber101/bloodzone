import type { DialogueSequence, PresenterId } from "./dialogue";

export const presenters = {
  max: { file: "max-sterling.webp", name: "Max Sterling", title: "The King of Prime Time", alt: "Max Sterling smiles in an ivory suit, open black silk shirt and gold jewellery." },
  nikki: { file: "nikki-vice.webp", name: "Nikki Vice", title: "Beauty, Brains and Brutality", alt: "Nikki Vice in black leather with platinum-blonde hair and chrome jewellery." },
} as const satisfies Record<PresenterId, { file: string; name: string; title: string; alt: string }>;

export const studioIntro = [
  { speaker: "max", text: "Welcome to BLOODZONE, Coach! Ready to turn ten cards into a sporting dynasty?" },
  { speaker: "nikki", text: "Steady on, Max. They need to survive qualification first." },
  { speaker: "max", text: "Ten victories! That's all that stands between you and prime-time glory." },
  { speaker: "nikki", text: "And three defeats will send you straight back to the drafting desk. Choose your Players wisely." },
] as const satisfies DialogueSequence;
