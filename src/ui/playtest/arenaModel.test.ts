import { describe, expect, it } from "vitest";
import { coreCardDefinition, isCoreRoster } from "../../engine/coreSet";
import { franchises } from "../../engine/franchises";
import { validEmblem } from "../../engine/emblem";
import { blockers, fixtures, handFor, pitGeometry, roster, score, sides, tiles } from "./arenaModel";

describe("isolated Live Arena Lab",()=>{
  it("retains the franchise catalogue, two stress identities and the fixed obstacle cells",()=>{
    expect(sides.slice(0,12)).toEqual(franchises);
    expect(sides.length).toBe(14);
    expect(sides.every(t=>t.name && t.coach && validEmblem(t.logo))).toBe(true);
    expect(blockers).toEqual({B3:"barricade",F5:"block"});
    expect(new Set(tiles.map(t=>t.cell)).size).toBe(49);
    expect(new Set(tiles.map(t=>t.texture)).size).toBe(7);
    expect(isCoreRoster(roster)).toBe(true);
  });
  it.each([300,360,420,470])("projects a symmetrical, contiguous board at depth %i",height=>{
    const {point,row,rear,front}=pitGeometry(height);
    expect(point(0,0).y).toBe(rear);
    expect(point(7,7).y).toBeCloseTo(height-front);
    for(const {x,y} of tiles){
      expect(point(x,y).x+point(7-x,y).x).toBeCloseTo(420);
      expect(point(x+1,y).x-point(x,y).x).toBeGreaterThan(50);
      expect(point(x,y+1).y-point(x,y).y).toBeCloseTo(row);
      expect(point(x+1,y+1).x-point(x,y+1).x).toBeGreaterThan(point(x+1,y).x-point(x,y).x);
    }
  });
  it.each(fixtures)("accounts for every occupied tile and printed stat in $name",frame=>{
    const taken=new Set(Object.keys(blockers));
    expect(handFor(frame)).toHaveLength(frame.hand);
    expect(frame.hand+score(frame,"home")).toBeLessThanOrEqual(10);
    expect(frame.backs+score(frame,"away")).toBeLessThanOrEqual(10);
    for (const unit of frame.units){
      expect(tiles.some(t=>t.cell===unit.cell)).toBe(true);
      expect(taken.has(unit.cell)).toBe(false);
      taken.add(unit.cell);
      const card=coreCardDefinition(unit.id)!;
      if(card.category!=="Player") throw Error("Invalid fixture");
      expect(unit.attack).toBe(card.effect.attributes.attack);
      expect(unit.defence).toBeGreaterThan(0);
      expect(unit.defence).toBeLessThanOrEqual(card.effect.attributes.defence);
    }
  });
});
