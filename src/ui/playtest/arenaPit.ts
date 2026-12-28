import { Assets, autoDetectRenderer, Container, Graphics, PerspectiveMesh, Sprite, Text, type Texture } from "pixi.js";
import { fighterArtwork, loadCardTextures } from "../pixi/cardArt";
import { sceneWidth } from "../pixi/layout";
import { blockers, pitGeometry, tiles, type Frame } from "./arenaModel";

const parts = [...new Set(["rear","front","shoulder","corner","wall",...Object.values(blockers),...tiles.map(t=>t.texture)])];
type Point = {x:number; y:number};
type Kit = Awaited<ReturnType<typeof prepare>>;

async function prepare(frame: Frame) {
  const [cards, plates] = await Promise.all([
    loadCardTextures(frame.units.map(u=>u.id)),
    Promise.all(parts.map(async id => [id,await Assets.load<Texture>(import.meta.env.BASE_URL+"assets/ca7/arena-lab/"+id+".webp")] as const)),
  ]);
  return {cards, art:Object.fromEntries(plates)};
}

function paint(stage: Container, height: number, frame: Frame, {cards,art}: Kit) {
  const {point,rear,front,row} = pitGeometry(height);
  const w = sceneWidth, floor = height-front;
  const at = (x:number,y:number) => ({x,y});
  function panel(id:string,a:Point,b:Point,c:Point,d:Point) {
    const mesh = new PerspectiveMesh({texture:art[id],verticesX:3,verticesY:3});
    if (id.startsWith("steel")) mesh.tint = 0xd3bdb2;
    mesh.setCorners(a.x,a.y,b.x,b.y,c.x,c.y,d.x,d.y);
    stage.addChild(mesh);
  }
  const edge = point(0,0).x, lip = point(0,7).x;
  panel("rear",at(edge,0),at(w-edge,0),point(7,0),point(0,0));
  panel("front",point(0,7),point(7,7),at(w-lip,height),at(lip,height));
  for (const right of [false,true]) {
    const p = (x:number,y:number) => at(right?w-x:x,y);
    panel("shoulder",p(-18,0),p(edge+2,0),p(edge+2,rear+7),p(-18,rear+7));
    for(let i=0;i<3;i++){
      const a = point(0,i*7/3), b = point(0,(i+1)*7/3);
      panel("wall",p(a.x-32,a.y),p(a.x+1,a.y),p(b.x+1,b.y+1),p(b.x-32,b.y+1));
    }
    panel("corner",p(-19,floor-7),p(lip+9,floor-7),p(lip+9,height),p(-19,height));
  }
  for(const {x,y,texture} of tiles) {
    const a=point(x,y),b=point(x+1,y),c=point(x+1,y+1),d=point(x,y+1);
    if (texture==="warning" && x===0) panel(texture,d,c,b,a);
    else if (texture==="warning") panel(texture,c,d,a,b);
    else panel(texture,a,b,c,d);
  }
  for(const {x,y,cell} of tiles) {
    const unit = frame.units.find(u=>u.cell===cell);
    const block = blockers[cell as keyof typeof blockers];
    if (!block && !unit) continue;
    const centre=point(x+.5,y+.5);
    const width=point(x+1,y).x-point(x,y).x;
    const piece=new Container(centre);
    stage.addChild(piece);
    if (block) {
      const obstacle=new Sprite(art[block]);
      obstacle.anchor.set(.5);
      obstacle.scale.set(Math.min(width*.95/obstacle.width,row*.95/obstacle.height));
      piece.addChild(new Graphics().ellipse(1,obstacle.height*.34,obstacle.width*.53,6).fill({color:0x050409,alpha:.8}),obstacle);
      continue;
    }
    if (!unit) continue;
    // A short printed card with a dark cut edge, bottom shadow and two live number wells.
    const tint = unit.side==="home" ? 0x39e5ff : 0xff473b;
    piece.scale.set(Math.min(width*.93/46,row*.99/52));
    piece.rotation=(centre.x/w-.5)*.13;
    const photo=new Sprite(fighterArtwork(cards,unit.id)!.compact);
    photo.position.set(-21,-24);
    photo.setSize(42,42);
    piece.addChild(new Graphics()
      .roundRect(-22,-20,49,52,4).fill({color:0x05030c,alpha:.55})
      .roundRect(-23,-24,46,52,4).fill(0x080609)
      .roundRect(-23,-26,46,50,4).fill(tint).stroke({color:0x07060b,width:2})
      .roundRect(-22,-25,44,48,3).stroke({color:0xffedc5,width:.7}),
      photo, new Graphics().roundRect(-21,-24,42,44,2).stroke({color:0x090711,width:1.4}));
    [unit.attack,unit.defence].forEach((value,i)=>{
      const x=i?11:-11;
      const text=new Text({text:String(value),resolution:3,style:{fontFamily:"BloodzoneDisplay",fontWeight:"900",
        fontStyle:"italic",fontSize:value>=10?16:19,fill:0xfff6e1,stroke:{color:0x080509,width:1.5}}});
      text.anchor.set(.5);
      text.position.set(x,14);
      piece.addChild(new Graphics().roundRect(x-10.6,5,21.2,18,2).fill(i?0x0a192c:0x8b0916)
        .stroke({width:1.4,color:i?0x91defe:0xff7868}),text);
    });
  }
}

// No ticker. Redraw only on a size change. Pixi Assets owns the finite texture set.
export async function mountPit(host:HTMLDivElement, frame:Frame, signal:AbortSignal) {
  const kit=await prepare(frame);
  if(signal.aborted) return;
  const renderer=await autoDetectRenderer({preference:"webgl",resolution:2,autoDensity:true,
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
    paint(stage,h*sceneWidth/w,frame,kit);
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
