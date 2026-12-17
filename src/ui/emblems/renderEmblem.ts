import { AssetPool, decodeImage } from "../assetPool";
import { composition, extent, separateInks, type Emblem, type Layer } from "./emblem";

type Plate = { id: string; size: number; offset: number };

function surface(size: number, height = size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Emblem rendering is unavailable.");
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

function place(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, {size, offset}: Plate) {
  const scale = size / Math.max(image.width, image.height);
  const w = image.width * scale, h = image.height * scale;
  ctx.drawImage(image, (extent-w)/2, (extent-h)/2 + offset, w, h);
}

// One cache per consumer. Drop the renderer to release its plates on scene exit.
export function createEmblemRenderer() {
  const pixels = new AssetPool<ImageData>(24 * 1024 * 1024, image => image.data.byteLength);
  const plates = new AssetPool<HTMLCanvasElement>(16 * 1024 * 1024, image => image.width * image.height * 4);
  function plate(id: string, config: Emblem) {
    const mask = id.endsWith("-mask");
    const key = mask ? id : [id, config.primary, config.secondary].join("/");
    return plates.load(key, async () => {
      const source = await pixels.load(id, async () => {
        const img = await decodeImage(import.meta.env.BASE_URL + "assets/ca7/emblems/" + id + ".webp");
        const ctx = surface(img.naturalWidth, img.naturalHeight);
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.canvas.width = 0;
        return data;
      });
      const ctx = surface(source.width, source.height);
      const copy = ctx.createImageData(source);
      copy.data.set(source.data);
      if (!mask) separateInks(copy.data, config.primary, config.secondary);
      ctx.putImageData(copy, 0, 0);
      return ctx.canvas;
    });
  }

  return async function render(config: Emblem, size = extent, only?: Layer) {
    const plan = composition(config);
    const ctx = surface(size);
    ctx.scale(size / extent, size / extent);
    if (only && only !== "background") {
      const item = plan[only];
      if (item) place(ctx, await plate(item.id, config), { ...item, offset: 0, size: 978 });
      return ctx.canvas;
    }
    const [mask, pattern, frame, icon, trim] = await Promise.all([
      plate(plan.mask, config),
      plan.background && plate(plan.background.id, config),
      !only && plate(plan.foundation.id, config),
      !only && plate(plan.insignia.id, config),
      !only && plan.decoration && plate(plan.decoration.id, config),
    ]);
    if (!only || pattern) place(ctx, mask, plan.foundation);
    if (pattern && plan.background) {
      ctx.globalCompositeOperation = "source-in";
      place(ctx, pattern, plan.background);
      ctx.globalCompositeOperation = "source-over";
    }
    if (only) return ctx.canvas;
    if (frame) place(ctx, frame, plan.foundation);
    if (trim && plan.decoration) {
      ctx.globalCompositeOperation = "destination-over";
      place(ctx, trim, plan.decoration);
      ctx.globalCompositeOperation = "source-over";
    }
    if (icon) place(ctx, icon, plan.insignia);
    return ctx.canvas;
  };
}
