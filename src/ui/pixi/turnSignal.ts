import type { Battle, Unit } from "../../engine/types";
import { attackTargets } from "../../engine/combat";
import { movementPaths } from "../../engine/movement";
import { chargeReady, isAvailable } from "../../engine/resolve";

export function hasCommand(board: Battle, unit: Unit) {
  if (!isAvailable(board,unit.id)) return false;
  return attackTargets(board,unit).length > 0 ||
    (!chargeReady(board,unit) && movementPaths(board,unit).size > 0);
}

type Stamp = Pick<Battle,"phase"|"activeTeam"|"teamTurns"|"winner">;
export function handoff(previous:Stamp|undefined, current:Stamp) {
  if (!previous || current.winner || previous.winner || current.phase!=="combat") return false;
  return previous.phase==="setup" || (previous.activeTeam!==current.activeTeam &&
    current.teamTurns[current.activeTeam]>previous.teamTurns[current.activeTeam]);
}

export function signalAt(ms:number) {
  const transfer=Math.min(1,ms/150);
  const surge=ms<150 || ms>=700 ? 0 : ms<300
    ? Math.sin((ms-150)/150*Math.PI/2) : Math.cos((ms-300)/400*Math.PI/2)**2;
  const acquire=ms<400 || ms>=700 ? 0 : Math.sin((ms-400)/300*Math.PI);
  return { transfer, surge, acquire };
}

// One clock per mounted scene. Only sync can arm it. Restoring or repainting a
// snapshot cannot replay its history, even if the renderer was recreated.
export class TurnSignal {
  private last?:Stamp;
  private start?:number;
  private pending=false;
  private quiet=false;
  get running(){ return this.start!==undefined; }
  settle(){
    this.start=undefined;
    this.pending=false;
  }
  sync(current:Stamp, now:number, suspended:boolean, interacting:boolean) {
    if (suspended || current.winner || current.phase!=="combat") this.settle();
    else if (handoff(this.last,current)){
      this.start=now;
      this.pending=true;
      this.quiet=false;
    }
    if (interacting) this.quiet=true;
    this.last=current;
  }
  sample(now:number,reduced:boolean,play:()=>void){
    const elapsed=this.start===undefined ? 700 : Math.max(0,now-this.start);
    if(elapsed>=700) this.settle();
    if(this.pending && elapsed>=150){
      this.pending=false;
      play();
    }
    return signalAt(reduced || this.quiet ? 700 : elapsed);
  }
}
