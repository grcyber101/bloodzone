import { useLayoutEffect, useState, type ComponentProps, type CSSProperties, type RefObject } from "react";
import type { DraftCardId } from "./draftNightSession";
import { coreCardDefinition } from "../../engine/coreSet";
import { DraftCardFace } from "./DraftCard";
import { DraftCardBurn } from "./DraftCardBurn";

type CardPose = { x: number; y: number; width: number; height: number; angle: string };
export type DraftPickTransition = {
  chosen: DraftCardId;
  cards: readonly { id: DraftCardId; pose: CardPose }[];
};

export function cardPose(element: HTMLElement, angle: string): CardPose {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, width: element.offsetWidth, height: element.offsetHeight, angle };
}

export function DraftPickEffect({ transition, handCard, art, onFinish }: {
  transition: DraftPickTransition;
  handCard: RefObject<HTMLLIElement | null>;
  art: ComponentProps<typeof DraftCardFace>["art"];
  onFinish: () => void;
}) {
  const [destination, setDestination] = useState<CardPose>();

  useLayoutEffect(() => {
    const slot = handCard.current;
    if (!slot || !slot.offsetWidth) {
      onFinish();
      return;
    }
    setDestination(cardPose(slot, slot.style.getPropertyValue("--hand-angle")));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timeout = window.setTimeout(onFinish, 650);
    window.addEventListener("resize", onFinish);
    motion.addEventListener("change", onFinish);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("resize", onFinish);
      motion.removeEventListener("change", onFinish);
    };
  }, [handCard, onFinish]);

  if (!destination) return null;
  return <div className="draft-pick-effect" aria-hidden="true">
    {transition.cards.map(({ id, pose }, index) => {
      const chosen = id === transition.chosen;
      const face = <DraftCardFace card={coreCardDefinition(id)!} art={art} />;
      return <div key={id} className={chosen ? "draft-pick-flight" : "draft-pick-burn"}
        onAnimationEnd={chosen ? onFinish : undefined}
        style={{ left: pose.x - pose.width / 2, top: pose.y - pose.height / 2, width: pose.width,
          "--from-angle": pose.angle,
          ...(chosen && {
            "--to-x": `${destination.x - pose.x}px`,
            "--to-y": `${destination.y - pose.y}px`,
            "--to-scale": destination.width / pose.width,
            "--to-angle": destination.angle,
          }),
        } as CSSProperties}>
        {chosen ? face : <DraftCardBurn width={pose.width} height={pose.height} variant={index}>{face}</DraftCardBurn>}
      </div>;
    })}
  </div>;
}
