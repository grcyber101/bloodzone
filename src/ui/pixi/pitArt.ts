import { Assets, Container, Graphics, PerspectiveMesh, Sprite, Text, Texture } from "pixi.js";
import { sceneWidth } from "./layout";
import { filterIllustration } from "./inkTexture";
import { blockers, pitGeometry, tiles } from "./pitGeometry";

const parts = [...new Set(["rear","front","shoulder","corner","wall",...Object.values(blockers),...tiles.map(t=>t.texture)])];
type Point = {x:number; y:number};
export type PitArt = Record<string,Texture>;
export async function loadPit():Promise<PitArt> {
  const plates = await Promise.all(parts.map(async id => {
    const texture = await Assets.load<Texture>(import.meta.env.BASE_URL + "assets/ca7/arena-lab/" + id + ".webp");
    return [id, filterIllustration(texture)] as const;
  }));
  return Object.fromEntries(plates);
}

export function paintPit(stage:Container,height:number,art:PitArt,software=false){
  const {point,rear,front} = pitGeometry(height);
  const w = sceneWidth, floor = height-front;
  const at = (x:number,y:number) => ({x,y});
  // Pixi Canvas cannot draw PerspectiveMesh. These trapezoids have horizontal
  // scanlines. Project the same art once per layout, never on the ticker.
  const ctx = software ? document.createElement("canvas").getContext("2d") : null;
  const scale = 2;
  if (ctx) {
    ctx.canvas.width = w*scale;
    ctx.canvas.height = Math.ceil(height*scale);
    const floor = new Sprite(Texture.from(ctx.canvas, true));
    floor.scale.set(1/scale);
    floor.once("destroyed", () => floor.texture.destroy(true));
    stage.addChild(floor);
  }
  function panel(id:string,a:Point,b:Point,c:Point,d:Point) {
    if (ctx) {
      const image=art[id].source.resource as HTMLImageElement;
      const top=Math.round(a.y*scale), bottom=Math.round(d.y*scale);
      const rows=Math.abs(bottom-top);
      const left=(t:number)=>Math.round((a.x+(d.x-a.x)*t)*scale);
      const right=(t:number)=>Math.round((b.x+(c.x-b.x)*t)*scale);
      for(let i=0;i<rows;i++){
        const t=(i+.5)/rows, x=left(t), delta=right(t)-x;
        const y=bottom>top?top+i:top-i-1;
        ctx.setTransform(Math.sign(delta),0,0,1,x,y);
        ctx.drawImage(image,0,image.height*i/rows,image.width,image.height/rows,0,0,Math.abs(delta),1);
        if(id.startsWith("steel")){
          ctx.fillStyle="#d3bdb2";
          ctx.globalCompositeOperation="multiply";
          ctx.fillRect(0,0,Math.abs(delta),1);
          ctx.globalCompositeOperation="source-over";
        }
      }
      ctx.resetTransform();
      return;
    }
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
}

export function physicalObstacle(art:PitArt,block:string,width:number,row:number){
  const piece=new Container();
  const obstacle=new Sprite(art[block]);
  obstacle.anchor.set(.5);
  obstacle.scale.set(Math.min(width*.95/obstacle.width,row*.95/obstacle.height));
  piece.addChild(new Graphics().ellipse(1,obstacle.height*.34,obstacle.width*.53,6).fill({color:0x050409,alpha:.8}),obstacle);
  return piece;
}

export function printedPlayer(portrait:Sprite|Graphics,home:boolean,attack:number,defence:number){
  const piece=new Container();
  const ring=new Graphics(),trim=new Graphics(),status=new Graphics();
  if (portrait instanceof Sprite) {
    portrait.position.set(-21,-24);
    portrait.setSize(42,42);
  }

  const tint = home ? 0x39e5ff : 0xff473b;
  const contact=new Graphics().roundRect(-22,-20,49,52,4).fill({color:0x05030c,alpha:.55});
  piece.addChild(contact,new Graphics()
    .roundRect(-23,-24,46,52,4).fill(0x080609)
    .roundRect(-23,-26,46,50,4).fill(tint).stroke({color:0x07060b,width:2})
    .roundRect(-22,-25,44,48,3).stroke({color:0xffedc5,width:.7}),
    portrait, new Graphics().roundRect(-21,-24,42,44,2).stroke({color:0x090711,width:1.4}));
  piece.addChild(ring,status);
  const numbers=[attack,defence].map((value,i)=>{
    const x=i?11:-11;
    const text=new Text({text:String(value),resolution:3,style:{fontFamily:"BloodzoneDisplay",fontWeight:"900",
      fontStyle:"italic",fontSize:value>=10?16:19,fill:0xfff6e1,stroke:{color:0x080509,width:1.5}}});
    text.anchor.set(.5);
    text.position.set(x,14);
    piece.addChild(new Graphics().roundRect(x-10.6,5,21.2,18,2).fill(i?0x0a192c:0x8b0916)
      .stroke({width:1.4,color:i?0x91defe:0xff7868}),text);
    return text;
  });
  piece.addChild(trim);
  return {node:piece, contact, portrait, ring, trim, status, attack:numbers[0], defence:numbers[1]};
}
