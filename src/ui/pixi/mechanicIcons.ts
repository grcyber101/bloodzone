import type { Graphics } from "pixi.js";
import type { AbilityDefinition } from "../../engine/abilities";

// Polylines on a 16 × 16 grid, shared by the arena and the inspection readout.
export const mechanicIcons = {
  rally: { name: "Rally", strokes: [[3,14,3,2,13,2,10,5,13,8,3,8]] },
  charge: { name: "Charge", strokes: [[9,1,3,9,7,9,6,15,13,6,9,6,9,1]] },
  aftershock: { name: "Aftershock", strokes: [[8,1,10,5,15,4,12,8,15,12,10,11,8,15,6,11,1,12,4,8,1,4,6,5,8,1]] },
  shield: { name: "Shield", strokes: [[8,2,13,4,13,9,11,12,8,14,5,12,3,9,3,4,8,2]] },
  enrage: { name: "Enrage", strokes: [[8,1,12,6,12,9,14,8,14,12,11,15,5,15,2,12,2,8,5,10,8,1], [6,13,8,10,10,13]] },
  freeze: { name: "Freeze", strokes: [[8,1,8,15], [2,4,14,12], [2,12,14,4], [5,3,8,5,11,3], [5,13,8,11,11,13]] },
  inspire: { name: "Inspire", strokes: [[2,11,8,5,14,11], [4,7,8,3,12,7], [8,7,8,14]] },
  fear: { name: "Fear", strokes: [[8,2,15,14,1,14,8,2], [8,6,8,9], [8,11,8,12]] },
  cover: { name: "Cover", strokes: [[2,13,2,3,14,3,14,13], [5,6,11,6,11,13,5,13,5,6]] },
  momentum: { name: "Momentum", strokes: [[2,3,7,8,2,13], [8,3,13,8,8,13]] },
  counter: { name: "Counter", strokes: [[6,3,2,7,6,11], [2,7,11,7,14,9,14,13]] },
  retreat: { name: "Retreat", strokes: [[2,3,7,8,2,13], [13,3,13,13], [9,8,13,8]] },
  ensnare: { name: "Ensnare", strokes: [[2,5,5,2,9,2,9,6,6,9,2,9,2,5], [7,10,10,7,14,7,14,11,11,14,7,14,7,10], [5,11,11,5]] },
} satisfies Record<AbilityDefinition["kind"], { name: string; strokes: number[][] }>;

export type Mechanic = keyof typeof mechanicIcons;

export function traceMechanic(g: Graphics, mechanic: keyof typeof mechanicIcons, x: number, y: number, size: number, tint: number, width: number) {
  const scale = size / 16;
  for (const path of mechanicIcons[mechanic].strokes) {
    g.moveTo(x + path[0] * scale, y + path[1] * scale);
    for (let i = 2; i < path.length; i += 2) g.lineTo(x + path[i] * scale, y + path[i + 1] * scale);
    g.stroke({ color: tint, width, cap: "round", join: "round" });
  }
}
