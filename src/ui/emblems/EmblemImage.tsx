import { useEffect, useRef, useState } from "react";
import type { Emblem, Layer } from "./emblem";
import { createEmblemRenderer } from "./renderEmblem";

type Renderer = ReturnType<typeof createEmblemRenderer>;

export function EmblemImage({ value, size, renderer, layer, onReady }: {
  value: Emblem; size: number; renderer?: Renderer; layer?: Layer; onReady?: (ready: boolean) => void;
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
          ctx.clearRect(0, 0, size, size);
          ctx.drawImage(image, 0, 0);
          onReady?.(true);
        }
        image.width = 0;
      }).catch(() => { if (active) fail(true); });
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
  }, [draw, foundation, background, decoration, insignia, primary, secondary, size, layer, attempt, onReady]);
  return <>
    <canvas ref={ref} width={size} height={size} aria-hidden="true" style={{width:"100%", height:"100%", objectFit:"contain"}} />
    {failed && layer && <span>!</span>}
    {failed && !layer && <button type="button" onClick={() => { fail(false); retry(n => n+1); }}>Retry emblem</button>}
  </>;
}
