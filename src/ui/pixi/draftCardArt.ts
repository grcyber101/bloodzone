import { Assets, autoDetectRenderer, Rectangle, type Texture } from "pixi.js";
import type { CoreCard } from "../../engine/coreSet";
import { fullCard, loadCardTextures } from "./cardArt";
import { cardSize, draftCardPresentation } from "./cardPresentation";

export async function createDraftCardArt(channel = false) {
  const base = await loadCardTextures();
  // Keep the broadcast variants out of the arena and gallery texture cache.
  const portraits = channel ? await Promise.all(["core-011", "core-012", "core-013", "core-014", "core-015"].map(async id => {
    const full = await Assets.load<Texture>(`${import.meta.env.BASE_URL}assets/branding/${id}.webp`).catch(() => undefined);
    return [id, full && { full, compact: full }] as const;
  })) : [];
  const textures = { ...base, portraits: { ...base.portraits, ...Object.fromEntries(portraits) } };
  const renderer = await autoDetectRenderer({ preference: "webgl", width: 1, height: 1, antialias: true });
  const frame = new Rectangle(0, 0, cardSize.width, cardSize.height);
  const cache = new Map<CoreCard["id"], Promise<string>>();
  return {
    channel,
    async image(card: CoreCard) {
      const cached = cache.get(card.id);
      if (cached) return cached;
      const { node } = fullCard(textures, draftCardPresentation(card), undefined, channel);
      const image = renderer.extract.base64({ target: node, frame, resolution: 1.5, format: "webp", quality: .91 })
        .finally(() => node.destroy({ children: true }));
      cache.set(card.id, image);
      return image;
    },
    destroy() { renderer.destroy(); },
  };
}
