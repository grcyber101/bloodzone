import { describe,expect,it,vi } from "vitest";
import { createBattle } from "../../engine/battle";
import { resolveAction } from "../../engine/resolve";
import { tacticalDemo } from "../playtest/tacticalDemo";
import { TurnSignal, handoff, hasCommand, signalAt } from "./turnSignal";
import { lampPositions } from "./turnLighting";
import { boardPoint, pitGrid } from "./layout";

describe("turn activation",()=>{
  const home=tacticalDemo("turns").battle;
  const away=resolveAction(home,{type:"end-turn"}).state;
  const next=resolveAction(away,{type:"end-turn"}).state;

  it("distinguishes setup reveal and new turns from private setup, restore, redraw and results",()=>{
    expect(handoff(undefined,away)).toBe(false);
    expect(handoff(home,home)).toBe(false);
    expect(handoff(home,createBattle())).toBe(false);
    expect(handoff(createBattle(),home)).toBe(true);
    expect(handoff(home,away)).toBe(true);
    expect(handoff(away,next)).toBe(true);
    expect(handoff(home,{...away,winner:"blue"})).toBe(false);
    expect(handoff(home,{...home,activeTeam:"red"})).toBe(false);
  });

  it("keeps the refreshed pool authoritative and samples a single cue through repeated syncs",()=>{
    const signal=new TurnSignal(),play=vi.fn();
    signal.sync(home,0,false,false);
    expect(signal.running).toBe(false);
    signal.sync(away,10,false,false);
    const before=structuredClone(away);
    signal.sample(159,false,play);
    expect(play).not.toHaveBeenCalled();
    signal.sync(away,160,false,false);
    signal.sample(160,false,play);
    expect(signal.sample(310,false,play).surge).toBe(1);
    expect(signal.sample(560,false,play).acquire).toBe(1);
    expect(signal.sample(710,false,play)).toEqual({transfer:1,surge:0,acquire:0});
    expect(signal.running).toBe(false);
    expect(play).toHaveBeenCalledOnce();
    expect(away).toEqual(before);
  });

  it("settles on early input and reduced motion without suppressing sound",()=>{
    for(const reduced of [true,false]){
      const signal=new TurnSignal(),play=vi.fn();
      signal.sync(home,0,false,false);
      signal.sync(away,20,false,false);
      signal.sync(away,70,false,!reduced);
      expect(signal.sample(300,reduced,play)).toEqual(signalAt(700));
      expect(play).toHaveBeenCalledOnce();
    }
  });

  it("abandons superseded and interrupted transitions without replay",()=>{
    const signal=new TurnSignal(),play=vi.fn();
    signal.sync(home,0,false,false);
    signal.sync(away,0,false,false);
    signal.sync(next,90,false,false);
    signal.sample(160,false,play);
    expect(play).not.toHaveBeenCalled();
    signal.sync(next,200,true,false);
    signal.sync(next,380,false,false);
    signal.sample(500,false,play);
    expect(play).not.toHaveBeenCalled();
    expect(signal.running).toBe(false);
  });

  it("rejects frozen, waiting, spent and immobilised out-of-range Players",()=>{
    expect(home.units.filter(u=>hasCommand(home,u)).map(u=>u.id)).toEqual(["scout","gun","wing"]);
    expect(away.units.filter(u=>hasCommand(away,u)).map(u=>u.id)).not.toContain("far");
    const scout={...home.units[0],movement:0,range:1};
    expect(hasCommand(home,scout)).toBe(false);
    expect(hasCommand(home,{...scout,range:5})).toBe(true);
  });

  it("keeps lamps between projected edges at both depths on resize",()=>{
    for(const grid of [pitGrid(315),pitGrid(422,32)]) for(const near of [true,false]){
      const [a,b,c]=lampPositions(grid,near);
      const edge=boardPoint(grid,0,near?7:0);
      expect(a.x).toBeGreaterThan(edge.x);
      expect(a.x+c.x).toBeCloseTo(2*b.x);
      expect(a.y>edge.y).toBe(near);
    }
  });
});
