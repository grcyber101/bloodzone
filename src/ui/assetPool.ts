// A timeout releases the waiting scene. Never let a late failure evict a newer retry.
export function deadline<T>(work: Promise<T>, ms = 25000): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Asset preparation timed out")), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

export class AssetPool<T> {
  private pending = new Map<string, Promise<T>>();
  private ready = new Map<string, T>();
  private size = 0;

  constructor(private budget: number, private cost: (item: T) => number = () => 1) {}

  has(key: string) { return this.ready.has(key); }

  load(key: string, prepare: () => Promise<T>) {
    if (this.ready.has(key)) {
      const hit = this.ready.get(key)!;
      this.ready.delete(key);
      this.ready.set(key, hit);
      return Promise.resolve(hit);
    }
    const shared = this.pending.get(key);
    if (shared) return shared;
    const request = deadline(prepare()).then(value => {
      this.size += this.cost(value);
      this.ready.set(key, value);
      while (this.size > this.budget) {
        const [oldest, item] = this.ready.entries().next().value!;
        this.ready.delete(oldest);
        this.size -= this.cost(item);
      }
      return value;
    }).finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }
}

const images = new AssetPool<HTMLImageElement>(48 * 1024 * 1024, image => image.naturalWidth * image.naturalHeight * 4);
export const imageReady = (url: string) => images.has(url);

export async function decodeImage(url: string, priority: "high" | "low" = "high") {
  const image = new Image();
  image.fetchPriority = priority;
  if (image.decode) {
    image.src = url;
    await image.decode();
  } else {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = reject;
      image.src = url;
    });
  }
  return image;
}

export function loadImage(url: string, priority: "high" | "low" = "high") {
  return images.load(url, () => decodeImage(url, priority));
}

const fonts = new AssetPool<void>(1);
export const fontsReady = () => fonts.has("broadcast");
export const prepareFonts = () => fonts.load("broadcast", async () => {
  if (!document.fonts) return;
  await Promise.all(['italic 900 25px "BloodzoneDisplay"', '400 22px Shout'].map(face => document.fonts.load(face)));
});
