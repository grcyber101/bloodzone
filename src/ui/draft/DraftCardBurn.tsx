import { useLayoutEffect, useRef, type ReactNode } from "react";

const margin = 28;
const steps = 20;
const embers = 22;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function DraftCardBurn({ width, height, variant, children }: {
  width: number;
  height: number;
  variant: number;
  children: ReactNode;
}) {
  const paper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const card = paper.current;
    const layer = canvas.current;
    const ctx = layer?.getContext("2d");
    if (!card || !layer || !ctx) return;
    const density = Math.min(window.devicePixelRatio || 1, 1.5);
    layer.width = Math.ceil((width + margin * 2) * density);
    layer.height = Math.ceil((height + margin * 2) * density);
    ctx.setTransform(density, 0, 0, density, margin * density, margin * density);
    const seed = (index: number) => {
      const value = Math.sin(index * 12.9898 + (variant + 1) * 78.233) * 43758.5453;
      return value - Math.floor(value);
    };
    const jagged = Array.from({ length: steps + 1 }, (_, i) => seed(i) * 13);
    const sparks = Array.from({ length: embers }, (_, i) => ({
      x: seed(i + 31), start: .04 + seed(i + 61) * .8, drift: (seed(i + 91) - .5) * 52,
      rise: 17 + seed(i + 121) * 47, size: 1 + seed(i + 151) * 2.2,
    }));

    function edge(x: number, t: number, index: number) {
      return height * (1.04 - 1.14 * Math.pow(t, .85)) +
        (x - .5) * (variant % 2 ? -19 : 19) +
        Math.sin(x * 13 + t * 7 + variant) * 6 - jagged[index];
    }

    const start = performance.now();
    let frame = 0;
    function render(now: number) {
      if (!card || !ctx) return;
      const time = clamp((now - start - variant * 12) / 450);
      const energy = clamp(time * 11) * clamp((1 - time) * 4.5);
      const front = jagged.map((_, index) => edge(index / steps, time, index));
      const cut = front.map((y, index) => `${index / steps * 100}% ${clamp(y / height) * 100}%`).reverse();
      card.style.clipPath = time ? `polygon(0 0, 100% 0, ${cut.join(",")})` : "";
      ctx.clearRect(-margin, -margin, width + margin * 2, height + margin * 2);

      // The flame and char use the same uneven edge that clips the artwork.
      const base = height * (1.04 - 1.14 * Math.pow(time, .85));
      const flame = ctx.createLinearGradient(0, base - 31, 0, base + 17);
      flame.addColorStop(0, "rgba(210,29,9,0)");
      flame.addColorStop(.36, "#f24b17");
      flame.addColorStop(.64, "#ff9b33");
      flame.addColorStop(.83, "#fff0a1");
      flame.addColorStop(1, "#ff6516");
      ctx.globalAlpha = energy;
      ctx.fillStyle = flame;
      for (let i = 0; i < steps; i++) {
        const x = i * width / steps;
        const span = width / steps;
        const y = front[i];
        const lick = 7 + jagged[i] + 6 * Math.sin(time * 22 + i * 1.8) ** 2;
        ctx.beginPath();
        ctx.moveTo(x - 1, y + 3);
        ctx.quadraticCurveTo(x + span * .3, y - 6, x + span * .65 + Math.sin(i + time * 8) * 5, y - lick);
        ctx.quadraticCurveTo(x + span * .83, y - lick * .23, x + span + 2, front[i + 1] + 3);
        ctx.closePath();
        ctx.fill();
      }
      for (const [strokeStyle, lineWidth, offset] of [["#2b110b", 5, -2], ["#f44714", 2.5, 0], ["#fff0a8", 1.1, 0]] as const) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        front.forEach((y, i) => i ? ctx.lineTo(i * width / steps, y + offset) : ctx.moveTo(0, y + offset));
        ctx.stroke();
      }

      for (const [i, spark] of sparks.entries()) {
        const age = (time - spark.start) * 3.5;
        if (age < 0 || age >= 1) continue;
        const y = edge(spark.x, spark.start, Math.round(spark.x * steps)) - age * spark.rise;
        const x = spark.x * width + age * spark.drift;
        ctx.globalAlpha = (1 - age) * clamp(age * 15);
        ctx.fillStyle = i % 4 === 0 ? "#3e231d" : i % 3 === 0 ? "#fff4b8" : "#ff7a2c";
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(age * 8 + i);
        ctx.fillRect(-spark.size / 2, -spark.size / 2, spark.size * 1.55, spark.size);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (time < 1) frame = requestAnimationFrame(render);
    }

    render(start);
    return () => cancelAnimationFrame(frame);
  }, [height, variant, width]);

  return <>
    <div ref={paper}>{children}</div>
    <canvas ref={canvas} className="draft-burn-canvas" style={{
      top: -margin, left: -margin, width: width + margin * 2, height: height + margin * 2,
    }} />
  </>;
}
