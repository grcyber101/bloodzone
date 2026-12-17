import { useEffect, useRef, useState } from "react";
import { brandLogo } from "../brand";
import { Standby } from "../SceneReady";
import { layers, palette, randomEmblem, reference, type Layer } from "./emblem";
import { createEmblemRenderer } from "./renderEmblem";
import { ProofGallery } from "./ProofGallery";
import "./lab.css";

const categories = Object.keys(layers) as Layer[];
const sizes = [256, 128, 64, 32];
const views = ["Build", "Layers", "Line-up"] as const;
const colours = Object.keys(palette) as (keyof typeof palette)[];

export default function EmblemLab() {
  const [render] = useState(createEmblemRenderer);
  const [config, change] = useState(reference);
  const [view, setView] = useState<typeof views[number]>("Build");
  const [ground, setGround] = useState("Broadcast");
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [ready, show] = useState(false);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (view !== "Build") return;
    let active = true;
    const previews = categories.map(key => render(config, 144, key));
    Promise.all([render(config), ...previews]).then(([emblem, ...components]) => {
      if (active) root.current?.querySelectorAll("canvas").forEach(canvas => {
        const layer = canvas.dataset.layer as Layer | undefined;
        const image = layer ? components[categories.indexOf(layer)] : emblem;
        const ctx = canvas.getContext("2d")!;
        ctx.imageSmoothingQuality = "high";
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      });
      for (const image of [emblem, ...components]) image.width = 0;
      if (active) show(true);
    }).catch(() => { if (active) fail(true); });
    return () => { active = false; };
  }, [config, render, attempt, view]);

  const exit = () => location.assign(import.meta.env.BASE_URL);
  function open(next: typeof view) {
    setView(next);
    window.scrollTo(0, 0);
  }
  return <main className="franchise-screen emblem-lab" ref={root}>
    {(!ready || failed) && <Standby onExit={exit} retry={failed ? () => { fail(false); retry(n => n+1); } : undefined} />}
    <header>
      <button onClick={exit}>Menu</button>
      <img src={brandLogo} alt="Bloodzone" />
      <h1>Emblem Lab</h1>
    </header>
    <nav className="lab-grounds" aria-label="Emblem views">
      {views.map(name => <button key={name} aria-pressed={view === name} onClick={() => open(name)}>{name}</button>)}
    </nav>
    {view !== "Build" ? <ProofGallery key={view + attempt} mode={view} render={render} fail={fail}
      choose={(next, layer) => {
        change(layer ? { ...config, [layer]: next[layer] } : next);
        open("Build");
      }} /> : <>
    <section aria-label="Display sizes" data-ground={ground}>
      {sizes.map(size => <figure key={size}>
        <canvas width={size*2} height={size*2} style={{ width: size }} aria-label={size + " pixel emblem"} />
        <figcaption>{size}px</figcaption>
      </figure>)}
    </section>
    <div className="lab-grounds" role="group" aria-label="Preview background">
      {["Light","Dark","Broadcast"].map(name =>
        <button key={name} aria-pressed={ground === name} onClick={() => setGround(name)}>{name}</button>)}
    </div>
    <div className="lab-parts">
      {categories.map(key => <label key={key}>
        <canvas data-layer={key} width={144} height={144} aria-hidden="true" />
        <span>{key}</span>
        <select aria-label={key} value={config[key]} onChange={e => change({...config, [key]: e.target.value})}>
          {Object.entries(layers[key]).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>)}
    </div>
    {(["primary","secondary"] as const).map(key => <fieldset key={key}>
      <legend>{key} <small>{config[key]}</small></legend>
      {colours.map(colour => <button key={colour} style={{ backgroundColor: palette[colour] }}
        aria-label={key + " " + colour} title={colour} aria-pressed={config[key] === colour}
        disabled={config[key === "primary" ? "secondary" : "primary"] === colour}
        onClick={() => change({...config, [key]: colour})} />)}
    </fieldset>)}
    <footer>
      <button className="franchise-primary" onClick={() => change(randomEmblem())}>Randomise Emblem</button>
      <button onClick={() => change(reference)}>Reset</button>
    </footer>
    <details><summary>Configuration</summary><pre>{JSON.stringify(config, null, 2)}</pre></details>
    </>}
  </main>;
}
