import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { coreCardDefinition } from "../../engine/coreSet";
import type { Opportunity } from "../../engine/teamProgress";
import type { ChannelCue } from "../broadcast/Channel";
import { foilAccents, foilDuration } from "../broadcast/draftFanfare";
import { brandLogo } from "../brand";
import { DraftCardFace } from "../draft/DraftCard";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import "./foil.css";

const base = import.meta.env.BASE_URL + "assets/ca7/";
const beat = (ms: number, frame: Keyframe, easing = "ease-in-out"): Keyframe =>
  ({ offset: ms / foilDuration, easing, ...frame });

// All tracks share the document timeline. The sleeve sits in front of the cards
// until it drops clear. The inert real grid only supplies the landing coordinates.
function openingTracks(stage: HTMLElement) {
  const tracks: Animation[] = [];
  const animate = (node: Element, frames: Keyframe[]) =>
    tracks.push(node.animate([{ ...frames[0], offset: 0 }, ...frames, { ...frames.at(-1), offset: 1 }], { duration: foilDuration, fill: "both" }));
  const pack = stage.querySelector<HTMLElement>(".foil-pack")!;
  const area = stage.getBoundingClientRect();
  const w = pack.offsetWidth, h = pack.offsetHeight;
  const grid = stage.parentElement!.querySelectorAll(".trade-showcase .draft-offer");
  const cards = stage.querySelectorAll<HTMLElement>(".foil-card");
  const slots = Array.from(grid, node => node.getBoundingClientRect());

  animate(stage.querySelector(".foil-dim")!, [
    beat(0, { opacity: 0 }), beat(450, { opacity: .36 }), beat(1450, { opacity: .3 }), beat(2350, { opacity: 0 }),
  ]);
  animate(pack, [
    beat(0, { transform: "none" }), beat(180, { transform: "translateY(1%) scale(.98)" }),
    beat(480, { transform: "translateY(-4%) scale(1.09,1.06) rotate(-2deg)" }),
    beat(550, { transform: "translateY(-4%) scale(1.12,1.03) rotate(1deg)" }),
    beat(595, { transform: "translate(1.1%,-2%) scale(1.06) rotate(-1deg)" }),
    beat(640, { transform: "translate(-.6%,-3%) scale(1.06)" }, "ease-in"),
    beat(920, { transform: "translateY(24%) scale(1)" }, "linear"),
    beat(1200, { transform: "translateY(38%) rotate(1deg)" }, "ease-in"),
    beat(1670, { transform: "translate(7%,145%) rotate(16deg)" }),
  ]);
  animate(stage.querySelector(".foil-body i")!, [
    beat(0, { backgroundPosition: "110% 0" }), beat(580, { backgroundPosition: "-10% 0" }),
  ]);
  animate(stage.querySelector(".foil-seal")!, [
    beat(480, { transform: "none" }),
    beat(580, { transform: "rotate(9deg) skewX(-9deg)" }, "ease-out"),
    beat(740, { transform: "translate(18%,-24%) rotate(26deg)" }, "linear"),
    beat(1100, { transform: "translate(122%,-61%) rotate(88deg)" }),
  ]);
  animate(stage.querySelector(".foil-flare")!, [
    beat(505, { opacity: 0, transform: "scale(.18)" }),
    beat(605, { opacity: 1, transform: "scale(1,1.15)" }),
    beat(850, { opacity: .63, transform: "scale(.92,.45)" }),
    beat(1250, { opacity: 0, transform: "scale(.7,.18)" }),
  ]);

  cards.forEach((card, i) => {
    const slot = slots[i];
    const side = i - 1.5;
    const start = foilAccents[i];
    const turn = 1580 + 80 * i;
    const scale = Math.min(.61 * w / slot.width, .4 * area.height / slot.height);
    const pose = (x: number, y: number, angle: number, size: number) =>
      `translate(${x - slot.width/2}px,${y - slot.height/2}px) rotate(${angle}deg) scale(${size})`;
    const centre = area.width / 2;
    const fan = pose(centre + side * .21 * w, area.height * .42 + side ** 2 * h * .028, side * 13, scale);
    card.style.width = slot.width + "px";
    animate(card, [
      beat(start - 40, { transform: pose(centre, area.height/2 + h * .14, 0, scale), opacity: 0 }, "linear"),
      beat(start, { transform: pose(centre, area.height/2 + h * .11, 0, scale), opacity: 1 }, "ease-out"),
      beat(start + 270, { transform: pose(centre + side * .08 * w, area.height * .37, side * 4, scale) }),
      beat(1530, { transform: fan }), beat(turn, { transform: fan }, "cubic-bezier(.22,.64,.26,1)"),
      beat(turn + 345, { transform: pose(slot.left - area.left + slot.width/2,
        slot.top - area.top + slot.height/2, 0, 1.04) }),
      beat(turn + 500, { transform: pose(slot.left - area.left + slot.width/2,
        slot.top - area.top + slot.height/2, 0, 1) }),
    ]);
    animate(card.firstElementChild!, [
      beat(turn, { transform: "perspective(700px) rotateY(" + Math.sign(side)*180 + "deg)" }),
      beat(turn + 390, { transform: "perspective(700px) rotateY(0deg)" }),
    ]);
  });
  return tracks;
}

export function FoilPack({ offer, art, open, onSettled, cue }: {
  offer?: Opportunity; art: ComponentProps<typeof DraftCardFace>["art"];
  open: () => void; onSettled: (state: "dealt") => void; cue?: ChannelCue;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!offer) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => onSettled("dealt");
    if (motion.matches || !ref.current?.animate) return finish();
    const stage = ref.current;
    let tracks = openingTracks(stage);
    const cancel = () => {
      tracks[0].onfinish = null;
      tracks.forEach(track => track.cancel());
    };
    const sync = () => tracks.forEach(track => scenePaused() ? track.pause() : track.play());
    const unsubscribe = observeVisibility(sync);
    cue?.("foil");
    if (scenePaused()) sync();
    tracks[0].onfinish = finish;
    motion.addEventListener("change", finish);
    const resize = () => {
      // Re-measure the landing grid without restarting the music or the deal.
      const elapsed = tracks[0].currentTime ?? 0;
      cancel();
      tracks = openingTracks(stage);
      tracks.forEach(track => { track.currentTime = elapsed; });
      tracks[0].onfinish = finish;
      if (scenePaused()) sync();
    };
    window.addEventListener("resize", resize);
    return () => {
      unsubscribe();
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", finish);
      cancel();
      cue?.("cut");
    };
  }, [offer, cue, onSettled]);

  return <div className="foil-stage" ref={ref}>
    {offer && <>
      <i className="foil-dim" />
      {offer.cards.map(id => <div key={id} className="foil-card" aria-hidden="true">
        <div>
          <img src={base + "card-back.webp"} alt="" />
          <DraftCardFace card={coreCardDefinition(id)!} art={art} />
        </div>
      </div>)}
    </>}
    <button type="button" className="foil-pack" aria-label="Open Trade Pack" disabled={!!offer}
      onClick={open} onKeyDown={e => { if (e.repeat) e.preventDefault(); }}>
      <span className="foil-body">
        <img src={base + "draft/sleeve.webp"} alt="" />
        <img className="foil-brand" src={brandLogo} alt="" />
        <i />
      </span>
      <img className="foil-seal" src={base + "draft/seal.webp"} alt="" />
      <span className="foil-flare" />
    </button>
  </div>;
}
