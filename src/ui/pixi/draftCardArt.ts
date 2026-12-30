import { autoDetectRenderer, Rectangle } from "pixi.js";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { deadline, decodeImage } from "../assetPool";
import { fullCard, loadCardTextures } from "./cardArt";
import type { preparePrint } from "./cardPrint";
import { cardSize, draftCardPresentation } from "./cardPresentation";

type Id = CoreCard["id"];
let renderer: Awaited<ReturnType<typeof autoDetectRenderer>> | undefined;
let release: number;
let queue = Promise.resolve();

function dispose() {
  clearTimeout(release);
  renderer?.destroy();
  renderer = undefined;
}

// Serialise WebGL extraction. Recheck after the previous batch, including strict-mode
// remounts and rapid changes of team. The cache is bounded by the 25 Core Set IDs.
export function printCards(ids: readonly Id[], faces: Map<Id, HTMLImageElement>, prepare?: typeof preparePrint) {
  const print = queue.then(async () => {
    const missing = ids.filter(id => !faces.has(id));
    if (!missing.length) return;
    const textures = await deadline(loadCardTextures(missing, prepare));
    clearTimeout(release);
    renderer ??= await autoDetectRenderer({ preference: ["webgl","canvas"], width: 1, height: 1, antialias: true });
    const frame = new Rectangle(0, 0, cardSize.width, cardSize.height);
    try {
      for (const id of missing) {
        const { node } = fullCard(textures, draftCardPresentation(coreCardDefinition(id)!));
        try {
          const url = await deadline(renderer.extract.base64({ target: node, frame, resolution: 1.5, format: "webp", quality: .91 }));
          faces.set(id, await deadline(decodeImage(url)));
        } finally {
          node.destroy({ children: true });
        }
      }
      release = window.setTimeout(dispose, 8000);
    } catch (error) {
      dispose();
      throw error;
    }
  });
  queue = print.catch(() => {});
  return print;
}
