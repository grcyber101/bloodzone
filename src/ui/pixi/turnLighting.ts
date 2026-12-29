import { Container, Sprite, type Texture } from "pixi.js";
import { boardPoint, frontRail, rearRail, type ArenaGeometry } from "./layout";

// Lamp centres measured on the approved rear and front perimeter paintings.
export function lampPositions(grid:ArenaGeometry, home:boolean) {
  const row=home?7:0;
  const a=boardPoint(grid,0,row), b=boardPoint(grid,7,row);
  const width=b.x-a.x;
  const y=a.y+(home?frontRail*.22:-rearRail*.32);
  return (home?[.117,.5,.883]:[.139,.5,.861]).map(u=>({x:a.x+width*u,y,width}));
}

export function pitLights(texture:Texture,host:HTMLElement,software=false) {
  const layer=new Container({eventMode:"none"});
  const ends=[true,false].map(home=>{
    const strip=new Container();
    const team=host.querySelector<HTMLElement>(home?".lab-side.home":".lab-side.away");
    const tint=team?.style.getPropertyValue("--team") || (home?"#39e5ff":"#ff473b");
    layer.addChild(strip);
    const lamp=(colour:string)=>{
      const light=new Sprite(texture);
      light.anchor.set(.5);
      light.tint=colour;
      // Pixi Canvas can carry additive blending into subsequent card batches.
      if(!software) light.blendMode="add";
      strip.addChild(light);
      return light;
    };
    const bulbs=Array.from({length:3},()=>({spill:lamp(tint),halo:lamp("#ff922b"),core:lamp("#ffedb0")}));
    return {
      layout(grid:ArenaGeometry){
        lampPositions(grid,home).forEach(({x,y,width},i)=>{
          const {spill,halo,core}=bulbs[i];
          spill.position.set(x,y+(home?-1:1)*grid.tile*.17);
          spill.setSize(width*.34,grid.tile*1.45);
          halo.position.set(x,y);
          halo.setSize(width*.21,grid.tile*.51);
          core.position.set(x,y);
          core.setSize(width*.135,grid.tile*.19);
        });
      },
      set(level:number){
        strip.visible=level>0;
        strip.alpha=level;
      },
    };
  });
  return {layer,layout:(grid:ArenaGeometry)=>ends.forEach(e=>e.layout(grid)),
    paint(home:boolean,transfer:number,surge:number,fromCombat:boolean){
      ends[home?0:1].set(.35*transfer+.61*surge);
      ends[home?1:0].set(fromCombat ? .35*(1-transfer) : 0);
    }};
}
