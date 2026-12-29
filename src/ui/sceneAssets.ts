import { presenters } from "./broadcast/studioIntro";
import { CORE_SET, type CoreCard } from "../engine/coreSet";
import type { PerformanceScript } from "./broadcast/Performance";
import { deadline, fontsReady, imageReady, loadImage, prepareFonts } from "./assetPool";
import { draftNightScript } from "./draft/draftNightScript";

type Id = CoreCard["id"];
const url = (file: string) => import.meta.env.BASE_URL + "assets/" + file;
const logo = "ca7/logo.webp";
const sky = "ca7/menu/sky.webp";
const ship = "ca7/menu/freighter.webp";
const studio = "ca7/studio/arena-view.webp";
const franchise = "broadcast/draft-night.webp";
const script: PerformanceScript = draftNightScript.intro;
const poses = new Set<string>();
for (const shot of [...script, draftNightScript.curtainCall]) {
  for (const actor of ["max", "nikki"] as const) {
    const mark = shot[actor];
    if (mark) poses.add("ca7/studio/" + actor + "-" + mark.pose + ".webp");
  }
}

const bay = [logo, "ca7/draft/tunnel.webp", "ca7/draft/draftBurst.webp", "ca7/draft/steam.webp",
    "ca7/draft/kit-case.webp", "ca7/draft/light-shaft.webp"];

// Resolve the wall once through the same decoded image pool as its two masks.
const lockerMaster = "ca7/locker-room.avif";
const lockerFallback = "ca7/locker-room.webp";
let lockerPlate = lockerMaster;
export const lockerWallUrl = () => url(lockerPlate);

async function prepareLockerPlate(priority: "high" | "low") {
  try {
    await loadImage(url(lockerMaster), priority);
  } catch {
    await loadImage(url(lockerFallback), priority);
    lockerPlate = lockerFallback;
  }
}

// Images that must decode before the scene can enter. Pixi textures stay in Pixi Assets.
export const scenes = {
  players: [logo],
  menu: [logo, sky, ship, "ca7/menu/stadium.webp", "ca7/menu/assassin.webp"],
  replay: [logo, studio],
  welcome: [logo, studio, "ca7/studio/floor.webp", "ca7/studio/crew.webp", ...poses],
  recruitment: bay,
  foil: [...bay, "ca7/card-back.webp", "ca7/draft/sleeve.webp", "ca7/draft/seal.webp"],
  road: [logo, sky, ship, "ca7/draft/palace.webp"],
  desk: ["ca7/draft/max.webp", "ca7/draft/nikki.webp"],
  ceremony: ["broadcast/broadcast-studio.webp"],
  lab: ["broadcast/broadcast-studio.webp", ...Object.values(presenters).map(({ file }) => "broadcast/" + file)],
  arenaLab: [logo, "ca7/card-back.webp", "ca7/arena-lab/stadium.webp"],
  matchup: [logo, "ca7/franchise-ink.webp", "ca7/studio/arena-view.webp", "ca7/menu/stadium.webp", "ca7/draft/draftBurst.webp", "ca7/arena/impact.webp"],
  competition: [logo, "ca7/scrim.webp", "ca7/skirmish.webp"],
  showcase: [logo, "ca7/franchise-ink.webp", "ca7/emblems/shield.webp"],
  get locker() { return [logo, lockerPlate, "ca7/locker-primary.webp", "ca7/locker-secondary.webp", "ca7/draft/steam.webp"]; },
  franchise: [franchise],
};
export type SceneName = keyof typeof scenes;
const faces = new Map<Id, HTMLImageElement>();
export const printedFaces: ReadonlyMap<Id, HTMLImageElement> = faces;

export function composed(name: SceneName, cards: readonly Id[]) {
  return fontsReady() && scenes[name].every(file => imageReady(url(file))) && cards.every(id => faces.has(id));
}

export async function prepareScene(name: SceneName, cards: readonly Id[] = [], priority: "high" | "low" = "high") {
  const missing = [...new Set(cards)].filter(id => !faces.has(id));
  await deadline(Promise.all([
    prepareFonts(),
    ...scenes[name].map(file => file === lockerMaster ? prepareLockerPlate(priority) : loadImage(url(file), priority)),
    missing.length && import("./pixi/draftCardArt").then(module => module.printCards(missing, faces)),
  ]));
}

// Optional work. No speculative roster generation, WebGL context or audio unlock.
export type Prediction = "welcome" | "recruitment" | "offers" | "road" | "arena" | "results" | "pack" | "play" | "match";
export async function predict(next: Prediction): Promise<unknown> {
  switch (next) {
    case "welcome":
      return Promise.all([prepareScene(next, [], "low"), import("./draft/DraftNight")]);
    case "offers":
      // Warm shared portrait textures without printing speculative faces or rolling offers.
      return import("./pixi/cardArt").then(m => m.loadCardTextures(CORE_SET
        .filter(card => card.category === "Player" && card.classification === "Standard")
        .map(card => card.id)));
    case "recruitment":
    case "pack":
      return Promise.all([
        next === "recruitment" && prepareScene(next, [], "low"),
        import("./pixi/cardArt").then(m => m.loadCardTextures([])),
      ]);
    case "play":
      return Promise.all([prepareScene("competition", [], "low"), import("./exhibition/Exhibition")]);
    case "match":
      return Promise.all([predict("arena"), prepareScene("matchup", [], "low")]);
    case "arena":
      return Promise.all([
        import("./App"), import("./pixi/scene").then(m => m.prepareArena()),
      ]);
    case "results":
      return prepareScene("road", [], "low");
    default:
      return prepareScene(next, [], "low");
  }
}
