import { useEffect, useRef, useState } from "react";
import type { ChannelCue } from "../broadcast/Channel";
import { eliminationDuration, qualificationDuration } from "../broadcast/draftFanfare";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import type { DraftNightSession } from "./draftNightSession";
import type { LockedSeries } from "./seriesBroadcast";
import "./qualification.css";

export function useStadiumShow(series: LockedSeries, session: DraftNightSession, cue?: ChannelCue) {
  const eliminated = series.status === "disbanded";
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const save = session.getSnapshot();
    if (eliminated ? !save.pendingElimination : !save.pendingCelebration) return;
    function start() {
      if (scenePaused()) return;
      const first = eliminated ? session.presentElimination(series) : session.presentQualification(series);
      if (first && (eliminated || !matchMedia("(prefers-reduced-motion: reduce)").matches))
        setPlaying(true);
    }
    if (!scenePaused()) return start();
    return observeVisibility(start);
  }, [series, session, eliminated]);

  useEffect(() => {
    if (!playing) return;
    const finish = () => setPlaying(false);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const unsubscribe = observeVisibility(finish);
    motion.addEventListener("change", finish);
    cue?.(eliminated ? "eliminated" : "qualified");
    const timer = window.setTimeout(finish, eliminated ? eliminationDuration : qualificationDuration);
    return () => {
      cue?.("cut");
      clearTimeout(timer);
      unsubscribe();
      motion.removeEventListener("change", finish);
    };
  }, [playing, cue, eliminated]);
  return playing;
}

const gold = "#ffbe23", ivory = "#fff7cb", pink = "#ff3477", ice = "#33eafe";

function shell(at: number, x: number, y: number, radius: number, colour: string) {
  const count = Math.round(230 * radius);
  const sparks = Array.from({ length: count }, (_, i) => {
    const angle = (i + Math.random() * .65) * Math.PI * 2 / count;
    const speed = radius * (i % 3 ? .74 + Math.random() * .32 : .28 + Math.random() * .38);
    return { dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
      colour: i % 4 ? colour : ivory, life: .64 + Math.random() * .68, weight: .8 + Math.random() * 1.3 };
  });
  return { at, x, y, radius, colour, sparks };
}

// Times mark detonation. Each comet rises from behind the illustrated roof.
function draw(ctx: CanvasRenderingContext2D, burst: ReturnType<typeof shell>, time: number, w: number, h: number) {
  const t = time - burst.at;
  if (t < -.58 || t > 1.34) return;
  // Short frames put more of the roof in the sky. Keep the burst centres above it.
  const x = burst.x * w, y = burst.y * h * Math.min(1, h / w);
  const scale = Math.min(w, h * 1.32);
  if (t < 0) {
    const u = -t / .58;
    const drift = (burst.x < .5 ? 1 : -1) * w * .12;
    for (let i = 0; i < 15; i++) {
      const p = u + i * .016;
      ctx.globalAlpha = (1 - i / 15) * .88;
      ctx.fillStyle = i < 3 ? ivory : gold;
      ctx.fillRect(x + drift * p, y + h * .64 * p * p, 2, 3);
    }
    return;
  }
  const glow = scale * burst.radius * (.6 + t);
  ctx.globalAlpha = .68 * Math.exp(-4 * t);
  const halo = ctx.createRadialGradient(x, y, 0, x, y, glow);
  halo.addColorStop(0, ivory);
  halo.addColorStop(.25, burst.colour);
  halo.addColorStop(1, "transparent");
  ctx.fillStyle = halo;
  ctx.fillRect(x - glow, y - glow, glow * 2, glow * 2);
  const distance = scale * (1 - Math.exp(-3.6 * t));
  const tail = Math.max(0, t - .11 - .37 * t);
  const behind = scale * (1 - Math.exp(-3.6 * tail));
  for (const spark of burst.sparks) {
    if (t >= spark.life) continue;
    const a = x + spark.dx * distance, b = y + spark.dy * distance + scale * .13 * t * t;
    const light = Math.min(1, (spark.life - t) * 2.2);
    ctx.globalAlpha = light * .36;
    ctx.lineWidth = spark.weight * .55;
    ctx.strokeStyle = burst.colour;
    ctx.beginPath();
    ctx.moveTo(x + spark.dx * behind * .35, y + spark.dy * behind * .35);
    ctx.lineTo(a, b);
    ctx.stroke();
    ctx.globalAlpha = light;
    ctx.strokeStyle = spark.colour;
    ctx.lineWidth = spark.weight;
    ctx.beginPath();
    ctx.moveTo(x + spark.dx * behind, y + spark.dy * behind + scale * .13 * tail * tail);
    ctx.lineTo(a, b);
    ctx.stroke();
    ctx.fillStyle = ivory;
    const glint = 1.3 + .9 * Math.sin(t * 17 + spark.weight * 11);
    ctx.fillRect(a - glint, b - .65, glint * 2, 1.3);
    ctx.fillRect(a - .65, b - glint, 1.3, glint * 2);
  }
}

export function Fireworks({ playing }: { playing: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function stop() {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    function run(bursts: ReturnType<typeof shell>[]) {
      const start = performance.now();
      const ratio = Math.min(devicePixelRatio, 2);
      const width = Math.ceil(canvas.clientWidth * ratio);
      const height = Math.ceil(canvas.clientHeight * ratio);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const w = canvas.width / ratio, h = canvas.height / ratio;
      let nextLaunch = 0, lastPaint = -Infinity;
      let left = Math.random() < .5;
      const colours = [gold, ivory, pink, gold, ice];
      function paint(now: number) {
        const time = Math.max(0, now - start) / 1000;
        frame = requestAnimationFrame(paint);
        if (!playing) {
          // Keep the sky active at a lower frame rate between the big salutes.
          if (now - lastPaint < 32) return;
          lastPaint = now;
          while (bursts.length && time > bursts[0].at + 1.34) bursts.shift();
          if (time >= nextLaunch) {
            const x = (left ? .13 : .69) + Math.random() * .18;
            bursts.push(shell(time + .58, x, .13 + Math.random() * .13, .14 + Math.random() * .07,
              colours[Math.floor(Math.random() * colours.length)]));
            left = !left;
            nextLaunch = time + .65 + Math.random() * .68;
          }
        }
        ctx.clearRect(0, 0, w, h);
        for (const burst of bursts) draw(ctx, burst, time, w, h);
      }
      frame = requestAnimationFrame(paint);
    }
    const sync = () => {
      stop();
      if (scenePaused() || motion.matches) return;
      if (!playing) return run([]);
      run([shell(.85,.18,.21,.21,gold), shell(1.04,.84,.17,.17,ivory),
        shell(1.55,.73,.28,.22,pink), shell(2.08,.27,.13,.17,ice),
        shell(2.62,.89,.32,.14,gold), shell(2.98,.1,.28,.14,pink),
        shell(3.31,.27,.2,.22,gold), shell(3.36,.74,.16,.2,gold)]);
    };
    sync();
    const unsubscribe = observeVisibility(sync);
    motion.addEventListener("change", sync);
    return () => {
      stop();
      unsubscribe();
      motion.removeEventListener("change", sync);
    };
  }, [playing]);
  return <canvas ref={ref} className="qualification-sky" />;
}
