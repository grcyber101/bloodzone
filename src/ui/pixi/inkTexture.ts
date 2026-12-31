import type { Texture } from "pixi.js";

// Fine crosshatching aliases into bright speckles at hand and back-row sizes.
// Let compatible WebGL contexts filter the original plate at the drawn scale.
// Set once before upload. Full prints and cropped views share the same source.
export function filterIllustration(texture: Texture) {
  const { source } = texture;
  if (!source.autoGenerateMipmaps && source.width > 1 && source.height > 1) {
    source.autoGenerateMipmaps = true;
    source.mipmapFilter = "linear";
  }
  return texture;
}
