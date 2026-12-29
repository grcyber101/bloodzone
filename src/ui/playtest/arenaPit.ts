import { autoDetectRenderer, Container, Sprite } from "pixi.js";
import { fighterArtwork, loadCardTextures } from "../pixi/cardArt";
import { sceneWidth } from "../pixi/layout";
import { printedScale } from "../pixi/pitGeometry";
import { loadPit, paintPit, physicalObstacle, printedPlayer } from "../pixi/pitArt";
import { blockers, pitGeometry, tiles, type Frame } from "./arenaModel";

async function prepare(frame:Frame){
  const [cards,art]=await Promise.all([loadCardTextures(frame.units.map(u=>u.id)),loadPit()]);
  return {cards,art};
}

function paint(stage:Container,height:number,frame:Frame,{cards,art}:Awaited<ReturnType<typeof prepare>>,software:boolean){
  paintPit(stage,height,art,software);
  const {point,row}=pitGeometry(height);
  for(const {x,y,cell} of tiles) {
    const unit = frame.units.find(u=>u.cell===cell);
    const block = blockers[cell as keyof typeof blockers];
    if (!block && !unit) continue;
    const centre=point(x+.5,y+.5);
    const width=point(x+1,y).x-point(x,y).x;
    const piece=block ? physicalObstacle(art,block,width,row)
      : printedPlayer(new Sprite(fighterArtwork(cards,unit!.id)!.compact),unit!.side==="home",unit!.attack,unit!.defence).node;
    piece.position.copyFrom(centre);
    if (!block) {
      piece.scale.set(printedScale(width,row));
      piece.rotation=(centre.x/sceneWidth-.5)*.13;
    }
    stage.addChild(piece);
  }
}

// No ticker. Redraw only on a size change. Pixi Assets owns the finite texture set.
export async function mountPit(host:HTMLDivElement, frame:Frame, signal:AbortSignal) {
  const kit=await prepare(frame);
  if(signal.aborted) return;
  const renderer=await autoDetectRenderer({preference:["webgl","canvas"],resolution:2,autoDensity:true,
    antialias:true,background:0x08060d});
  if(signal.aborted) { renderer.destroy(true); return; }
  let stage:Container|undefined;
  let size="";
  function render() {
    const {clientWidth:w,clientHeight:h}=host;
    if (!w || !h || size===w+"x"+h) return;
    size=w+"x"+h;
    stage?.destroy({children:true});
    stage=new Container();
    stage.scale.set(w/sceneWidth);
    renderer.resize(w,h);
    paint(stage,h*sceneWidth/w,frame,kit,renderer.name==="canvas");
    renderer.render(stage);
  }
  const observer=new ResizeObserver(render);
  signal.addEventListener("abort",()=>{
    observer.disconnect();
    stage?.destroy({children:true});
    renderer.destroy(true);
  },{once:true});
  host.appendChild(renderer.canvas);
  render();
  observer.observe(host);
}
