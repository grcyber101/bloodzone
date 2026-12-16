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

// Images that must decode before the scene can enter. Pixi textures stay in Pixi Assets.
export const scenes = {
  menu: [logo, sky, ship, "ca7/menu/stadium.webp", "ca7/menu/assassin.webp"],
  replay: [logo, studio],
  welcome: [logo, studio, "ca7/studio/floor.webp", "ca7/studio/crew.webp", ...poses],
  recruitment: [logo, "ca7/draft/tunnel.webp", "ca7/draft/steam.webp",
    "ca7/draft/kit-case.webp", "ca7/draft/light-shaft.webp"],
  complete: [logo, "ca7/draft/gateway.webp", "ca7/draft/steam.webp", "ca7/draft/light-shaft.webp"],
  road: [logo, sky, ship, "ca7/draft/palace.webp", "ca7/draft/fans.webp"],
  desk: ["ca7/draft/max.webp", "ca7/draft/nikki.webp"],
  ceremony: ["broadcast/broadcast-studio.webp"],
  lab: ["broadcast/broadcast-studio.webp", ...Object.values(presenters).map(({ file }) => "broadcast/" + file)],
  intro: [logo, "branding/bowl.webp", "branding/road-arena.webp"],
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
    ...scenes[name].map(file => loadImage(url(file), priority)),
    missing.length && import("./pixi/draftCardArt").then(module => module.printCards(missing, faces)),
  ]));
}

// Optional work. No speculative roster generation, WebGL context or audio unlock.
export type Prediction = "welcome" | "recruitment" | "offers" | "complete" | "road" | "arena" | "results" | "pack" | "play" | "match";
export async function predict(next: Prediction) {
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
      return import("./exhibition/Exhibition");
    case "match":
    case "arena":
      return Promise.all([
        next === "arena" && !matchMedia("(prefers-reduced-motion: reduce)").matches && prepareScene("intro", [], "low"),
        import("./App"), import("./pixi/scene").then(m => m.prepareArena()),
      ]);
    case "results":
      return prepareScene("road", [], "low");
    default:
      return prepareScene(next, [], "low");
  }
}
