import { useLayoutEffect, useRef } from "react";
import type { Position } from "../engine/types";

type UnitActionsProps = {
  unit: Position;
  width: number;
  height: number;
  targets: Position[];
  action: string;
  onAction: () => void;
  onCancel: () => void;
};

export function UnitActions({ unit, width, height, targets, action, onAction, onCancel }: UnitActionsProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const popup = ref.current!;
    const board = popup.parentElement!;
    const place = () => {
      const { clientWidth, clientHeight } = board;
      const tileWidth = clientWidth / width;
      const tileHeight = clientHeight / height;
      const popupWidth = popup.offsetWidth;
      const popupHeight = popup.offsetHeight;
      const inset = 3;
      const focusX = (unit.x + 0.5) * tileWidth;
      const focusY = (unit.y + 0.5) * tileHeight;
      const blocked = [unit, ...targets];
      let best = { left: inset, top: inset, overlaps: Infinity, distance: Infinity };

      // Try the grid edges so controls can sit next to legal tiles without covering them.
      for (let row = 0; row <= height; row++) {
        for (let col = 0; col <= width; col++) {
          const left = Math.max(inset, Math.min(col * tileWidth - popupWidth / 2, clientWidth - popupWidth - inset));
          const top = Math.max(inset, Math.min(row * tileHeight - popupHeight / 2, clientHeight - popupHeight - inset));
          const overlaps = blocked.filter(({ x, y }) =>
            left < (x + 1) * tileWidth && left + popupWidth > x * tileWidth &&
            top < (y + 1) * tileHeight && top + popupHeight > y * tileHeight,
          ).length;
          const distance = Math.hypot(left + popupWidth / 2 - focusX, top + popupHeight / 2 - focusY);
          if (overlaps < best.overlaps || (overlaps === best.overlaps && distance < best.distance))
            best = { left, top, overlaps, distance };
        }
      }
      popup.style.left = `${best.left}px`;
      popup.style.top = `${best.top}px`;
    };

    place();
    const observer = new ResizeObserver(place);
    observer.observe(board);
    observer.observe(popup);
    return () => observer.disconnect();
  }, [unit, width, height, targets, action]);

  return (
    <div ref={ref} className="unit-actions" role="group" aria-label="Unit actions">
      <button type="button" onClick={onCancel}>Cancel</button>
      <button type="button" className="unit-action-primary" onClick={onAction}>{action}</button>
    </div>
  );
}
