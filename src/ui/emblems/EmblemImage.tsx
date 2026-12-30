import { useEffect, useRef, useState } from "react";
import type { Emblem, Layer } from "./emblem";
import { createEmblemRenderer } from "./renderEmblem";

type Renderer = ReturnType<typeof createEmblemRenderer>;

// Fit the ink inside a rectangular showcase without changing layer alignment.
function inkBounds(image: HTMLCanvasElement) {
  const { width, height } = image;
  const pixels = image.getContext("2d")!.getImageData(0, 0, width, height).data;
  let left = width, right = 0, top = height, bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x)*4 + 3] < 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

export function EmblemImage({ value, size, renderer, layer, onReady, onError, fitInk, fallback }: {
  fallback?: string;
  onError?: () => void;
  fitInk?: boolean; value: Emblem; size: number; renderer?: Renderer; layer?: Layer; onReady?: (ready: boolean) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [draw] = useState(() => renderer ?? createEmblemRenderer());
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const { foundation, background, decoration, insignia, primary, secondary } = value;
  useEffect(() => {
    const canvas = ref.current!;
    let active = true;
    fail(false);
    onReady?.(false);
    const paint = () => {
      draw({ foundation, background, decoration, insignia, primary, secondary }, size, layer).then(image => {
        if (active) {
          const ctx = canvas.getContext("2d")!;
          if (fitInk) {
            const bounds = inkBounds(image);
            canvas.width = bounds.width;
            canvas.height = bounds.height;
            ctx.drawImage(image, -bounds.left, -bounds.top);
          } else {
            ctx.clearRect(0, 0, size, size);
            ctx.drawImage(image, 0, 0);
          }
          onReady?.(true);
        }
        image.width = 0;
      }).catch(() => { if (active) { fail(true); onError?.(); } });
    };
    // Only decode carousel tiles as they approach the visible strip.
    const observer = layer && new IntersectionObserver(entries => {
      if (active && entries.some(e => e.isIntersecting)) {
        observer?.disconnect();
        paint();
      }
    });
    if (observer) observer.observe(canvas);
    else paint();
    return () => { active = false; observer?.disconnect(); };
  }, [draw, fitInk, foundation, background, decoration, insignia, primary, secondary, size, layer, attempt, onReady, onError]);
  return <>
    <canvas ref={ref} width={size} height={size} aria-hidden="true" style={{width:"100%", height:"100%", objectFit:"contain"}} />
    {failed && layer && <span>!</span>}
    {failed && !layer && (fallback ?? <button type="button" onClick={() => { fail(false); retry(n => n+1); }}>Retry logo</button>)}
  </>;
}
