import { Application, Graphics } from "pixi.js";

// Fixed logical surface and geometry. Only transforms and opacity change on the ticker.
export async function lightStadium(host: HTMLElement) {
  const app = new Application();
  await app.init({ width: 390, height: 844, backgroundAlpha: 0, resolution: 1,
    antialias: true, preference: ["webgl","canvas"], autoStart: false });
  if (!host.isConnected) { app.destroy(true); return () => {}; }
  host.appendChild(app.canvas);
  const spark = new Graphics();
  for (let r = 28; r >= 4; r -= 4) spark.circle(0, 0, r).fill({ color: 0xff64da, alpha: .055 });
  spark.poly([0,-25,1,-2,29,0,2,1,0,25,-1,1,-29,0,-1,-1]).fill(0xffffff);
  spark.circle(0, 0, 3).fill(0xffffff);
  const flashes = [[22, 691], [359, 399], [74, 768], [362, 687], [52, 145], [311, 771], [27, 403]]
    .map(([x, y]) => {
      const star = spark.clone();
      star.position.set(x, y);
      star.blendMode = "add";
      return app.stage.addChild(star);
    });
  const flakes = Array.from({ length: 34 }, (_, i) => {
    const dot = new Graphics().rect(-1, -2, 2, 4).fill([0xff65df,0xb3fbff,0xffdb72][i % 3]);
    dot.x = (i * 137) % 390;
    return app.stage.addChild(dot);
  });
  let t = 0;
  app.ticker.add(({ deltaMS }) => {
    t += deltaMS / 1000;
    flashes.forEach((star, i) => {
      const age = (t + i * 1.43) % 10.4;
      const pulse = Math.max(0, 1 - Math.abs(age - .14) / .32);
      star.alpha = pulse;
      star.scale.set(.5 + pulse);
      star.rotation = age * .6;
    });
    flakes.forEach((dot, i) => {
      const p = (i * .618 + t * (.07 + i % 4 * .014)) % 1;
      dot.y = 803 - 500 * p;
      dot.x = (i * 137) % 390 + 18 * Math.sin(5 * p + i);
      dot.rotation = t + i;
      dot.scale.y = Math.cos(3 * t + i);
      dot.alpha = Math.sin(Math.PI * p) * .8;
    });
  });
  app.start();
  return () => { app.destroy(true, { children: true }); spark.destroy({ context: true }); };
}
