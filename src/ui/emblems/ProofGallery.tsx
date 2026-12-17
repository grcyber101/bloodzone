import { useEffect, useRef } from "react";
import { layers, reference, type Emblem, type Layer } from "./emblem";
import { examples } from "./examples";
import type { createEmblemRenderer } from "./renderEmblem";

type Proof = { caption: string; config: Emblem; layer?: Layer };
const sheets = (Object.keys(layers) as Layer[]).map(layer => ({
  title: layer,
  proofs: Object.entries(layers[layer]).filter(([id]) => id !== "none")
    .map(([id, caption]) => ({ caption, config: { ...reference, [layer]: id }, layer })),
}));
const lineup = [{ title: "Line-up", proofs: examples.map(config => ({ config, caption: layers.insignia[config.insignia] })) }];

export function ProofGallery({ mode, render, choose, fail }: {
  mode: "Layers" | "Line-up"; render: ReturnType<typeof createEmblemRenderer>;
  choose: (config: Emblem, layer?: Layer) => void; fail: (failed: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const groups: { title: string; proofs: Proof[] }[] = mode === "Layers" ? sheets : lineup;

  useEffect(() => {
    const proofs = groups.flatMap(group => group.proofs);
    const queue = new Set<HTMLCanvasElement>();
    let busy = false, active = true;
    async function drain() {
      if (busy) return;
      busy = true;
      try {
        for (const canvas of queue) {
          queue.delete(canvas);
          const item = proofs[Number(canvas.dataset.index)];
          const image = await render(item.config, canvas.width, item.layer);
          if (active) {
            canvas.getContext("2d")!.drawImage(image, 0, 0);
            canvas.dataset.ready = "true";
            observer.unobserve(canvas);
          }
          image.width = 0;
        }
      } catch {
        if (active) fail(true);
      } finally {
        busy = false;
      }
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const canvas = entry.target as HTMLCanvasElement;
        if (entry.isIntersecting) queue.add(canvas);
        else queue.delete(canvas);
      }
      void drain();
    }, { rootMargin: "180px" });
    root.current!.querySelectorAll("canvas").forEach((canvas, index) => {
      canvas.dataset.index = String(index);
      observer.observe(canvas);
    });
    return () => { active = false; queue.clear(); observer.disconnect(); };
  }, [groups, render, fail]);

  return <div className="lab-gallery" ref={root} data-mode={mode}>
    <p>{mode === "Layers" ? "Reference colours · Tap a layer to try it" : "Tap an emblem to inspect it"}</p>
    {groups.map(group => <div key={group.title}>
      <h2>{group.title} <small>{group.proofs.length}</small></h2>
      <div className="proofs">{group.proofs.map(({ config, layer, caption }) =>
        <button key={caption} onClick={() => choose(config, layer)}>
          <canvas aria-hidden="true" width={layer ? 224 : 360} height={layer ? 224 : 360} />
          {caption}
        </button>)}</div>
    </div>)}
  </div>;
}
